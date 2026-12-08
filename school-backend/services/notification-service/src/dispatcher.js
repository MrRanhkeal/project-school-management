'use strict';

const crypto = require('crypto');
const nodemailer = require('nodemailer');
const { logger, redis } = require('@school/shared');
const directory = require('./clients/directory.client');

const RECENT_KEY = 'notifications:recent';
const RECENT_MAX = 500;

// Build an SMTP transport only if configured; otherwise we log-dispatch so the
// system runs end-to-end in dev/CI without a mail server.
let transport = null;
if (process.env.SMTP_HOST) {
    transport = nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port: parseInt(process.env.SMTP_PORT, 10) || 587,
        secure: false,
        auth: process.env.SMTP_USER
            ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD }
            : undefined,
    });
}

/**
 * Message templates keyed by event type. One template per producing service:
 *   auth-service     -> user-registered
 *   academic-service -> student-enrolled
 *   record-service   -> attendance-absence
 *   payment-service  -> payment-completed
 * Unknown types fall through to the generic subject/text payload.
 */
const TERM_LABELS = {
    term1: 'Term 1',
    term2: 'Term 2',
    term3: 'Term 3',
    semester1: 'Semester 1',
    semester2: 'Semester 2',
    full_year: 'Full year',
};

// "C-1001 — C#" (whatever parts are known).
function courseName(d) {
    return [d.courseCode, d.courseTitle].filter(Boolean).join(' — ') || 'a course';
}

// "2026-2027, Full year" (whatever parts are known).
function periodName(d) {
    return [d.academicYear, TERM_LABELS[d.term] || d.term].filter(Boolean).join(', ');
}

// Event types that have their own template (see renderMessage).
const KNOWN_TYPES = new Set([
    'user-registered',
    'student-enrolled',
    'course-enrolled',
    'course-dropped',
    'attendance-absence',
    'payment-completed',
]);

function renderMessage(payload) {
    const d = payload.data || {};
    const who = d.fullName || (d.studentCode ? `Student ${d.studentCode}` : `Student #${payload.studentId || ''}`);
    switch (payload.type) {
        case 'course-enrolled': {
            const period = periodName(d);
            return {
                subject: 'Course enrollment confirmed',
                text: `${who}${d.studentCode && d.fullName ? ` (${d.studentCode})` : ''} joined ${courseName(d)}${period ? ` for ${period}` : ''}.`,
            };
        }
        case 'course-dropped': {
            const period = periodName(d);
            return {
                subject: 'Course enrollment dropped',
                text: `${who}${d.studentCode && d.fullName ? ` (${d.studentCode})` : ''} dropped ${courseName(d)}${period ? ` (${period})` : ''}.`,
            };
        }
        case 'user-registered':
            return {
                subject: 'Welcome to the school system',
                text: `Hello ${d.fullName || 'there'}, your ${d.role || 'user'} account (${d.email || ''}) has been created.`,
            };
        case 'student-enrolled':
            return {
                subject: 'Student enrollment confirmed',
                text: `Student ${d.fullName || payload.studentId} (${d.studentCode || 'no code'}) has been enrolled.`,
            };
        case 'attendance-absence':
            return {
                subject: 'Absence notification',
                text: `Student ${d.fullName || payload.studentId} was marked absent on ${d.date || payload.date}.`,
            };
        case 'payment-completed':
            return {
                subject: 'Payment received',
                text: `Payment #${d.paymentId || ''} of ${d.amount} ${d.currency || ''} for student ${d.fullName || payload.studentId} was completed.`,
            };
        default:
            return {
                subject: payload.subject || 'School notification',
                text: payload.text || JSON.stringify(payload),
            };
    }
}

/**
 * Resolve the recipient. Explicit `to` wins; otherwise bind the event's
 * userId (auth_db) or studentId (academic_db) back to an email through the
 * directory client. Also returns the resolved fullName so templates can
 * address the person even when the producer only sent an id.
 */
async function resolveRecipient(payload) {
    if (payload.to) return { to: payload.to, fullName: payload.data?.fullName };
    if (payload.userId) {
        const user = await directory.userForId(payload.userId);
        if (user) return { to: user.email || null, fullName: user.fullName };
    }
    if (payload.studentId) {
        const student = await directory.studentForId(payload.studentId);
        if (student) return { to: student.email || null, fullName: student.fullName };
    }
    return { to: null, fullName: undefined };
}

/**
 * Deliver a notification and append it to a capped Redis "recent" list so the
 * API can surface history without a dedicated database.
 */
async function dispatch(payload) {
    const { to, fullName } = await resolveRecipient(payload);
    if (fullName && !payload.data?.fullName) {
        payload = { ...payload, data: { ...payload.data, fullName } };
    }
    const msg = renderMessage(payload);
    const now = new Date().toISOString();
    const record = {
        ...payload,
        id: crypto.randomUUID(),
        to: to || payload.to,
        subject: msg.subject,
        // Stored so the app can show the message body, not only the subject.
        text: msg.text,
        createdAt: now,
        deliveredAt: now,
        channel: transport && to ? 'email' : 'log',
    };

    if (transport && to) {
        await transport.sendMail({
            from: process.env.SMTP_FROM || 'no-reply@mail.com',
            to,
            subject: msg.subject,
            text: msg.text,
        });
    } else {
        logger.info('Notification dispatched (log channel)', {
            type: payload.type,
            source: payload.source,
            subject: msg.subject,
            text: msg.text,
        });
    }

    const client = redis.getRedis();
    await client
        .multi()
        .lpush(RECENT_KEY, JSON.stringify(record))
        .ltrim(RECENT_KEY, 0, RECENT_MAX - 1)
        .exec();

    return record;
}

/**
 * Is this record meant for the signed-in user? Admin and staff see every
 * record. Everyone else sees records addressed to their email or user id,
 * plus broadcasts (no recipient at all).
 */
function isVisibleTo(record, user) {
    if (!user) return false;
    if (user.role === 'admin' || user.role === 'staff') return true;
    const email = String(user.email || '').toLowerCase();
    if (record.to && email && String(record.to).toLowerCase() === email) return true;
    if (record.userId != null && String(record.userId) === String(user.sub)) return true;
    return !record.to && record.userId == null && record.studentId == null;
}

async function recent(limit = 50, user = null) {
    // Read the whole capped list, filter for this user, then cut to `limit`.
    const items = await redis.getRedis().lrange(RECENT_KEY, 0, RECENT_MAX - 1);
    const out = [];
    for (const raw of items) {
        let record;
        try {
            record = JSON.parse(raw);
        } catch {
            continue;
        }
        if (user && !isVisibleTo(record, user)) continue;
        // Older records were stored before id/text/createdAt existed.
        if (!record.createdAt) record.createdAt = record.deliveredAt || null;
        // Re-render known types so records stored before a template existed
        // (e.g. raw JSON in `text`) display properly.
        if (KNOWN_TYPES.has(record.type) || !record.text) {
            const msg = renderMessage(record);
            record.subject = msg.subject;
            record.text = msg.text;
        }
        if (!record.id) record.id = `${record.type || 'n'}-${record.createdAt || out.length}`;
        out.push(record);
        if (out.length >= limit) break;
    }
    return out;
}

module.exports = { dispatch, recent };

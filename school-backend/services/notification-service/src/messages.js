'use strict';

const crypto = require('crypto');
const { redis } = require('@school/shared');

/**
 * Dashboard messages, kept in a capped Redis list (same approach as the
 * notification history, so no new database is needed).
 *
 * A message goes to one of:
 *   { type: 'all' }                       everyone
 *   { type: 'role', role: 'teacher' }     everyone with that role
 *   { type: 'user', userId: '12' }        one person (direct / reply)
 */
const MESSAGES_KEY = 'messages:recent';
const MESSAGES_MAX = 1000;

function isVisibleTo(msg, user) {
    if (!user) return false;
    const me = String(user.sub);
    if (String(msg.from?.userId) === me) return true;
    const to = msg.to || {};
    if (to.type === 'all') return true;
    if (to.type === 'role') return to.role === user.role;
    if (to.type === 'user') return String(to.userId) === me;
    return false;
}

async function send(user, { to, text }) {
    const msg = {
        id: crypto.randomUUID(),
        from: {
            userId: String(user.sub),
            name: user.name || user.email || 'Unknown',
            role: user.role,
        },
        to:
            to.type === 'user'
                ? { type: 'user', userId: String(to.userId), name: to.name || null }
                : to.type === 'role'
                    ? { type: 'role', role: to.role }
                    : { type: 'all' },
        text: text.trim(),
        createdAt: new Date().toISOString(),
    };
    await redis
        .getRedis()
        .multi()
        .lpush(MESSAGES_KEY, JSON.stringify(msg))
        .ltrim(MESSAGES_KEY, 0, MESSAGES_MAX - 1)
        .exec();
    return msg;
}

/** Newest first, only what this user may see. */
async function recentFor(user, limit = 20) {
    const items = await redis.getRedis().lrange(MESSAGES_KEY, 0, MESSAGES_MAX - 1);
    const out = [];
    for (const raw of items) {
        let msg;
        try {
            msg = JSON.parse(raw);
        } catch {
            continue;
        }
        if (!isVisibleTo(msg, user)) continue;
        out.push(msg);
        if (out.length >= limit) break;
    }
    return out;
}

module.exports = { send, recentFor };

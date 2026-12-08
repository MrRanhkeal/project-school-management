'use strict';

const { Router } = require('express');
const { z } = require('zod');
const { asyncHandler, ok, validate, ApiError } = require('@school/shared');
const messages = require('../messages');

const router = Router();

const ROLES = ['admin', 'staff', 'teacher', 'student'];
// Who may post to everyone or to a whole role. Anyone may write to one person.
const BROADCASTERS = ['admin', 'staff', 'teacher'];

const sendSchema = z.object({
    text: z.string().trim().min(1).max(1000),
    to: z.object({
        type: z.enum(['all', 'role', 'user']),
        role: z.enum(ROLES).optional(),
        userId: z.union([z.string(), z.number()]).optional(),
        name: z.string().max(120).optional(),
    }),
});

// GET /api/notifications/messages?limit=20
router.get(
    '/',
    asyncHandler(async (req, res) => {
        const limit = Math.min(100, parseInt(req.query.limit, 10) || 20);
        ok(res, await messages.recentFor(req.user, limit));
    })
);

// POST /api/notifications/messages
router.post(
    '/',
    validate(sendSchema),
    asyncHandler(async (req, res) => {
        const { to } = req.body;
        if (to.type !== 'user' && !BROADCASTERS.includes(req.user.role)) {
            throw ApiError.forbidden('Only staff and teachers can message a whole group');
        }
        if (to.type === 'role' && !to.role) throw ApiError.badRequest('to.role is required');
        if (to.type === 'user' && (to.userId === undefined || to.userId === '')) {
            throw ApiError.badRequest('to.userId is required');
        }
        if (to.type === 'user' && String(to.userId) === String(req.user.sub)) {
            throw ApiError.badRequest('You cannot message yourself');
        }
        ok(res, await messages.send(req.user, req.body), undefined, 201);
    })
);

module.exports = router;

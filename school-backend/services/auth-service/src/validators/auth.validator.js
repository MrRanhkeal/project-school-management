'use strict';

const { z } = require('zod');

// Profile picture: a base64 data URL of a PNG/JPEG/WEBP/GIF, max ~700 KB.
// null clears the picture.
const imageSchema = z
    .string()
    .max(700000, 'Image is too large')
    .regex(/^data:image\/(png|jpe?g|webp|gif);base64,[A-Za-z0-9+/=]+$/, 'Invalid image')
    .nullable()
    .optional();

const registerSchema = z.object({
    email: z.string().email().max(160),
    password: z.string().min(8).max(72),
    fullName: z.string().min(2).max(120),
    role: z.enum(['admin', 'staff', 'teacher', 'student']).optional(),
});

const loginSchema = z.object({
    email: z.string().email(),
    password: z.string().min(1),
});

const refreshSchema = z.object({
    refreshToken: z.string().min(10),
});

const updateUserSchema = z.object({
    email: z.string().email().max(160).optional(),
    // Optional on update: the edit form does not send a password.
    password: z.string().min(8).max(72).optional(),
    fullName: z.string().min(2).max(120).optional(),
    role: z.enum(['admin', 'staff', 'teacher', 'student']).optional(),
    status: z.enum(['active', 'suspended']).optional(),
    image: imageSchema,
});

// Any signed-in user can change their own picture.
const updateMyImageSchema = z.object({
    image: imageSchema,
});

const createUserSchema = z.object({
    email: z.string().email().max(160),
    password: z.string().min(8).max(72),
    fullName: z.string().min(2).max(120),
    role: z.enum(['admin', 'staff', 'teacher', 'student']),
    status: z.enum(['active', 'suspended']).optional(),
    image: imageSchema,
});

module.exports = {
    registerSchema,
    loginSchema,
    refreshSchema,
    updateUserSchema,
    createUserSchema,
    updateMyImageSchema,
};

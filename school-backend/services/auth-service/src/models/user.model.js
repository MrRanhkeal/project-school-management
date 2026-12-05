'use strict';

const { DataTypes } = require('sequelize');
const sequelize = require('../config/db');

/**
 * Auth identity. Domain profiles (student/teacher details) live in their own
 * services and reference this user by id, keeping auth concerns isolated.
 */
const User = sequelize.define(
    'User',
    {
        id: { type: DataTypes.BIGINT.UNSIGNED, autoIncrement: true, primaryKey: true },
        email: {
            type: DataTypes.STRING(160),
            allowNull: false,
            unique: true,
            validate: { isEmail: true },
        },
        passwordHash: { type: DataTypes.STRING(100), allowNull: false },
        fullName: { type: DataTypes.STRING(120), allowNull: false },
        role: {
            type: DataTypes.ENUM('admin', 'staff', 'teacher', 'student'),
            allowNull: false,
            defaultValue: 'student',
        },
        status: {
            type: DataTypes.ENUM('active', 'suspended'),
            allowNull: false,
            defaultValue: 'active',
        },
        // Profile picture as a small data URL (data:image/jpeg;base64,...).
        // The client resizes to 256x256 before upload, so it stays ~20-60 KB.
        image: { type: DataTypes.TEXT('medium'), allowNull: true },
        lastLoginAt: { type: DataTypes.DATE, allowNull: true },
    },
    {
        tableName: 'users',
        // Cache namespace: user:*  — refresh:<userId>:<jti> session keys live
        // outside it on purpose, so a profile write never logs anyone out.
        cacheEntity: 'user',
        indexes: [
            { unique: true, fields: ['email'] },
            { fields: ['role'] },
            { fields: ['status'] },
        ],
    }
);

module.exports = User;
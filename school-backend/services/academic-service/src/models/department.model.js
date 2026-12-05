'use strict';

const sequelize = require('../config/database');
const { DataTypes } = require('sequelize');

/**
 * An academic department (e.g. "IT", "Mathematics").
 *
 * teachers.department and courses.department stay plain strings holding the
 * department NAME; renaming a department rewrites them (see service).
 */
const Department = sequelize.define(
    'Department',
    {
        id: { type: DataTypes.BIGINT.UNSIGNED, autoIncrement: true, primaryKey: true },
        code: { type: DataTypes.STRING(20), allowNull: false, unique: true },
        name: { type: DataTypes.STRING(80), allowNull: false, unique: true },
        // FOREIGN KEY (head_teacher_id) REFERENCES teachers(id) ON DELETE SET NULL
        headTeacherId: { type: DataTypes.BIGINT.UNSIGNED, allowNull: true, field: 'head_teacher_id' },
        description: { type: DataTypes.TEXT, allowNull: true },
        status: {
            type: DataTypes.ENUM('active', 'inactive'),
            allowNull: false,
            defaultValue: 'active',
        },
    },
    {
        tableName: 'departments',
        // Cache namespace: department:*
        cacheEntity: 'department',
        // Renaming a department rewrites teachers.department / courses.department.
        cacheDependents: ['teacher', 'course'],
        indexes: [{ fields: ['head_teacher_id'] }, { fields: ['status'] }],
    }
);

module.exports = Department;

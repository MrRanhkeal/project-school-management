'use strict';

const { Op } = require('sequelize');
const { ApiError, redis } = require('@school/shared');
const { sequelize, Department, Teacher, Course } = require('../models');
const { createWithCode } = require('../utils/codeGenerator');

const HEAD_ATTRS = ['id', 'teacherCode', 'firstName', 'lastName'];

// Build fn()/col() from the SAME Sequelize copy the models run on. The models
// come from shared/node_modules/sequelize; importing fn/col from this service's
// own `sequelize` package yields objects that copy does not recognise, and the
// query generator crashes with "attr[0].includes is not a function" (500).
const { fn, col } = sequelize.constructor;

/** { [departmentName]: count } for teachers / courses using those names. */
async function countByName(Model, names) {
    if (!names.length) return {};
    const rows = await Model.findAll({
        attributes: ['department', [fn('COUNT', col('id')), 'n']],
        where: { department: names },
        group: ['department'],
        raw: true,
    });
    return Object.fromEntries(rows.map((r) => [r.department, Number(r.n)]));
}

async function withCounts(items) {
    const names = items.map((d) => d.name);
    const [teachers, courses] = await Promise.all([
        countByName(Teacher, names),
        countByName(Course, names),
    ]);
    return items.map((d) => ({
        ...d,
        teacherCount: teachers[d.name] || 0,
        courseCount: courses[d.name] || 0,
    }));
}

async function getById(id) {
    const row = await redis.byId(Department, id, async () => {
        const r = await Department.findByPk(id, {
            include: [{ model: Teacher, as: 'headTeacher', attributes: [...HEAD_ATTRS, 'email'] }],
        });
        if (!r) return null;
        const d = r.toJSON();
        const [teachers, courses] = await Promise.all([
            Teacher.findAll({
                where: { department: d.name },
                attributes: ['id', 'teacherCode', 'firstName', 'lastName', 'status'],
                order: [['firstName', 'ASC']],
            }),
            Course.findAll({
                where: { department: d.name },
                attributes: ['id', 'code', 'title', 'status'],
                order: [['code', 'ASC']],
            }),
        ]);
        return {
            ...d,
            teachers: teachers.map((t) => t.toJSON()),
            courses: courses.map((c) => c.toJSON()),
            teacherCount: teachers.length,
            courseCount: courses.length,
        };
    });
    if (!row) throw ApiError.notFound('Department not found');
    return row;
}

async function list(query) {
    const { page = 1, limit = 20, status, search } = query;
    const where = {};
    if (status) where.status = status;
    if (search) {
        where[Op.or] = [
            { name: { [Op.like]: `%${search}%` } },
            { code: { [Op.like]: `%${search}%` } },
        ];
    }
    return redis.list(Department, { page, limit, status, search }, async () => {
        const { rows, count } = await Department.findAndCountAll({
            where,
            limit,
            offset: (page - 1) * limit,
            include: [{ model: Teacher, as: 'headTeacher', attributes: HEAD_ATTRS }],
            order: [['name', 'ASC']],
        });
        return {
            items: await withCounts(rows.map((r) => r.toJSON())),
            total: count,
            page,
            limit,
            totalPages: Math.ceil(count / limit) || 1,
        };
    });
}

async function assertTeacherExists(teacherId) {
    if (teacherId == null) return;
    const exists = await Teacher.count({ where: { id: teacherId } });
    if (!exists) throw ApiError.notFound(`Teacher ${teacherId} not found`);
}

async function assertUnique({ code, name }, exceptId) {
    const idClause = exceptId ? { id: { [Op.ne]: exceptId } } : {};
    if (code && (await Department.count({ where: { code, ...idClause } }))) {
        throw ApiError.conflict('Department code already exists');
    }
    if (name && (await Department.count({ where: { name, ...idClause } }))) {
        throw ApiError.conflict('Department name already exists');
    }
}

async function create(data) {
    await assertUnique(data);
    await assertTeacherExists(data.headTeacherId);
    // code is generated (D-1001, D-1002, ...) when not supplied.
    const d = await createWithCode(Department, 'code', 'D', data, (x) => Department.create(x));
    return d.toJSON();
}

async function update(id, data) {
    const d = await Department.findByPk(id);
    if (!d) throw ApiError.notFound('Department not found');
    // The code is assigned once at creation and never changes.
    delete data.code;
    await assertUnique(data, d.id);
    await assertTeacherExists(data.headTeacherId);

    const oldName = d.name;
    await sequelize.transaction(async (transaction) => {
        await d.update(data, { transaction });
        // Keep teachers/courses pointing at the department after a rename.
        if (data.name && data.name !== oldName) {
            await Teacher.update({ department: data.name }, { where: { department: oldName }, transaction });
            await Course.update({ department: data.name }, { where: { department: oldName }, transaction });
        }
    });
    return d.toJSON();
}

async function remove(id) {
    const d = await Department.findByPk(id);
    if (!d) throw ApiError.notFound('Department not found');
    const [teachers, courses] = await Promise.all([
        Teacher.count({ where: { department: d.name } }),
        Course.count({ where: { department: d.name } }),
    ]);
    if (teachers || courses) {
        throw ApiError.conflict(
            `Department is still used by ${teachers} teacher(s) and ${courses} course(s) — reassign them or set it inactive`
        );
    }
    await d.destroy();
}

module.exports = { getById, list, create, update, remove };

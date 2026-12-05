'use strict';

/**
 * departments table + seed one row per department name already used by
 * teachers.department / courses.department, so existing data shows up.
 *
 * @type {import('sequelize-cli').Migration}
 */

const TABLE = 'departments';
const TABLE_OPTS = { charset: 'utf8mb4', collate: 'utf8mb4_unicode_ci' };

module.exports = {
    async up(queryInterface, Sequelize) {
        const tables = (await queryInterface.showAllTables()).map((t) => (typeof t === 'string' ? t : t.tableName));
        if (tables.includes(TABLE)) return; // already there

        await queryInterface.createTable(
            TABLE,
            {
                id: { type: Sequelize.BIGINT.UNSIGNED, autoIncrement: true, primaryKey: true, allowNull: false },
                code: { type: Sequelize.STRING(20), allowNull: false },
                name: { type: Sequelize.STRING(80), allowNull: false },
                head_teacher_id: {
                    type: Sequelize.BIGINT.UNSIGNED,
                    allowNull: true,
                    references: { model: 'teachers', key: 'id' },
                    onDelete: 'SET NULL',
                    onUpdate: 'CASCADE',
                },
                description: { type: Sequelize.TEXT, allowNull: true },
                status: {
                    type: Sequelize.ENUM('active', 'inactive'),
                    allowNull: false,
                    defaultValue: 'active',
                },
                created_at: {
                    type: Sequelize.DATE,
                    allowNull: false,
                    defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
                },
                updated_at: {
                    type: Sequelize.DATE,
                    allowNull: false,
                    defaultValue: Sequelize.literal('CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP'),
                },
            },
            TABLE_OPTS
        );

        await queryInterface.addIndex(TABLE, { name: 'uq_departments_code', unique: true, fields: ['code'] });
        await queryInterface.addIndex(TABLE, { name: 'uq_departments_name', unique: true, fields: ['name'] });
        await queryInterface.addIndex(TABLE, { name: 'ix_departments_head_teacher_id', fields: ['head_teacher_id'] });
        await queryInterface.addIndex(TABLE, { name: 'ix_departments_status', fields: ['status'] });

        // Seed from names already in use.
        const [rows] = await queryInterface.sequelize.query(
            `SELECT DISTINCT TRIM(department) AS name FROM teachers WHERE department IS NOT NULL AND TRIM(department) <> ''
             UNION
             SELECT DISTINCT TRIM(department) AS name FROM courses WHERE department IS NOT NULL AND TRIM(department) <> ''`
        );
        const used = new Set();
        const seed = rows.map(({ name }) => {
            let base = name.toUpperCase().replace(/[^A-Z0-9]+/g, '').slice(0, 16) || 'DEPT';
            let code = base;
            for (let i = 2; used.has(code); i += 1) code = `${base}${i}`;
            used.add(code);
            return { code, name: name.slice(0, 80), status: 'active' };
        });
        if (seed.length) await queryInterface.bulkInsert(TABLE, seed);
    },

    async down(queryInterface) {
        await queryInterface.dropTable(TABLE);
    },
};

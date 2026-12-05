'use strict';

/**
 * Renumber existing business codes into the auto-generated format, in id
 * order, starting at 1001:
 *   students.student_code  -> S-1001, S-1002, ...
 *   teachers.teacher_code  -> T-1001, ...
 *   courses.code           -> C-1001, ...
 *   departments.code       -> D-1001, ...
 *
 * Other tables reference these rows by id, never by code, so nothing else
 * needs updating. The old codes are kept in `code_renumber_backup` so `down`
 * can restore them.
 *
 * @type {import('sequelize-cli').Migration}
 */

const START = 1000;
const BACKUP = 'code_renumber_backup';
const TARGETS = [
    { table: 'students', column: 'student_code', prefix: 'S' },
    { table: 'teachers', column: 'teacher_code', prefix: 'T' },
    { table: 'courses', column: 'code', prefix: 'C' },
    { table: 'departments', column: 'code', prefix: 'D' },
];

async function existingTables(queryInterface) {
    const tables = await queryInterface.showAllTables();
    return new Set(tables.map((t) => (typeof t === 'string' ? t : t.tableName)));
}

module.exports = {
    async up(queryInterface) {
        const { sequelize } = queryInterface;
        const present = await existingTables(queryInterface);
        const targets = TARGETS.filter((t) => present.has(t.table));

        await sequelize.query(
            `CREATE TABLE IF NOT EXISTS \`${BACKUP}\` (
                \`table_name\` VARCHAR(64) NOT NULL,
                \`row_id\` BIGINT UNSIGNED NOT NULL,
                \`old_code\` VARCHAR(20) NULL,
                PRIMARY KEY (\`table_name\`, \`row_id\`)
             ) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`
        );

        await sequelize.transaction(async (transaction) => {
            for (const { table, column, prefix } of targets) {
                await sequelize.query(
                    `INSERT IGNORE INTO \`${BACKUP}\` (table_name, row_id, old_code)
                     SELECT :table, id, \`${column}\` FROM \`${table}\``,
                    { replacements: { table }, transaction }
                );
                // Two passes so the unique index never sees a duplicate midway.
                await sequelize.query(`UPDATE \`${table}\` SET \`${column}\` = CONCAT('~', id)`, { transaction });
                await sequelize.query(
                    `UPDATE \`${table}\` t
                       JOIN (SELECT id, ROW_NUMBER() OVER (ORDER BY id) AS rn FROM \`${table}\`) x
                         ON t.id = x.id
                        SET t.\`${column}\` = CONCAT(:prefix, '-', ${START} + x.rn)`,
                    { replacements: { prefix }, transaction }
                );
            }
        });
    },

    async down(queryInterface) {
        const { sequelize } = queryInterface;
        const present = await existingTables(queryInterface);
        if (!present.has(BACKUP)) return;
        const targets = TARGETS.filter((t) => present.has(t.table));

        await sequelize.transaction(async (transaction) => {
            for (const { table, column } of targets) {
                // Only rows this migration renumbered; rows created later keep their code.
                const join = `JOIN \`${BACKUP}\` b ON b.table_name = :table AND b.row_id = t.id`;
                await sequelize.query(
                    `UPDATE \`${table}\` t ${join} SET t.\`${column}\` = CONCAT('~', t.id)`,
                    { replacements: { table }, transaction }
                );
                await sequelize.query(
                    `UPDATE \`${table}\` t ${join} SET t.\`${column}\` = b.old_code`,
                    { replacements: { table }, transaction }
                );
            }
        });
        await sequelize.query(`DROP TABLE \`${BACKUP}\``);
    },
};

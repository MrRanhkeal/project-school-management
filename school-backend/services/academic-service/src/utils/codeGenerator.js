'use strict';

/**
 * Auto-incrementing business codes, each series starting at 1001:
 * S-1001 (students), T-1001 (teachers), C-1001 (courses), D-1001 (departments).
 *
 * The next number is MAX(existing numeric suffix, 1000) + 1 for codes matching
 * `<PREFIX>-<digits>`, so it continues from rows that already exist
 * (e.g. T-1005 -> T-1006) and ignores custom codes such as "IT" or "MATH".
 * Two concurrent creates can compute the same number; the unique index
 * rejects the second one and createWithCode() retries with a fresh number.
 */

const sequelize = require('../config/database');

const MAX_RETRIES = 5;
// Numbers start at START + 1, i.e. X-1001.
const START = 1000;

function columnOf(Model, attr) {
    const def = Model.getAttributes()[attr];
    return (def && def.field) || attr;
}

async function nextCode(Model, attr, prefix, { width = 4, transaction } = {}) {
    const table = Model.getTableName();
    const column = columnOf(Model, attr);
    const [rows] = await sequelize.query(
        `SELECT MAX(CAST(SUBSTRING(\`${column}\`, :start) AS UNSIGNED)) AS maxNo
           FROM \`${table}\`
          WHERE \`${column}\` REGEXP :pattern`,
        {
            replacements: { start: prefix.length + 2, pattern: `^${prefix}-[0-9]+$` },
            transaction,
        }
    );
    const next = Math.max(Number((rows[0] && rows[0].maxNo) || 0), START) + 1;
    return `${prefix}-${String(next).padStart(width, '0')}`;
}

function isCodeConflict(err, Model, attr) {
    if (!err || err.name !== 'SequelizeUniqueConstraintError') return false;
    const column = columnOf(Model, attr);
    const detail = `${JSON.stringify(err.fields || {})} ${(err.parent && err.parent.sqlMessage) || ''}`;
    return detail.includes(column) || detail.includes(attr);
}

/**
 * Fill data[attr] with the next code (unless the caller supplied one) and run
 * create(data), retrying on a code collision.
 */
async function createWithCode(Model, attr, prefix, data, create, opts = {}) {
    if (data[attr]) return create(data);
    for (let attempt = 1; ; attempt++) {
        data[attr] = await nextCode(Model, attr, prefix, opts);
        try {
            return await create(data);
        } catch (err) {
            if (attempt >= MAX_RETRIES || !isCodeConflict(err, Model, attr)) throw err;
        }
    }
}

module.exports = { nextCode, createWithCode, START };

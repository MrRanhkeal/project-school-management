'use strict';

/**
 * Apply pending migrations from src/migrations on startup.
 *
 * The Docker image runs `node src/index.js` with dev dependencies omitted, so
 * `npm run db:migrate` (sequelize-cli) never runs inside the container and new
 * tables (e.g. `departments`) were simply missing -> every query on them
 * failed with a 500. This runner uses the same `SequelizeMeta` bookkeeping
 * table as sequelize-cli, so the two stay interchangeable: anything applied
 * here shows as "up" in `npm run db:migrate:status` and vice versa.
 *
 * Disable with DB_AUTO_MIGRATE=false.
 */

const fs = require('fs');
const path = require('path');
const { logger } = require('@school/shared');

const MIGRATIONS_DIR = path.resolve(__dirname, '..', 'migrations');
const META_TABLE = 'SequelizeMeta';
const LOCK_NAME = 'academic_service_migrate';

// A DB first built by sequelize.sync() (DB_SYNC=true) already has the tables
// an early migration creates. Treat "already exists" as "already applied".
const ALREADY_APPLIED_CODES = new Set(['ER_TABLE_EXISTS_ERROR', 'ER_DUP_FIELDNAME', 'ER_DUP_KEYNAME']);

async function runMigrations(sequelize) {
    if (process.env.DB_AUTO_MIGRATE === 'false') {
        logger.info('DB_AUTO_MIGRATE=false - skipping startup migrations');
        return;
    }

    const qi = sequelize.getQueryInterface();
    // Use the Sequelize class the connection was built with (the copy under
    // shared/node_modules). This service's own `sequelize` package is a
    // different copy, and its literal()/DataTypes are rejected by the other
    // copy's query generator ("Invalid value Literal { val: 'CURRENT_TIMESTAMP' }").
    const Sequelize = sequelize.constructor;

    // Serialise concurrent replicas starting at the same time.
    await sequelize.query('SELECT GET_LOCK(?, 60) AS got', { replacements: [LOCK_NAME] });
    try {
        await sequelize.query(
            `CREATE TABLE IF NOT EXISTS \`${META_TABLE}\` (
                \`name\` VARCHAR(255) NOT NULL PRIMARY KEY
             ) CHARACTER SET utf8mb3 COLLATE utf8mb3_unicode_ci`
        );
        const [rows] = await sequelize.query(`SELECT name FROM \`${META_TABLE}\``);
        const done = new Set(rows.map((r) => r.name));

        const files = fs
            .readdirSync(MIGRATIONS_DIR)
            .filter((f) => f.endsWith('.js'))
            .sort();

        for (const file of files) {
            if (done.has(file)) continue;
            const migration = require(path.join(MIGRATIONS_DIR, file));
            if (typeof migration.up !== 'function') continue;

            try {
                await migration.up(qi, Sequelize);
                logger.info(`Migration applied: ${file}`);
            } catch (err) {
                const code = err.original?.code || err.parent?.code || err.code;
                if (!ALREADY_APPLIED_CODES.has(code)) {
                    logger.error(`Migration failed: ${file}`, { error: err.message });
                    throw err;
                }
                logger.warn(`Migration ${file} looks already applied (${code}) - marking as done`);
            }
            await sequelize.query(`INSERT INTO \`${META_TABLE}\` (name) VALUES (?)`, { replacements: [file] });
        }
    } finally {
        await sequelize.query('SELECT RELEASE_LOCK(?)', { replacements: [LOCK_NAME] }).catch(() => {});
    }
}

module.exports = { runMigrations };

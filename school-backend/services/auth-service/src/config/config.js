'use strict';
require('dotenv').config({ path: require('path').resolve(__dirname, '../../.env') });

// sequelize-cli config. Mirrors shared/db/createSequelize() so the CLI talks
// to the same DB, with the same naming/charset rules, as the running service.
const base = {
    username: process.env.DB_USER || 'auth_user',
    password: process.env.DB_PASSWORD || 'authpass',
    database: process.env.DB_NAME || 'auth_db',
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT) || 5306,
    dialect: 'mysql',
    dialectOptions: { charset: 'utf8mb4' },
    define: { underscored: true, timestamps: true },
    migrationStorageTableName: 'SequelizeMeta',
};

module.exports = {
    development: base,
    test: { ...base, database: process.env.DB_NAME_TEST || `${base.database}_test` },
    production: base,
};

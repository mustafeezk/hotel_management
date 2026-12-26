const fs = require('fs');
const path = require('path');
const db = require('../config/db');

const migrateAuth = async () => {
    try {
        const migrationPath = path.resolve(__dirname, '../migrations/003_create_management_users.sql');
        const migrationSql = fs.readFileSync(migrationPath, 'utf8');
        await db.query(migrationSql);

        const [columns] = await db.query('SHOW COLUMNS FROM management_users');
        const names = new Set(columns.map((column) => column.Field));
        const required = ['manager_id', 'name', 'phone_number', 'password_hash', 'created_at'];
        const missing = required.filter((name) => !names.has(name));
        if (missing.length) throw new Error(`management_users is missing expected columns: ${missing.join(', ')}`);

        process.stdout.write('management_users migration is ready.\n');
    } catch (error) {
        process.stderr.write(`Auth migration failed: ${error.message || 'unknown database error'}\n`);
        process.exitCode = 1;
    } finally {
        await db.end();
    }
};

void migrateAuth();

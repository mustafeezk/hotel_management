const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const bcrypt = require('bcrypt');
const express = require('express');

const db = require('../config/db');
const { login, currentManager } = require('../controller/authController');
const { requireManager } = require('../middleware/requireManager');

const run = async () => {
    let managerId;
    let server;
    try {
        const phoneNumber = `8${String(crypto.randomInt(0, 1_000_000_000)).padStart(9, '0')}`;
        const password = crypto.randomBytes(24).toString('base64url');
        const passwordHash = await bcrypt.hash(password, 12);
        const [insert] = await db.query(
            `INSERT INTO management_users (name, phone_number, password_hash)
             VALUES (?, ?, ?)`,
            ['Temporary Auth Integration Test', phoneNumber, passwordHash]
        );
        managerId = insert.insertId;

        const app = express();
        app.use(express.json());
        app.post('/api/auth/login', login);
        app.get('/api/auth/me', requireManager, currentManager);
        app.get('/api/protected', requireManager, (_req, res) => res.json({ ok: true }));
        server = app.listen(0, '127.0.0.1');
        await new Promise((resolve) => server.once('listening', resolve));
        const baseUrl = `http://127.0.0.1:${server.address().port}`;

        const rejected = await fetch(`${baseUrl}/api/auth/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ phone_number: phoneNumber, password: 'wrong-password' }),
        });
        assert.equal(rejected.status, 401);

        const accepted = await fetch(`${baseUrl}/api/auth/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ phone_number: phoneNumber, password }),
        });
        assert.equal(accepted.status, 200);
        const session = await accepted.json();
        assert.ok(session.token);
        assert.equal(Object.hasOwn(session.manager, 'password_hash'), false);

        const current = await fetch(`${baseUrl}/api/auth/me`, {
            headers: { Authorization: `Bearer ${session.token}` },
        });
        assert.equal(current.status, 200);

        const protectedWithToken = await fetch(`${baseUrl}/api/protected`, {
            headers: { Authorization: `Bearer ${session.token}` },
        });
        assert.equal(protectedWithToken.status, 200);

        // Simulate the client after logout, which clears the stored token.
        const protectedAfterLogout = await fetch(`${baseUrl}/api/protected`);
        assert.equal(protectedAfterLogout.status, 401);
        process.stdout.write('Live auth flow passed; temporary manager row will be removed.\n');
    } finally {
        if (server) await new Promise((resolve) => server.close(resolve));
        if (managerId) await db.query('DELETE FROM management_users WHERE manager_id = ?', [managerId]);
        await db.end();
    }
};

run().catch((error) => {
    process.stderr.write(`Live auth flow failed: ${error.message || 'unknown error'}\n`);
    process.exitCode = 1;
});

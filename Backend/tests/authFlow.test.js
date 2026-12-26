const assert = require('node:assert/strict');
const { after, before, test } = require('node:test');
const bcrypt = require('bcrypt');
const express = require('express');

const db = require('../config/db');
const { login, currentManager } = require('../controller/authController');
const { requireManager } = require('../middleware/requireManager');

const manager = {
    manager_id: 900001,
    name: 'Test Manager',
    phone_number: '9000000001',
    password_hash: '',
};
let server;
let baseUrl;
let originalQuery;

before(async () => {
    manager.password_hash = await bcrypt.hash('TestPassword-2026!', 4);
    originalQuery = db.query;
    db.query = async (_sql, values) => {
        if (values[0] === manager.phone_number) {
            return [[{ ...manager }], []];
        }
        if (values[0] === manager.manager_id) {
            const { password_hash: _passwordHash, ...profile } = manager;
            return [[profile], []];
        }
        return [[], []];
    };

    const app = express();
    app.use(express.json());
    app.post('/api/auth/login', login);
    app.get('/api/auth/me', requireManager, currentManager);
    app.get('/api/protected', requireManager, (_req, res) => res.json({ ok: true }));
    server = app.listen(0, '127.0.0.1');
    await new Promise((resolve) => server.once('listening', resolve));
    baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
    db.query = originalQuery;
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
    await db.end();
});

test('manager login, protected session, invalid credentials, and logged-out request', async () => {
    const unknownAccount = await fetch(`${baseUrl}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone_number: '9000000002', password: 'incorrect' }),
    });
    assert.equal(unknownAccount.status, 401);

    const badPassword = await fetch(`${baseUrl}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone_number: manager.phone_number, password: 'incorrect' }),
    });
    assert.equal(badPassword.status, 401);

    const loginResponse = await fetch(`${baseUrl}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone_number: manager.phone_number, password: 'TestPassword-2026!' }),
    });
    assert.equal(loginResponse.status, 200);
    const session = await loginResponse.json();
    assert.ok(session.token);
    assert.deepEqual(session.manager, {
        manager_id: manager.manager_id,
        name: manager.name,
        phone_number: manager.phone_number,
    });
    assert.equal(Object.hasOwn(session.manager, 'password_hash'), false);

    const missingTokenResponse = await fetch(`${baseUrl}/api/protected`);
    assert.equal(missingTokenResponse.status, 401);

    const currentResponse = await fetch(`${baseUrl}/api/auth/me`, {
        headers: { Authorization: `Bearer ${session.token}` },
    });
    assert.equal(currentResponse.status, 200);
    assert.equal((await currentResponse.json()).manager.name, manager.name);

    const protectedResponse = await fetch(`${baseUrl}/api/protected`, {
        headers: { Authorization: `Bearer ${session.token}` },
    });
    assert.equal(protectedResponse.status, 200);

    // A client request after logout carries no token and is denied.
    const loggedOutResponse = await fetch(`${baseUrl}/api/protected`);
    assert.equal(loggedOutResponse.status, 401);
});

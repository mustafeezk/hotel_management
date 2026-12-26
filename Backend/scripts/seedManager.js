const readline = require('readline');
const bcrypt = require('bcrypt');
const db = require('../config/db');

const ask = (question) => new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    rl.question(question, (answer) => {
        rl.close();
        resolve(answer.trim());
    });
});

const askSecret = (question) => new Promise((resolve, reject) => {
    if (!process.stdin.isTTY || typeof process.stdin.setRawMode !== 'function') {
        reject(new Error('Run this command in an interactive terminal so the password can be hidden.'));
        return;
    }

    process.stdout.write(question);
    let value = '';
    const onData = (chunk) => {
        const key = chunk.toString('utf8');
        if (key === '\u0003') {
            process.stdin.setRawMode(false);
            process.stdin.pause();
            process.stdin.removeListener('data', onData);
            process.stdout.write('\n');
            reject(new Error('Cancelled.'));
            return;
        }
        if (key === '\r' || key === '\n') {
            process.stdin.setRawMode(false);
            process.stdin.pause();
            process.stdin.removeListener('data', onData);
            process.stdout.write('\n');
            resolve(value);
            return;
        }
        if (key === '\u007f' || key === '\b') {
            value = value.slice(0, -1);
            return;
        }
        if (key.length === 1 && key >= ' ') value += key;
    };

    process.stdin.setEncoding('utf8');
    process.stdin.setRawMode(true);
    process.stdin.resume();
    process.stdin.on('data', onData);
});

const seedManager = async () => {
    try {
        const name = await ask('Manager name: ');
        const phoneNumber = await ask('Mobile number (10 to 15 digits): ');
        if (!name || name.length > 100) throw new Error('Enter a name of 1 to 100 characters.');
        if (!/^\d{10,15}$/.test(phoneNumber)) throw new Error('Enter a mobile number containing 10 to 15 digits.');

        const password = await askSecret('Password (minimum 12 characters): ');
        const confirmation = await askSecret('Confirm password: ');
        if (password.length < 12) throw new Error('Use a password with at least 12 characters.');
        if (Buffer.byteLength(password, 'utf8') > 72) throw new Error('Password must be no more than 72 UTF-8 bytes.');
        if (password !== confirmation) throw new Error('The passwords do not match.');

        const passwordHash = await bcrypt.hash(password, 12);
        await db.query(
            `INSERT INTO management_users (name, phone_number, password_hash)
             VALUES (?, ?, ?)`,
            [name, phoneNumber, passwordHash]
        );
        process.stdout.write('Manager account created.\n');
    } catch (error) {
        process.stderr.write(`${error.message || 'Unable to create manager account.'}\n`);
        process.exitCode = 1;
    } finally {
        await db.end();
    }
};

void seedManager();

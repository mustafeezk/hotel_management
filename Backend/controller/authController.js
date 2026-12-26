const crypto = require('crypto');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const db = require('../config/db');

const isValidPhoneNumber = (value) => typeof value === 'string' && /^\d{10,15}$/.test(value);
let dummyPasswordHashPromise;

const getDummyPasswordHash = () => {
    if (!dummyPasswordHashPromise) {
        dummyPasswordHashPromise = bcrypt.hash(crypto.randomBytes(32).toString('hex'), 12);
    }
    return dummyPasswordHashPromise;
};

const login = async (req, res) => {
    const phoneNumber = typeof req.body?.phone_number === 'string' ? req.body.phone_number.trim() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!isValidPhoneNumber(phoneNumber) || password.length < 1 || Buffer.byteLength(password, 'utf8') > 72) {
        return res.status(400).json({ message: 'Enter a valid mobile number and password.' });
    }

    try {
        const [rows] = await db.query(
            `SELECT manager_id, name, phone_number, password_hash
             FROM management_users
             WHERE phone_number = ?
             LIMIT 1`,
            [phoneNumber]
        );
        const manager = rows[0];
        const storedHash = manager ? manager.password_hash : await getDummyPasswordHash();
        const matches = await bcrypt.compare(password, storedHash);

        if (!matches) {
            return res.status(401).json({ message: 'Invalid mobile number or password.' });
        }

        const token = jwt.sign(
            { manager_id: manager.manager_id },
            process.env.JWT_SECRET,
            { algorithm: 'HS256', expiresIn: '12h' }
        );

        return res.status(200).json({
            token,
            manager: {
                manager_id: manager.manager_id,
                name: manager.name,
                phone_number: manager.phone_number,
            },
        });
    } catch (error) {
        console.error('Manager login error:', error);
        return res.status(500).json({ message: 'Unable to sign in right now. Please try again.' });
    }
};

const currentManager = async (req, res) => {
    try {
        const [rows] = await db.query(
            `SELECT manager_id, name, phone_number
             FROM management_users
             WHERE manager_id = ?
             LIMIT 1`,
            [req.manager.manager_id]
        );
        if (!rows[0]) return res.status(401).json({ message: 'Invalid or expired session' });
        return res.status(200).json({ manager: rows[0] });
    } catch (error) {
        console.error('Manager session lookup error:', error);
        return res.status(500).json({ message: 'Unable to verify your session right now.' });
    }
};

module.exports = { login, currentManager };

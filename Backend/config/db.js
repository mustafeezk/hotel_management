const fs = require('fs');
const path = require('path');
const dotenv = require('dotenv');
const mysql = require('mysql2');

dotenv.config({ path: path.resolve(__dirname, '../.env') });

const requiredVariables = [
    'TIDB_HOST',
    'TIDB_PORT',
    'TIDB_USER',
    'TIDB_PASSWORD',
    'TIDB_DATABASE',
    'TIDB_ENABLE_SSL',
];
const missingVariables = requiredVariables.filter((name) => !process.env[name]);
if (missingVariables.length) {
    const error = new Error(`Missing TiDB configuration variables: ${missingVariables.join(', ')}`);
    error.code = 'TIDB_CONFIGURATION_MISSING';
    throw error;
}
if (process.env.TIDB_ENABLE_SSL.toLowerCase() !== 'true') {
    const error = new Error('TIDB_ENABLE_SSL must be true for this TiDB connection.');
    error.code = 'TIDB_TLS_REQUIRED';
    throw error;
}

const port = Number(process.env.TIDB_PORT);
if (!Number.isInteger(port) || port < 1 || port > 65535) {
    const error = new Error('TIDB_PORT must be a valid TCP port number.');
    error.code = 'TIDB_PORT_INVALID';
    throw error;
}

const caPath = process.env.TIDB_CA_PATH || process.env.CA;
let ca;
if (caPath) {
    const resolvedCaPath = path.isAbsolute(caPath) ? caPath : path.resolve(__dirname, '..', caPath);
    if (!fs.existsSync(resolvedCaPath) || !fs.statSync(resolvedCaPath).isFile()) {
        const error = new Error('The configured TiDB CA certificate file could not be found.');
        error.code = 'TIDB_CA_FILE_MISSING';
        throw error;
    }
    ca = fs.readFileSync(resolvedCaPath);
}

const expectedDatabase = process.env.TIDB_DATABASE;
const pool = mysql.createPool({
    host: process.env.TIDB_HOST,
    port,
    user: process.env.TIDB_USER,
    password: process.env.TIDB_PASSWORD,
    database: expectedDatabase,
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
    enableKeepAlive: true,
    ssl: {
        ...(ca ? { ca } : {}),
        minVersion: 'TLSv1.2',
        rejectUnauthorized: true,
        servername: process.env.TIDB_HOST,
    },
});
const promisePool = pool.promise();

const connectionErrorCategory = (error) => {
    const code = error?.code || '';
    const message = error?.message || '';
    if (code === 'ER_ACCESS_DENIED_ERROR' || code === 'ER_DBACCESS_DENIED_ERROR') return 'authentication failure';
    if (code === 'ER_BAD_DB_ERROR') return 'database does not exist or access was denied';
    if (/CERT|TLS|SSL|UNABLE_TO_VERIFY|SELF_SIGNED/i.test(`${code} ${message}`)) return 'TLS certificate verification failure';
    if (['ENOTFOUND', 'EAI_AGAIN', 'ECONNREFUSED', 'ECONNRESET', 'ETIMEDOUT', 'EHOSTUNREACH', 'ENETUNREACH', 'EACCES', 'EPERM'].includes(code)) {
        return 'network connectivity, host/port, or TiDB IP access restriction';
    }
    if (/access denied|authentication/i.test(message)) return 'authentication failure';
    if (/unknown database|database .* (does not exist|unknown)/i.test(message)) return 'database does not exist or access was denied';
    if (/getaddrinfo|timed out|connection refused|network is unreachable|host is unreachable/i.test(message)) {
        return 'network connectivity, host/port, or TiDB IP access restriction';
    }
    return 'TiDB connection or configuration failure';
};

const verifyConnection = async () => {
    let connection;
    try {
        connection = await promisePool.getConnection();
        const [[probe]] = await connection.query('SELECT 1 AS result');
        const [[selection]] = await connection.query('SELECT DATABASE() AS databaseName');
        const [[version]] = await connection.query('SELECT VERSION() AS version');

        if (Number(probe.result) !== 1) {
            const error = new Error('TiDB SELECT 1 health check returned an unexpected result.');
            error.code = 'TIDB_HEALTH_CHECK_FAILED';
            throw error;
        }
        if (selection.databaseName !== expectedDatabase) {
            const error = new Error('The selected TiDB database does not match TIDB_DATABASE.');
            error.code = 'TIDB_DATABASE_MISMATCH';
            throw error;
        }

        return {
            probe: Number(probe.result),
            database: selection.databaseName,
            version: version.version,
        };
    } catch (error) {
        error.category = connectionErrorCategory(error);
        throw error;
    } finally {
        if (connection) connection.release();
    }
};

module.exports = Object.assign(promisePool, { verifyConnection, connectionErrorCategory });

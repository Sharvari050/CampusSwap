// db.js - one shared connection POOL to MySQL.
// A pool keeps a few connections open and reuses them, which is faster
// than opening a new connection for every request.
const mysql = require('mysql2/promise');

// Cloud databases (e.g. Aiven) require an encrypted SSL connection.
// Locally DB_SSL is not set, so no SSL is used.
// DB_CA_CERT = the provider's CA certificate, which proves we're talking
// to the real database server and not an impostor.
let ssl;
if (process.env.DB_SSL === 'true') {
  ssl = process.env.DB_CA_CERT
    ? { ca: process.env.DB_CA_CERT.replace(/\\n/g, '\n'), rejectUnauthorized: true }
    : { rejectUnauthorized: false }; // encrypted, but server identity not verified
  if (!process.env.DB_CA_CERT) console.warn('DB_SSL is on but DB_CA_CERT is missing - certificate not verified');
}

const pool = mysql.createPool({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT) || 3306,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  ssl,
  connectionLimit: 10,
  decimalNumbers: true, // return DECIMAL prices as numbers, not strings
});

module.exports = pool;

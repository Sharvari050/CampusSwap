// Password hashing + "must be logged in" checks.
const crypto = require('crypto');
const HttpError = require('./httpError');

// Hash = one-way scramble. We store "salt:hash", never the password.
// The random salt makes two identical passwords produce different hashes.
function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

// Re-hash the attempt with the stored salt and compare.
function verifyPassword(password, stored) {
  const [salt, hash] = stored.split(':');
  const attempt = crypto.scryptSync(password, salt, 64);
  return crypto.timingSafeEqual(attempt, Buffer.from(hash, 'hex'));
}

// Middleware: stop the request with 401 unless someone is logged in.
function requireLogin(req, res, next) {
  if (!req.session.user) return next(new HttpError(401, 'Please log in first'));
  next();
}

function requireAdmin(req, res, next) {
  if (!req.session.user || !req.session.user.is_admin) {
    return next(new HttpError(403, 'Admins only'));
  }
  next();
}

module.exports = { hashPassword, verifyPassword, requireLogin, requireAdmin };

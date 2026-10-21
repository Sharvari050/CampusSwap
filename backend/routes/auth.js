// /api/auth - register, login, logout, "who am I"
const express = require('express');
const pool = require('../db');
const HttpError = require('../utils/httpError');
const { hashPassword, verifyPassword } = require('../utils/auth');

const router = express.Router();

// POST /api/auth/register
router.post('/register', async (req, res) => {
  const { full_name, email, password, phone, branch_id, semester_id } = req.body;
  if (!full_name || !email || !password || !branch_id || !semester_id) {
    throw new HttpError(400, 'Name, email, password, branch and semester are required');
  }
  if (password.length < 6) throw new HttpError(400, 'Password must be at least 6 characters');

  try {
    // "?" placeholders: mysql2 escapes the values, preventing SQL injection.
    const [result] = await pool.query(
      `INSERT INTO student (full_name, email, password_hash, phone, branch_id, semester_id)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [full_name.trim(), email.trim().toLowerCase(), hashPassword(password), phone || null, branch_id, semester_id]
    );
    req.session.user = { student_id: result.insertId, full_name, is_admin: false };
    res.status(201).json({ message: 'Registered', user: req.session.user });
  } catch (err) {
    // The UNIQUE constraint on email rejects duplicates.
    if (err.code === 'ER_DUP_ENTRY') throw new HttpError(409, 'That email is already registered');
    throw err;
  }
});

// POST /api/auth/login
router.post('/login', async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) throw new HttpError(400, 'Email and password are required');

  const [rows] = await pool.query(
    'SELECT student_id, full_name, password_hash, is_admin FROM student WHERE email = ?',
    [email.trim().toLowerCase()]
  );
  const student = rows[0];
  // Same message for "no such email" and "wrong password", so attackers
  // can't discover which emails are registered.
  if (!student || !verifyPassword(password, student.password_hash)) {
    throw new HttpError(401, 'Invalid email or password');
  }
  req.session.user = {
    student_id: student.student_id,
    full_name: student.full_name,
    is_admin: !!student.is_admin,
  };
  res.json({ message: 'Logged in', user: req.session.user });
});

// POST /api/auth/logout
router.post('/logout', (req, res) => {
  req.session.destroy(() => res.json({ message: 'Logged out' }));
});

// GET /api/auth/me - the logged-in user's profile (or null)
router.get('/me', async (req, res) => {
  if (!req.session.user) return res.json({ user: null });
  const [rows] = await pool.query(
    `SELECT s.student_id, s.full_name, s.email, s.phone, s.is_admin,
            b.branch_code, sem.semester_no, s.branch_id, s.semester_id
     FROM student s
     JOIN branch b     ON s.branch_id   = b.branch_id
     JOIN semester sem ON s.semester_id = sem.semester_id
     WHERE s.student_id = ?`,
    [req.session.user.student_id]
  );
  res.json({ user: rows[0] || null });
});

module.exports = router;

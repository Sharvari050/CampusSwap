// /api/meta - dropdown data: branches, semesters, categories, subjects, products
const express = require('express');
const pool = require('../db');

const router = express.Router();

// GET /api/meta
router.get('/', async (req, res) => {
  const [branches]   = await pool.query('SELECT branch_id, branch_code, branch_name FROM branch ORDER BY branch_code');
  const [semesters]  = await pool.query('SELECT semester_id, semester_no FROM semester ORDER BY semester_no');
  const [categories] = await pool.query('SELECT category_id, category_name FROM category ORDER BY category_name');
  const [subjects]   = await pool.query(
    `SELECT sub.subject_id, sub.subject_code, sub.subject_name, b.branch_code, sem.semester_no
     FROM subject sub
     JOIN branch b     ON sub.branch_id   = b.branch_id
     JOIN semester sem ON sub.semester_id = sem.semester_id
     ORDER BY b.branch_code, sem.semester_no, sub.subject_name`
  );
  res.json({ branches, semesters, categories, subjects });
});

// GET /api/meta/products - existing products, so sellers can reuse one
router.get('/products', async (req, res) => {
  const [products] = await pool.query(
    `SELECT p.product_id, p.product_name, p.author_brand, p.edition, c.category_name
     FROM product p JOIN category c ON p.category_id = c.category_id
     ORDER BY p.product_name`
  );
  res.json(products);
});

module.exports = router;

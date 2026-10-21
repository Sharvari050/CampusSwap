// /api/reports - admin-only reports, read from the database VIEWS
const express = require('express');
const pool = require('../db');
const { requireAdmin } = require('../utils/auth');

const router = express.Router();
router.use(requireAdmin);

// GET /api/reports - everything the Reports page needs in one response
router.get('/', async (req, res) => {
  const [[summary]] = await pool.query(`
    SELECT (SELECT COUNT(*) FROM student WHERE is_admin = FALSE)          AS students,
           (SELECT COUNT(*) FROM listing WHERE status = 'Available')      AS available_listings,
           (SELECT COUNT(*) FROM orders  WHERE status = 'Completed')      AS completed_orders,
           (SELECT COALESCE(SUM(amount), 0) FROM orders WHERE status = 'Completed') AS total_sales`);
  const [categories]  = await pool.query('SELECT * FROM vw_category_stats ORDER BY total_listings DESC');
  const [sellers]     = await pool.query('SELECT * FROM vw_seller_ratings ORDER BY avg_rating DESC, total_reviews DESC');
  const [orderStatus] = await pool.query(
    'SELECT order_status, COUNT(*) AS orders, SUM(amount) AS total_value FROM vw_order_report GROUP BY order_status');
  const [orders]      = await pool.query('SELECT * FROM vw_order_report ORDER BY order_date DESC');
  const [subjects]    = await pool.query('SELECT * FROM vw_subject_listing_count ORDER BY listings DESC, subject_code');
  const [topBuyers]   = await pool.query(`
    SELECT s.full_name, COUNT(*) AS purchases, SUM(o.amount) AS total_spent
    FROM orders o JOIN student s ON o.buyer_id = s.student_id
    WHERE o.status = 'Completed'
    GROUP BY s.student_id, s.full_name
    HAVING COUNT(*) > 1
    ORDER BY purchases DESC`);
  const [audit]       = await pool.query(`
    SELECT a.audit_id, a.listing_id, p.product_name, a.old_status, a.new_status, a.changed_at
    FROM listing_audit a
    JOIN listing l ON a.listing_id = l.listing_id
    JOIN product p ON l.product_id = p.product_id
    ORDER BY a.audit_id DESC LIMIT 20`);

  res.json({ summary, categories, sellers, orderStatus, orders, subjects, topBuyers, audit });
});

module.exports = router;

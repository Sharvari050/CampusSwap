// /api/orders - buying and cancelling. The main TRANSACTION demo.
const express = require('express');
const pool = require('../db');
const HttpError = require('../utils/httpError');
const { requireLogin } = require('../utils/auth');

const router = express.Router();
router.use(requireLogin); // every orders route needs a logged-in user

const METHODS = ['UPI', 'Card', 'Cash'];

// POST /api/orders  { listing_id, method, simulate_failure? }
// Buying touches 3 tables: orders (INSERT), payment (INSERT), listing (UPDATE).
// If any step fails, ROLLBACK undoes all of them -> no half-finished purchase.
router.post('/', async (req, res) => {
  const { listing_id, method, simulate_failure } = req.body;
  const buyerId = req.session.user.student_id;
  if (!listing_id) throw new HttpError(400, 'listing_id is required');
  if (!METHODS.includes(method)) throw new HttpError(400, 'Payment method must be UPI, Card or Cash');

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();                                   // START TRANSACTION

    // FOR UPDATE locks this row until COMMIT, so two buyers clicking
    // "Buy" at the same moment cannot both buy the same item.
    const [[listing]] = await conn.query(
      'SELECT listing_id, seller_id, price, status, listing_type FROM listing WHERE listing_id = ? FOR UPDATE',
      [listing_id]
    );
    if (!listing) throw new HttpError(404, 'Listing not found');
    if (listing.status !== 'Available') throw new HttpError(409, 'This item is no longer available');
    if (listing.seller_id === buyerId) throw new HttpError(400, 'You cannot buy your own listing');
    if (listing.listing_type === 'Exchange') throw new HttpError(400, 'This item is for exchange only');

    const [order] = await conn.query(
      "INSERT INTO orders (buyer_id, listing_id, amount, status) VALUES (?, ?, ?, 'Completed')",
      [buyerId, listing_id, listing.price]
    );
    await conn.query(
      "INSERT INTO payment (order_id, method, status, paid_at) VALUES (?, ?, 'Success', NOW())",
      [order.insertId, method]
    );

    // Demo switch: pretend the payment gateway crashed AFTER the inserts.
    if (simulate_failure) throw new HttpError(502, 'Simulated payment failure - transaction rolled back');

    await conn.query("UPDATE listing SET status = 'Sold' WHERE listing_id = ?", [listing_id]);

    await conn.commit();                                             // COMMIT: make it permanent
    res.status(201).json({ message: 'Purchase complete', order_id: order.insertId });
  } catch (err) {
    await conn.rollback();                                           // ROLLBACK: undo everything above
    throw err;
  } finally {
    conn.release();
  }
});

// GET /api/orders/mine - things I bought
router.get('/mine', async (req, res) => {
  const [rows] = await pool.query(
    `SELECT o.order_id, o.amount, o.status, o.order_date,
            p.product_name, l.listing_id, s.full_name AS seller_name,
            pay.method, pay.status AS payment_status,
            r.rating AS my_rating
     FROM orders o
     JOIN listing l      ON o.listing_id = l.listing_id
     JOIN product p      ON l.product_id = p.product_id
     JOIN student s      ON l.seller_id  = s.student_id
     LEFT JOIN payment pay ON pay.order_id = o.order_id
     LEFT JOIN review r    ON r.order_id   = o.order_id
     WHERE o.buyer_id = ?
     ORDER BY o.order_date DESC`,
    [req.session.user.student_id]
  );
  res.json(rows);
});

// GET /api/orders/sales - my listings that others bought
router.get('/sales', async (req, res) => {
  const [rows] = await pool.query(
    `SELECT o.order_id, o.amount, o.status, o.order_date,
            p.product_name, b.full_name AS buyer_name, pay.status AS payment_status
     FROM orders o
     JOIN listing l      ON o.listing_id = l.listing_id
     JOIN product p      ON l.product_id = p.product_id
     JOIN student b      ON o.buyer_id   = b.student_id
     LEFT JOIN payment pay ON pay.order_id = o.order_id
     WHERE l.seller_id = ?
     ORDER BY o.order_date DESC`,
    [req.session.user.student_id]
  );
  res.json(rows);
});

// POST /api/orders/:id/cancel - another 3-table transaction:
// order -> Cancelled, payment -> Refunded, listing -> Available again.
router.post('/:id/cancel', async (req, res) => {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const [[order]] = await conn.query('SELECT * FROM orders WHERE order_id = ? FOR UPDATE', [req.params.id]);
    if (!order) throw new HttpError(404, 'Order not found');
    if (order.buyer_id !== req.session.user.student_id) throw new HttpError(403, 'Not your order');
    if (order.status !== 'Completed') throw new HttpError(409, 'Only completed orders can be cancelled');
    const [[review]] = await conn.query('SELECT review_id FROM review WHERE order_id = ?', [order.order_id]);
    if (review) throw new HttpError(409, 'Reviewed orders cannot be cancelled');

    await conn.query("UPDATE orders  SET status = 'Cancelled' WHERE order_id = ?", [order.order_id]);
    await conn.query("UPDATE payment SET status = 'Refunded'  WHERE order_id = ?", [order.order_id]);
    await conn.query("UPDATE listing SET status = 'Available' WHERE listing_id = ?", [order.listing_id]);

    await conn.commit();
    res.json({ message: 'Order cancelled and refunded' });
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
});

module.exports = router;

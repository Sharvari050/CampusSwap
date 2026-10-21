// /api/reviews - rate a seller after a completed purchase
const express = require('express');
const pool = require('../db');
const HttpError = require('../utils/httpError');
const { requireLogin } = require('../utils/auth');

const router = express.Router();

// POST /api/reviews  { order_id, rating, comment }
router.post('/', requireLogin, async (req, res) => {
  const { order_id, comment } = req.body;
  const rating = Number(req.body.rating);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    throw new HttpError(400, 'Rating must be a whole number from 1 to 5');
  }

  const [[order]] = await pool.query('SELECT buyer_id, status FROM orders WHERE order_id = ?', [order_id]);
  if (!order) throw new HttpError(404, 'Order not found');
  if (order.buyer_id !== req.session.user.student_id) throw new HttpError(403, 'You can only review your own purchases');
  if (order.status !== 'Completed') throw new HttpError(409, 'Only completed orders can be reviewed');

  try {
    await pool.query('INSERT INTO review (order_id, rating, comment) VALUES (?, ?, ?)', [order_id, rating, comment || null]);
  } catch (err) {
    // UNIQUE(order_id) in the schema enforces "one review per order".
    if (err.code === 'ER_DUP_ENTRY') throw new HttpError(409, 'You already reviewed this order');
    throw err;
  }
  res.status(201).json({ message: 'Review added' });
});

// GET /api/reviews/seller/:id - all reviews a seller has received
router.get('/seller/:id', async (req, res) => {
  const [reviews] = await pool.query(
    `SELECT r.rating, r.comment, r.created_at, buyer.full_name AS reviewer, p.product_name
     FROM review r
     JOIN orders o       ON r.order_id   = o.order_id
     JOIN student buyer  ON o.buyer_id   = buyer.student_id
     JOIN listing l      ON o.listing_id = l.listing_id
     JOIN product p      ON l.product_id = p.product_id
     WHERE l.seller_id = ?
     ORDER BY r.created_at DESC`,
    [req.params.id]
  );
  res.json(reviews);
});

module.exports = router;

// /api/wishlist - save listings for later (student <-> listing bridge table)
const express = require('express');
const pool = require('../db');
const HttpError = require('../utils/httpError');
const { requireLogin } = require('../utils/auth');

const router = express.Router();
router.use(requireLogin);

// GET /api/wishlist
router.get('/', async (req, res) => {
  const [rows] = await pool.query(
    `SELECT w.listing_id, w.added_at, l.price, l.status, l.item_condition,
            p.product_name, s.full_name AS seller_name
     FROM wishlist w
     JOIN listing l ON w.listing_id = l.listing_id
     JOIN product p ON l.product_id = p.product_id
     JOIN student s ON l.seller_id  = s.student_id
     WHERE w.student_id = ?
     ORDER BY w.added_at DESC`,
    [req.session.user.student_id]
  );
  res.json(rows);
});

// POST /api/wishlist  { listing_id }
router.post('/', async (req, res) => {
  const { listing_id } = req.body;
  if (!listing_id) throw new HttpError(400, 'listing_id is required');
  try {
    // INSERT IGNORE: adding the same item twice is silently skipped
    // (the composite primary key would otherwise reject it).
    await pool.query('INSERT IGNORE INTO wishlist (student_id, listing_id) VALUES (?, ?)',
      [req.session.user.student_id, listing_id]);
  } catch (err) {
    if (err.code === 'ER_NO_REFERENCED_ROW_2') throw new HttpError(404, 'Listing not found');
    throw err;
  }
  res.status(201).json({ message: 'Added to wishlist' });
});

// DELETE /api/wishlist/:listingId
router.delete('/:listingId', async (req, res) => {
  await pool.query('DELETE FROM wishlist WHERE student_id = ? AND listing_id = ?',
    [req.session.user.student_id, req.params.listingId]);
  res.json({ message: 'Removed from wishlist' });
});

module.exports = router;

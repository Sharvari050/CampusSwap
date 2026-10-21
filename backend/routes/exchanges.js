// /api/exchanges - offer one of my listings in exchange for someone else's
const express = require('express');
const pool = require('../db');
const HttpError = require('../utils/httpError');
const { requireLogin } = require('../utils/auth');

const router = express.Router();
router.use(requireLogin);

// POST /api/exchanges  { offered_listing_id, requested_listing_id, message }
router.post('/', async (req, res) => {
  const { offered_listing_id, requested_listing_id, message } = req.body;
  const me = req.session.user.student_id;

  const [rows] = await pool.query(
    'SELECT listing_id, seller_id, status, listing_type FROM listing WHERE listing_id IN (?, ?)',
    [offered_listing_id, requested_listing_id]
  );
  const offered = rows.find(r => r.listing_id === Number(offered_listing_id));
  const requested = rows.find(r => r.listing_id === Number(requested_listing_id));
  if (!offered || !requested) throw new HttpError(404, 'Listing not found');
  if (offered.seller_id !== me) throw new HttpError(403, 'You can only offer your own listing');
  if (requested.seller_id === me) throw new HttpError(400, 'You cannot exchange with yourself');
  for (const l of [offered, requested]) {
    if (l.status !== 'Available') throw new HttpError(409, 'Both listings must be available');
    if (l.listing_type === 'Sale') throw new HttpError(400, 'Both listings must allow exchange');
  }

  await pool.query(
    'INSERT INTO exchange_request (offered_listing_id, requested_listing_id, message) VALUES (?, ?, ?)',
    [offered_listing_id, requested_listing_id, message || null]
  );
  res.status(201).json({ message: 'Exchange request sent' });
});

// GET /api/exchanges - requests I sent and requests I received
router.get('/', async (req, res) => {
  const me = req.session.user.student_id;
  // Two aliases of the same tables (offered side "o..", requested side "r..").
  const sql = `
    SELECT er.request_id, er.status, er.message, er.created_at,
           op.product_name AS offered_product,   os.full_name AS offered_by,
           rp.product_name AS requested_product, rs.full_name AS requested_from
    FROM exchange_request er
    JOIN listing ol ON er.offered_listing_id   = ol.listing_id
    JOIN product op ON ol.product_id = op.product_id
    JOIN student os ON ol.seller_id  = os.student_id
    JOIN listing rl ON er.requested_listing_id = rl.listing_id
    JOIN product rp ON rl.product_id = rp.product_id
    JOIN student rs ON rl.seller_id  = rs.student_id`;
  const [sent] = await pool.query(`${sql} WHERE ol.seller_id = ? ORDER BY er.created_at DESC`, [me]);
  const [received] = await pool.query(`${sql} WHERE rl.seller_id = ? ORDER BY er.created_at DESC`, [me]);
  res.json({ sent, received });
});

// PUT /api/exchanges/:id  { action: 'accept' | 'reject' | 'cancel' }
router.put('/:id', async (req, res) => {
  const { action } = req.body;
  const me = req.session.user.student_id;

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [[er]] = await conn.query(
      `SELECT er.*, ol.seller_id AS offerer_id, rl.seller_id AS owner_id
       FROM exchange_request er
       JOIN listing ol ON er.offered_listing_id   = ol.listing_id
       JOIN listing rl ON er.requested_listing_id = rl.listing_id
       WHERE er.request_id = ? FOR UPDATE`,
      [req.params.id]
    );
    if (!er) throw new HttpError(404, 'Request not found');
    if (er.status !== 'Pending') throw new HttpError(409, 'This request is no longer pending');

    if (action === 'cancel') {
      if (er.offerer_id !== me) throw new HttpError(403, 'Only the sender can cancel');
      await conn.query("UPDATE exchange_request SET status = 'Cancelled' WHERE request_id = ?", [er.request_id]);
    } else if (action === 'reject') {
      if (er.owner_id !== me) throw new HttpError(403, 'Only the receiver can reject');
      await conn.query("UPDATE exchange_request SET status = 'Rejected' WHERE request_id = ?", [er.request_id]);
    } else if (action === 'accept') {
      if (er.owner_id !== me) throw new HttpError(403, 'Only the receiver can accept');
      const ids = [er.offered_listing_id, er.requested_listing_id];
      const [locked] = await conn.query(
        "SELECT listing_id FROM listing WHERE listing_id IN (?, ?) AND status = 'Available' FOR UPDATE", ids);
      if (locked.length !== 2) throw new HttpError(409, 'One of the items is no longer available');

      await conn.query("UPDATE exchange_request SET status = 'Accepted' WHERE request_id = ?", [er.request_id]);
      await conn.query("UPDATE listing SET status = 'Sold' WHERE listing_id IN (?, ?)", ids);
      // Any other pending requests involving these two items are now impossible.
      await conn.query(
        `UPDATE exchange_request SET status = 'Rejected'
         WHERE status = 'Pending' AND request_id <> ?
           AND (offered_listing_id IN (?, ?) OR requested_listing_id IN (?, ?))`,
        [er.request_id, ...ids, ...ids]
      );
    } else {
      throw new HttpError(400, "action must be 'accept', 'reject' or 'cancel'");
    }

    await conn.commit();
    res.json({ message: `Request ${action}ed` });
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
});

module.exports = router;

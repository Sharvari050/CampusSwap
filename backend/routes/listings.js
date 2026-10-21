// /api/listings - search, view, create, edit, remove listings
const express = require('express');
const pool = require('../db');
const HttpError = require('../utils/httpError');
const { requireLogin } = require('../utils/auth');

const router = express.Router();

const CONDITIONS = ['New', 'Like New', 'Good', 'Fair', 'Poor'];
const TYPES = ['Sale', 'Exchange', 'Both'];

// Columns shared by the search and detail queries.
// LEFT JOIN for branch/semester because a calculator has NULL there.
const LISTING_SELECT = `
  SELECT l.listing_id, l.price, l.item_condition, l.listing_type, l.status,
         l.description, l.created_at,
         p.product_id, p.product_name, p.author_brand, p.edition,
         c.category_name, b.branch_code, sem.semester_no,
         s.student_id AS seller_id, s.full_name AS seller_name
  FROM listing l
  JOIN product p        ON l.product_id  = p.product_id
  JOIN category c       ON p.category_id = c.category_id
  LEFT JOIN branch b    ON p.branch_id   = b.branch_id
  LEFT JOIN semester sem ON p.semester_id = sem.semester_id
  JOIN student s        ON l.seller_id   = s.student_id`;

// Only these ORDER BY clauses are allowed (never put user text into SQL).
const SORTS = {
  newest: 'l.created_at DESC',
  price_asc: 'l.price ASC',
  price_desc: 'l.price DESC',
};

// GET /api/listings?q=&branch=CSE&semester=5&category=1&subject=3&maxPrice=300&condition=Good&sort=price_asc
router.get('/', async (req, res) => {
  const { q, branch, semester, category, subject, maxPrice, condition, sort } = req.query;
  const where = ["l.status = 'Available'"];
  const params = [];

  if (q) {
    where.push('(p.product_name LIKE ? OR p.author_brand LIKE ?)');
    params.push(`%${q}%`, `%${q}%`);
  }
  if (branch)    { where.push('b.branch_code = ?');   params.push(branch); }
  if (semester)  { where.push('sem.semester_no = ?'); params.push(semester); }
  if (category)  { where.push('c.category_id = ?');   params.push(category); }
  if (condition) { where.push('l.item_condition = ?'); params.push(condition); }
  if (maxPrice)  { where.push('l.price <= ?');        params.push(maxPrice); }
  if (subject) {
    // Nested query through the product_subject bridge table.
    where.push('EXISTS (SELECT 1 FROM product_subject ps WHERE ps.product_id = p.product_id AND ps.subject_id = ?)');
    params.push(subject);
  }

  const orderBy = SORTS[sort] || SORTS.newest;
  const [rows] = await pool.query(
    `${LISTING_SELECT} WHERE ${where.join(' AND ')} ORDER BY ${orderBy}`,
    params
  );
  res.json(rows);
});

// GET /api/listings/mine - every listing I created, any status
router.get('/mine', requireLogin, async (req, res) => {
  const [rows] = await pool.query(
    `${LISTING_SELECT} WHERE l.seller_id = ? ORDER BY l.created_at DESC`,
    [req.session.user.student_id]
  );
  res.json(rows);
});

// GET /api/listings/recommended - calls the sp_recommendations STORED PROCEDURE.
// A CALL returns [resultRows, statusInfo], so we take the first part.
router.get('/recommended', requireLogin, async (req, res) => {
  const [results] = await pool.query('CALL sp_recommendations(?)', [req.session.user.student_id]);
  res.json(results[0]);
});

// GET /api/listings/:id - one listing with its subjects and seller rating
router.get('/:id', async (req, res) => {
  const [rows] = await pool.query(`${LISTING_SELECT} WHERE l.listing_id = ?`, [req.params.id]);
  const listing = rows[0];
  if (!listing) throw new HttpError(404, 'Listing not found');

  const [subjects] = await pool.query(
    `SELECT sub.subject_code, sub.subject_name
     FROM product_subject ps JOIN subject sub ON ps.subject_id = sub.subject_id
     WHERE ps.product_id = ?`,
    [listing.product_id]
  );
  // Seller's average rating: review -> order -> listing -> seller.
  const [[rating]] = await pool.query(
    `SELECT ROUND(AVG(r.rating), 1) AS avg_rating, COUNT(r.review_id) AS review_count
     FROM review r
     JOIN orders o  ON r.order_id   = o.order_id
     JOIN listing l ON o.listing_id = l.listing_id
     WHERE l.seller_id = ?`,
    [listing.seller_id]
  );
  const [[seller]] = await pool.query(
    'SELECT email, phone FROM student WHERE student_id = ?',
    [listing.seller_id]
  );
  res.json({ ...listing, subjects, seller_rating: rating, seller_contact: seller });
});

// POST /api/listings - create a listing.
// Either reuse an existing product (product_id) or describe a new one.
router.post('/', requireLogin, async (req, res) => {
  const b = req.body;
  const price = Number(b.price);
  if (!(price >= 0)) throw new HttpError(400, 'Price must be a number 0 or more');
  if (!CONDITIONS.includes(b.item_condition)) throw new HttpError(400, 'Invalid condition');
  if (!TYPES.includes(b.listing_type || 'Sale')) throw new HttpError(400, 'Invalid listing type');
  if (!b.product_id && (!b.product_name || !b.category_id)) {
    throw new HttpError(400, 'Choose an existing product or enter a product name and category');
  }

  // Creating a new product + its subjects + the listing must all succeed
  // or all fail together -> a transaction.
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    let productId = b.product_id;
    if (!productId) {
      const [p] = await conn.query(
        `INSERT INTO product (product_name, author_brand, edition, category_id, branch_id, semester_id)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [b.product_name.trim(), b.author_brand || null, b.edition || null,
         b.category_id, b.branch_id || null, b.semester_id || null]
      );
      productId = p.insertId;
      for (const subjectId of b.subject_ids || []) {
        await conn.query('INSERT INTO product_subject (product_id, subject_id) VALUES (?, ?)', [productId, subjectId]);
      }
    }

    const [l] = await conn.query(
      `INSERT INTO listing (seller_id, product_id, price, item_condition, listing_type, description)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [req.session.user.student_id, productId, price, b.item_condition, b.listing_type || 'Sale', b.description || null]
    );

    await conn.commit();
    res.status(201).json({ message: 'Listing created', listing_id: l.insertId });
  } catch (err) {
    await conn.rollback();
    if (err.code === 'ER_NO_REFERENCED_ROW_2') throw new HttpError(400, 'Invalid product, category, branch, semester or subject');
    throw err;
  } finally {
    conn.release(); // give the connection back to the pool
  }
});

// Load a listing and make sure the logged-in user owns it.
async function getOwnListing(listingId, studentId) {
  const [[listing]] = await pool.query('SELECT * FROM listing WHERE listing_id = ?', [listingId]);
  if (!listing) throw new HttpError(404, 'Listing not found');
  if (listing.seller_id !== studentId) throw new HttpError(403, 'You can only change your own listings');
  return listing;
}

// PUT /api/listings/:id - edit price/condition/description/type/status
router.put('/:id', requireLogin, async (req, res) => {
  const listing = await getOwnListing(req.params.id, req.session.user.student_id);
  if (listing.status === 'Sold') throw new HttpError(409, 'Sold listings cannot be edited');

  const b = req.body;
  const price = b.price !== undefined ? Number(b.price) : listing.price;
  if (!(price >= 0)) throw new HttpError(400, 'Price must be a number 0 or more');
  const condition = b.item_condition || listing.item_condition;
  if (!CONDITIONS.includes(condition)) throw new HttpError(400, 'Invalid condition');
  const type = b.listing_type || listing.listing_type;
  if (!TYPES.includes(type)) throw new HttpError(400, 'Invalid listing type');
  const status = b.status || listing.status;
  if (!['Available', 'Removed'].includes(status)) throw new HttpError(400, 'Status can only be Available or Removed');

  await pool.query(
    `UPDATE listing SET price = ?, item_condition = ?, listing_type = ?, description = ?, status = ?
     WHERE listing_id = ?`,
    [price, condition, type, b.description ?? listing.description, status, listing.listing_id]
  );
  res.json({ message: 'Listing updated' });
});

// DELETE /api/listings/:id - "soft delete": mark as Removed.
// A real DELETE would fail (or lose history) because orders/reviews
// reference the listing through foreign keys.
router.delete('/:id', requireLogin, async (req, res) => {
  const listing = await getOwnListing(req.params.id, req.session.user.student_id);
  if (listing.status === 'Sold') throw new HttpError(409, 'Sold listings cannot be removed');
  await pool.query("UPDATE listing SET status = 'Removed' WHERE listing_id = ?", [listing.listing_id]);
  res.json({ message: 'Listing removed' });
});

module.exports = router;

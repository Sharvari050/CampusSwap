-- =====================================================================
-- CampusSwap - VIEWS (run after schema.sql + seed.sql)
-- A view is a saved SELECT that behaves like a read-only virtual table.
-- It stores no data: every time you query it, the SELECT runs again,
-- so it is always up to date. Used by the admin Reports page.
-- =====================================================================
USE campusswap;

-- Every available listing with all its readable details (hides the joins).
CREATE OR REPLACE VIEW vw_available_listings AS
SELECT l.listing_id, p.product_name, p.author_brand, c.category_name,
       b.branch_code, sem.semester_no, l.price, l.item_condition,
       l.listing_type, s.full_name AS seller_name, l.created_at
FROM listing l
JOIN product p         ON l.product_id  = p.product_id
JOIN category c        ON p.category_id = c.category_id
LEFT JOIN branch b     ON p.branch_id   = b.branch_id
LEFT JOIN semester sem ON p.semester_id = sem.semester_id
JOIN student s         ON l.seller_id   = s.student_id
WHERE l.status = 'Available';

-- Average rating per seller (review -> order -> listing -> seller).
CREATE OR REPLACE VIEW vw_seller_ratings AS
SELECT s.student_id AS seller_id, s.full_name AS seller_name,
       COUNT(r.review_id)      AS total_reviews,
       ROUND(AVG(r.rating), 2) AS avg_rating
FROM review r
JOIN orders o  ON r.order_id   = o.order_id
JOIN listing l ON o.listing_id = l.listing_id
JOIN student s ON l.seller_id  = s.student_id
GROUP BY s.student_id, s.full_name;

-- One row per order with buyer, seller, item and payment.
CREATE OR REPLACE VIEW vw_order_report AS
SELECT o.order_id, o.order_date, o.status AS order_status, o.amount,
       buyer.full_name  AS buyer_name,
       seller.full_name AS seller_name,
       p.product_name, c.category_name,
       pay.method AS payment_method, pay.status AS payment_status
FROM orders o
JOIN student buyer    ON o.buyer_id    = buyer.student_id
JOIN listing l        ON o.listing_id  = l.listing_id
JOIN student seller   ON l.seller_id   = seller.student_id
JOIN product p        ON l.product_id  = p.product_id
JOIN category c       ON p.category_id = c.category_id
LEFT JOIN payment pay ON pay.order_id  = o.order_id;

-- Listing and sales statistics per category.
CREATE OR REPLACE VIEW vw_category_stats AS
SELECT c.category_name,
       COUNT(l.listing_id)                                    AS total_listings,
       SUM(CASE WHEN l.status = 'Available' THEN 1 ELSE 0 END) AS available,
       SUM(CASE WHEN l.status = 'Sold'      THEN 1 ELSE 0 END) AS sold,
       ROUND(AVG(l.price), 2)                                 AS avg_price
FROM category c
LEFT JOIN product p ON p.category_id = c.category_id
LEFT JOIN listing l ON l.product_id  = p.product_id
GROUP BY c.category_id, c.category_name;

-- How many listings exist for each subject (LEFT JOIN keeps subjects with 0).
CREATE OR REPLACE VIEW vw_subject_listing_count AS
SELECT sub.subject_code, sub.subject_name, b.branch_code, sem.semester_no,
       COUNT(l.listing_id) AS listings
FROM subject sub
JOIN branch b        ON sub.branch_id   = b.branch_id
JOIN semester sem    ON sub.semester_id = sem.semester_id
LEFT JOIN product_subject ps ON ps.subject_id = sub.subject_id
LEFT JOIN listing l          ON l.product_id  = ps.product_id
GROUP BY sub.subject_id, sub.subject_code, sub.subject_name, b.branch_code, sem.semester_no;

-- Try them:
-- SELECT * FROM vw_seller_ratings ORDER BY avg_rating DESC;
-- SELECT * FROM vw_order_report WHERE order_status = 'Cancelled';

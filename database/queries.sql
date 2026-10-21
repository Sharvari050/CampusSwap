-- =====================================================================
-- CampusSwap - EXAMPLE QUERIES & REPORTS (from the project overview)
-- Run any query on its own: put the cursor in it and press Ctrl+Enter.
-- =====================================================================
USE campusswap;

-- 1. All CSE books for semester 5  (JOIN + WHERE)
SELECT p.product_name, p.author_brand, l.price, l.item_condition, s.full_name AS seller
FROM listing l
JOIN product p   ON l.product_id  = p.product_id
JOIN category c  ON p.category_id = c.category_id
JOIN branch b    ON p.branch_id   = b.branch_id
JOIN semester se ON p.semester_id = se.semester_id
JOIN student s   ON l.seller_id   = s.student_id
WHERE b.branch_code = 'CSE' AND se.semester_no = 5
  AND c.category_name = 'Textbook' AND l.status = 'Available';

-- 2. Available products below a given price
SELECT product_name, category_name, price, seller_name
FROM vw_available_listings
WHERE price < 300
ORDER BY price;

-- 3. Cheapest available textbook for a subject  (NESTED QUERY)
SELECT p.product_name, l.price, s.full_name AS seller
FROM listing l
JOIN product p ON l.product_id = p.product_id
JOIN student s ON l.seller_id  = s.student_id
WHERE l.status = 'Available'
  AND p.product_id IN (SELECT ps.product_id FROM product_subject ps
                       JOIN subject sub ON ps.subject_id = sub.subject_id
                       WHERE sub.subject_name = 'Microprocessors')
  AND l.price = (SELECT MIN(l2.price) FROM listing l2
                 JOIN product_subject ps2 ON l2.product_id = ps2.product_id
                 JOIN subject sub2 ON ps2.subject_id = sub2.subject_id
                 WHERE l2.status = 'Available' AND sub2.subject_name = 'Microprocessors');

-- 4. Sellers whose average rating is above 4  (GROUP BY + HAVING)
SELECT s.full_name AS seller, ROUND(AVG(r.rating), 2) AS avg_rating, COUNT(*) AS reviews
FROM review r
JOIN orders  o ON r.order_id   = o.order_id
JOIN listing l ON o.listing_id = l.listing_id
JOIN student s ON l.seller_id  = s.student_id
GROUP BY s.student_id, s.full_name
HAVING AVG(r.rating) > 4
ORDER BY avg_rating DESC;

-- 5a. Most frequently LISTED category
SELECT c.category_name, COUNT(*) AS times_listed
FROM listing l
JOIN product p  ON l.product_id  = p.product_id
JOIN category c ON p.category_id = c.category_id
GROUP BY c.category_name
ORDER BY times_listed DESC
LIMIT 1;

-- 5b. Most frequently SOLD category (completed orders only)
SELECT c.category_name, COUNT(*) AS times_sold
FROM orders o
JOIN listing l  ON o.listing_id  = l.listing_id
JOIN product p  ON l.product_id  = p.product_id
JOIN category c ON p.category_id = c.category_id
WHERE o.status = 'Completed'
GROUP BY c.category_name
ORDER BY times_sold DESC
LIMIT 1;

-- 6. Count listings for each subject  (LEFT JOIN keeps subjects with 0)
SELECT * FROM vw_subject_listing_count ORDER BY listings DESC, subject_code;

-- 7. Students who have purchased multiple products
SELECT s.full_name, COUNT(o.order_id) AS purchases, SUM(o.amount) AS total_spent
FROM student s
JOIN orders o ON o.buyer_id = s.student_id
WHERE o.status = 'Completed'
GROUP BY s.student_id, s.full_name
HAVING COUNT(o.order_id) > 1;

-- 8. Currently available calculators or lab equipment
SELECT product_name, category_name, price, item_condition, seller_name
FROM vw_available_listings
WHERE category_name IN ('Calculator', 'Lab Equipment');

-- 9. Report on completed and cancelled orders
SELECT order_status, COUNT(*) AS orders, SUM(amount) AS total_value
FROM vw_order_report
GROUP BY order_status;

-- ---------------------------------------------------------------------
-- EXTRA queries worth showing
-- ---------------------------------------------------------------------

-- 10. Students who have never bought anything  (NOT IN subquery)
SELECT full_name, email FROM student
WHERE is_admin = FALSE
  AND student_id NOT IN (SELECT buyer_id FROM orders);

-- 11. Listings priced above the average price  (scalar subquery)
SELECT product_name, price FROM vw_available_listings
WHERE price > (SELECT AVG(price) FROM listing WHERE status = 'Available')
ORDER BY price DESC;

-- 12. Products that cover more than one subject  (bridge table)
SELECT p.product_name, GROUP_CONCAT(sub.subject_name SEPARATOR ', ') AS subjects
FROM product_subject ps
JOIN product p   ON ps.product_id = p.product_id
JOIN subject sub ON ps.subject_id = sub.subject_id
GROUP BY p.product_id, p.product_name
HAVING COUNT(*) > 1;

-- ---------------------------------------------------------------------
-- INDEX demo: EXPLAIN shows HOW MySQL runs a query.
-- Look at the "key" column: idx_listing_status_price is being used.
-- ---------------------------------------------------------------------
EXPLAIN SELECT * FROM listing WHERE status = 'Available' AND price < 300;

-- ---------------------------------------------------------------------
-- TRANSACTION demo: run these lines ONE AT A TIME (Ctrl+Enter each).
-- ---------------------------------------------------------------------
START TRANSACTION;
UPDATE listing SET price = 1 WHERE listing_id = 2;
SELECT listing_id, price FROM listing WHERE listing_id = 2;  -- shows 1
ROLLBACK;
SELECT listing_id, price FROM listing WHERE listing_id = 2;  -- back to 300: undone

-- STORED PROCEDURE demos
CALL sp_search_listings('CSE', 5, NULL);
CALL sp_recommendations(8);

-- TRIGGER demo
UPDATE listing SET status = 'Removed'   WHERE listing_id = 16;
UPDATE listing SET status = 'Available' WHERE listing_id = 16;
SELECT * FROM listing_audit ORDER BY audit_id DESC;  -- 2 rows written automatically

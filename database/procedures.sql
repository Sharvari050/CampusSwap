-- =====================================================================
-- CampusSwap - STORED PROCEDURES (run after views.sql)
-- A stored procedure is a named block of SQL saved inside the database
-- and run with CALL. Good for operations repeated often.
--
-- DELIMITER: a procedure body contains ";" so we temporarily change the
-- statement terminator to $$ so Workbench sends the whole body at once.
-- =====================================================================
USE campusswap;

DROP PROCEDURE IF EXISTS sp_place_order;
DROP PROCEDURE IF EXISTS sp_search_listings;
DROP PROCEDURE IF EXISTS sp_recommendations;

DELIMITER $$

-- ---------------------------------------------------------------------
-- 1. Buy a listing inside a TRANSACTION (same logic as POST /api/orders).
--    Any error -> the EXIT HANDLER runs ROLLBACK and re-raises the error.
--    Usage: CALL sp_place_order(8, 2, 'UPI', @order_id); SELECT @order_id;
-- ---------------------------------------------------------------------
CREATE PROCEDURE sp_place_order(
    IN  p_buyer_id   INT,
    IN  p_listing_id INT,
    IN  p_method     VARCHAR(10),
    OUT p_order_id   INT
)
BEGIN
    DECLARE v_seller_id INT;
    DECLARE v_price     DECIMAL(8,2);
    DECLARE v_status    VARCHAR(20);

    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        ROLLBACK;
        RESIGNAL;   -- pass the original error back to the caller
    END;

    START TRANSACTION;

    -- FOR UPDATE locks the row so two buyers can't buy it at once.
    SELECT seller_id, price, status INTO v_seller_id, v_price, v_status
    FROM listing WHERE listing_id = p_listing_id FOR UPDATE;

    IF v_seller_id IS NULL THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Listing not found';
    END IF;
    IF v_status <> 'Available' THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Listing is not available';
    END IF;
    IF v_seller_id = p_buyer_id THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'You cannot buy your own listing';
    END IF;

    INSERT INTO orders (buyer_id, listing_id, amount, status)
    VALUES (p_buyer_id, p_listing_id, v_price, 'Completed');
    SET p_order_id = LAST_INSERT_ID();

    INSERT INTO payment (order_id, method, status, paid_at)
    VALUES (p_order_id, p_method, 'Success', NOW());

    UPDATE listing SET status = 'Sold' WHERE listing_id = p_listing_id;

    COMMIT;
END $$

-- ---------------------------------------------------------------------
-- 2. Academic search. Pass NULL to ignore a filter.
--    Usage: CALL sp_search_listings('CSE', 5, NULL);
--           CALL sp_search_listings(NULL, NULL, 300);
-- ---------------------------------------------------------------------
CREATE PROCEDURE sp_search_listings(
    IN p_branch_code VARCHAR(10),
    IN p_semester_no TINYINT,
    IN p_max_price   DECIMAL(8,2)
)
BEGIN
    SELECT *
    FROM vw_available_listings
    WHERE (p_branch_code IS NULL OR branch_code = p_branch_code)
      AND (p_semester_no IS NULL OR semester_no = p_semester_no)
      AND (p_max_price   IS NULL OR price      <= p_max_price)
    ORDER BY price;
END $$

-- ---------------------------------------------------------------------
-- 3. Rule-based recommendations for a student. Each available listing
--    gets a score:
--      +3  matches the student's branch AND current/next semester
--      +1  matches the student's branch
--      +2  same category as something they wishlisted or bought
--    Own listings and already-wishlisted items are excluded.
--    Usage: CALL sp_recommendations(8);
-- ---------------------------------------------------------------------
CREATE PROCEDURE sp_recommendations(IN p_student_id INT)
BEGIN
    DECLARE v_branch_id   INT;
    DECLARE v_semester_no TINYINT;

    SELECT s.branch_id, sem.semester_no INTO v_branch_id, v_semester_no
    FROM student s JOIN semester sem ON s.semester_id = sem.semester_id
    WHERE s.student_id = p_student_id;

    SELECT * FROM (
        SELECT l.listing_id, p.product_name, p.author_brand, p.edition, l.price,
               l.item_condition, l.listing_type, c.category_name,
               b.branch_code, sem.semester_no, s.full_name AS seller_name,
                 (CASE WHEN p.branch_id = v_branch_id
                        AND sem.semester_no IN (v_semester_no, v_semester_no + 1) THEN 3 ELSE 0 END)
               + (CASE WHEN p.branch_id = v_branch_id THEN 1 ELSE 0 END)
               + (CASE WHEN p.category_id IN (
                        -- categories from the student's wishlist ...
                        SELECT p2.category_id FROM wishlist w
                        JOIN listing l2 ON w.listing_id = l2.listing_id
                        JOIN product p2 ON l2.product_id = p2.product_id
                        WHERE w.student_id = p_student_id
                        UNION
                        -- ... and from their completed purchases
                        SELECT p3.category_id FROM orders o
                        JOIN listing l3 ON o.listing_id = l3.listing_id
                        JOIN product p3 ON l3.product_id = p3.product_id
                        WHERE o.buyer_id = p_student_id AND o.status = 'Completed'
                   ) THEN 2 ELSE 0 END) AS score
        FROM listing l
        JOIN product p         ON l.product_id  = p.product_id
        JOIN category c        ON p.category_id = c.category_id
        LEFT JOIN branch b     ON p.branch_id   = b.branch_id
        LEFT JOIN semester sem ON p.semester_id = sem.semester_id
        JOIN student s         ON l.seller_id   = s.student_id
        WHERE l.status = 'Available'
          AND l.seller_id <> p_student_id
          AND l.listing_id NOT IN (SELECT listing_id FROM wishlist WHERE student_id = p_student_id)
    ) AS ranked
    WHERE score > 0
    ORDER BY score DESC, price ASC
    LIMIT 6;
END $$

DELIMITER ;

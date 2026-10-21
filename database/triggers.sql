-- =====================================================================
-- CampusSwap - TRIGGERS (run after procedures.sql)
-- A trigger is SQL that runs AUTOMATICALLY when a row is inserted,
-- updated or deleted. Nobody calls it - the database fires it.
-- =====================================================================
USE campusswap;

DROP TRIGGER IF EXISTS trg_listing_status_audit;
DROP TRIGGER IF EXISTS trg_prevent_self_purchase;
DROP TRIGGER IF EXISTS trg_review_completed_only;

DELIMITER $$

-- 1. AUDIT LOG: every time a listing's status changes, record it.
--    OLD = the row before the update, NEW = the row after.
CREATE TRIGGER trg_listing_status_audit
AFTER UPDATE ON listing
FOR EACH ROW
BEGIN
    IF OLD.status <> NEW.status THEN
        INSERT INTO listing_audit (listing_id, old_status, new_status)
        VALUES (NEW.listing_id, OLD.status, NEW.status);
    END IF;
END $$

-- 2. BUSINESS RULE in the database: a student can't buy their own item.
--    Even if a buggy app forgets the check, the database refuses.
CREATE TRIGGER trg_prevent_self_purchase
BEFORE INSERT ON orders
FOR EACH ROW
BEGIN
    DECLARE v_seller_id INT;
    SELECT seller_id INTO v_seller_id FROM listing WHERE listing_id = NEW.listing_id;
    IF v_seller_id = NEW.buyer_id THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'A student cannot buy their own listing';
    END IF;
END $$

-- 3. Reviews are only allowed for COMPLETED orders.
CREATE TRIGGER trg_review_completed_only
BEFORE INSERT ON review
FOR EACH ROW
BEGIN
    DECLARE v_status VARCHAR(20);
    SELECT status INTO v_status FROM orders WHERE order_id = NEW.order_id;
    IF v_status IS NULL OR v_status <> 'Completed' THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Only completed orders can be reviewed';
    END IF;
END $$

DELIMITER ;

-- Try it:
--   UPDATE listing SET status = 'Removed' WHERE listing_id = 16;
--   SELECT * FROM listing_audit;          -- a new row appeared by itself
--   UPDATE listing SET status = 'Available' WHERE listing_id = 16;

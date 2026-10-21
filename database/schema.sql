-- =====================================================================
-- CampusSwap - Database Schema
-- Run this file FIRST in MySQL Workbench (it recreates the database).
-- Normalized up to 3NF: every non-key column depends on the key,
-- the whole key, and nothing but the key.
-- =====================================================================

DROP DATABASE IF EXISTS campusswap;
CREATE DATABASE campusswap;
USE campusswap;

-- ---------------------------------------------------------------------
-- LOOKUP / MASTER TABLES
-- Small tables that other tables point to. Storing "CSE" once here
-- (instead of typing it into every row) avoids update anomalies.
-- ---------------------------------------------------------------------

CREATE TABLE branch (
    branch_id    INT AUTO_INCREMENT PRIMARY KEY,
    branch_code  VARCHAR(10)  NOT NULL UNIQUE,      -- e.g. CSE
    branch_name  VARCHAR(100) NOT NULL              -- e.g. Computer Science and Engineering
);

CREATE TABLE semester (
    semester_id  INT AUTO_INCREMENT PRIMARY KEY,
    semester_no  TINYINT NOT NULL UNIQUE,
    CONSTRAINT chk_semester_no CHECK (semester_no BETWEEN 1 AND 8)
);

CREATE TABLE category (
    category_id   INT AUTO_INCREMENT PRIMARY KEY,
    category_name VARCHAR(50) NOT NULL UNIQUE        -- Textbook, Calculator, ...
);

-- A subject belongs to one branch and one semester (one-to-many).
CREATE TABLE subject (
    subject_id    INT AUTO_INCREMENT PRIMARY KEY,
    subject_code  VARCHAR(20)  NOT NULL UNIQUE,
    subject_name  VARCHAR(100) NOT NULL,
    branch_id     INT NOT NULL,
    semester_id   INT NOT NULL,
    FOREIGN KEY (branch_id)   REFERENCES branch(branch_id),
    FOREIGN KEY (semester_id) REFERENCES semester(semester_id)
);

-- ---------------------------------------------------------------------
-- STUDENT  (buyers and sellers are the same kind of user)
-- ---------------------------------------------------------------------
CREATE TABLE student (
    student_id     INT AUTO_INCREMENT PRIMARY KEY,
    full_name      VARCHAR(100) NOT NULL,
    email          VARCHAR(100) NOT NULL UNIQUE,     -- no two accounts with same email
    password_hash  VARCHAR(255) NOT NULL,            -- never store plain passwords
    phone          VARCHAR(15),
    branch_id      INT NOT NULL,
    semester_id    INT NOT NULL,
    is_admin       BOOLEAN NOT NULL DEFAULT FALSE,
    created_at     TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (branch_id)   REFERENCES branch(branch_id),
    FOREIGN KEY (semester_id) REFERENCES semester(semester_id)
);

-- ---------------------------------------------------------------------
-- PRODUCT = the general item ("Database System Concepts, 7th ed").
-- LISTING = one student's specific copy of it, with price & condition.
-- Splitting them avoids repeating book details for every copy.
-- branch/semester are NULL-able: a calculator isn't tied to a branch.
-- ---------------------------------------------------------------------
CREATE TABLE product (
    product_id     INT AUTO_INCREMENT PRIMARY KEY,
    product_name   VARCHAR(150) NOT NULL,
    author_brand   VARCHAR(100),                     -- author for books, brand for equipment
    edition        VARCHAR(30),
    category_id    INT NOT NULL,
    branch_id      INT NULL,
    semester_id    INT NULL,
    FOREIGN KEY (category_id) REFERENCES category(category_id),
    FOREIGN KEY (branch_id)   REFERENCES branch(branch_id),
    FOREIGN KEY (semester_id) REFERENCES semester(semester_id)
);

-- BRIDGE (junction) TABLE: a product can cover many subjects and a
-- subject can have many products -> many-to-many.
-- Composite primary key stops the same pair being stored twice.
CREATE TABLE product_subject (
    product_id  INT NOT NULL,
    subject_id  INT NOT NULL,
    PRIMARY KEY (product_id, subject_id),
    FOREIGN KEY (product_id) REFERENCES product(product_id) ON DELETE CASCADE,
    FOREIGN KEY (subject_id) REFERENCES subject(subject_id) ON DELETE CASCADE
);

CREATE TABLE listing (
    listing_id      INT AUTO_INCREMENT PRIMARY KEY,
    seller_id       INT NOT NULL,
    product_id      INT NOT NULL,
    price           DECIMAL(8,2) NOT NULL,
    item_condition  ENUM('New','Like New','Good','Fair','Poor') NOT NULL,
    listing_type    ENUM('Sale','Exchange','Both') NOT NULL DEFAULT 'Sale',
    status          ENUM('Available','Reserved','Sold','Removed') NOT NULL DEFAULT 'Available',
    description     VARCHAR(500),
    created_at      TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at      TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT chk_price CHECK (price >= 0),
    FOREIGN KEY (seller_id)  REFERENCES student(student_id),
    FOREIGN KEY (product_id) REFERENCES product(product_id)
);

-- ---------------------------------------------------------------------
-- ORDERS  ("ORDER" is a reserved SQL word, so the table is "orders")
-- amount is stored on purpose: it records the price AT PURCHASE TIME,
-- even if the seller later edits the listing price.
-- ---------------------------------------------------------------------
CREATE TABLE orders (
    order_id    INT AUTO_INCREMENT PRIMARY KEY,
    buyer_id    INT NOT NULL,
    listing_id  INT NOT NULL,
    amount      DECIMAL(8,2) NOT NULL,
    status      ENUM('Pending','Completed','Cancelled') NOT NULL DEFAULT 'Pending',
    order_date  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_amount CHECK (amount >= 0),
    FOREIGN KEY (buyer_id)   REFERENCES student(student_id),
    FOREIGN KEY (listing_id) REFERENCES listing(listing_id)
);

-- One order has at most one payment -> UNIQUE makes it one-to-one.
CREATE TABLE payment (
    payment_id  INT AUTO_INCREMENT PRIMARY KEY,
    order_id    INT NOT NULL UNIQUE,
    method      ENUM('UPI','Card','Cash') NOT NULL,
    status      ENUM('Pending','Success','Failed','Refunded') NOT NULL DEFAULT 'Pending',
    paid_at     TIMESTAMP NULL,
    FOREIGN KEY (order_id) REFERENCES orders(order_id)
);

-- A review is tied to an ORDER, so only real buyers can review.
-- Reviewer, listing and seller are NOT stored again here: they can be
-- found through the order (storing them would break 3NF).
CREATE TABLE review (
    review_id   INT AUTO_INCREMENT PRIMARY KEY,
    order_id    INT NOT NULL UNIQUE,                 -- one review per order
    rating      TINYINT NOT NULL,
    comment     VARCHAR(500),
    created_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_rating CHECK (rating BETWEEN 1 AND 5),
    FOREIGN KEY (order_id) REFERENCES orders(order_id)
);

-- BRIDGE TABLE: student <-> listing (many-to-many).
CREATE TABLE wishlist (
    student_id  INT NOT NULL,
    listing_id  INT NOT NULL,
    added_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (student_id, listing_id),
    FOREIGN KEY (student_id) REFERENCES student(student_id) ON DELETE CASCADE,
    FOREIGN KEY (listing_id) REFERENCES listing(listing_id) ON DELETE CASCADE
);

-- The requester offers one of THEIR listings for someone else's listing.
-- The requester is the seller of offered_listing_id, so no separate
-- requester column is needed (3NF).
CREATE TABLE exchange_request (
    request_id            INT AUTO_INCREMENT PRIMARY KEY,
    offered_listing_id    INT NOT NULL,
    requested_listing_id  INT NOT NULL,
    message               VARCHAR(300),
    status                ENUM('Pending','Accepted','Rejected','Cancelled') NOT NULL DEFAULT 'Pending',
    created_at            TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_diff_listings CHECK (offered_listing_id <> requested_listing_id),
    FOREIGN KEY (offered_listing_id)   REFERENCES listing(listing_id),
    FOREIGN KEY (requested_listing_id) REFERENCES listing(listing_id)
);

-- Filled automatically by a TRIGGER (see triggers.sql) whenever a
-- listing's status changes. Used for audit logging.
CREATE TABLE listing_audit (
    audit_id    INT AUTO_INCREMENT PRIMARY KEY,
    listing_id  INT NOT NULL,
    old_status  VARCHAR(20),
    new_status  VARCHAR(20),
    changed_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- ---------------------------------------------------------------------
-- INDEXES: speed up the searches students run most often.
-- (Primary keys, UNIQUE columns and foreign keys are indexed already.)
-- ---------------------------------------------------------------------
CREATE INDEX idx_listing_status_price ON listing(status, price);
CREATE INDEX idx_product_name         ON product(product_name);
CREATE INDEX idx_orders_status        ON orders(status);

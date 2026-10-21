-- =====================================================================
-- CampusSwap - Sample Data
-- Run AFTER schema.sql. All demo accounts use the password: demo123
-- (only its scrypt hash is stored, never the password itself)
-- =====================================================================
USE campusswap;

INSERT INTO branch (branch_code, branch_name) VALUES
('CSE',   'Computer Science and Engineering'),        -- 1
('ECE',   'Electronics and Communication Engineering'), -- 2
('ME',    'Mechanical Engineering'),                  -- 3
('CIVIL', 'Civil Engineering'),                       -- 4
('EEE',   'Electrical and Electronics Engineering');  -- 5

INSERT INTO semester (semester_no) VALUES (1),(2),(3),(4),(5),(6),(7),(8);

INSERT INTO category (category_name) VALUES
('Textbook'),             -- 1
('Calculator'),           -- 2
('Drawing Instruments'),  -- 3
('Lab Equipment'),        -- 4
('Stationery'),           -- 5
('Notes');                -- 6

INSERT INTO subject (subject_code, subject_name, branch_id, semester_id) VALUES
('CS301', 'Data Structures',              1, 3),  -- 1
('CS302', 'Digital Logic Design',         1, 3),  -- 2
('CS501', 'Database Management Systems',  1, 5),  -- 3
('CS502', 'Operating Systems',            1, 5),  -- 4
('EC501', 'Signals and Systems',          2, 5),  -- 5
('EC502', 'Microprocessors',              2, 5),  -- 6
('ME101', 'Engineering Graphics',         3, 1),  -- 7
('MA101', 'Engineering Mathematics I',    3, 1),  -- 8
('CV301', 'Surveying',                    4, 3),  -- 9
('CV302', 'Strength of Materials',        4, 3),  -- 10
('EE101', 'Basic Electrical Engineering', 5, 1);  -- 11

SET @pw = 'e24ba548dd648deacc6baed3034c145d:a0ede8e171005f834921abe54a1252daaca0db3d271b489d5e3afd8a0241432e6b96610e0985180d7b061b68585f02ea05b8964eca12d3c86ed3c06e273359f5';

INSERT INTO student (full_name, email, password_hash, phone, branch_id, semester_id, is_admin) VALUES
('Admin User',     'admin@campusswap.edu', @pw, '9000000000', 1, 8, TRUE),  -- 1
('Aarav Sharma',   'aarav@college.edu',    @pw, '9000000001', 1, 7, FALSE), -- 2
('Priya Nair',     'priya@college.edu',    @pw, '9000000002', 2, 7, FALSE), -- 3
('Rohan Patil',    'rohan@college.edu',    @pw, '9000000003', 3, 3, FALSE), -- 4
('Sneha Kulkarni', 'sneha@college.edu',    @pw, '9000000004', 1, 5, FALSE), -- 5
('Karan Mehta',    'karan@college.edu',    @pw, '9000000005', 4, 5, FALSE), -- 6
('Meera Iyer',     'meera@college.edu',    @pw, '9000000006', 5, 3, FALSE), -- 7
('Dev Joshi',      'dev@college.edu',      @pw, '9000000007', 1, 3, FALSE); -- 8

INSERT INTO product (product_name, author_brand, edition, category_id, branch_id, semester_id) VALUES
('Database System Concepts',        'Silberschatz, Korth, Sudarshan', '7th',  1, 1, 5),       -- 1
('Operating System Concepts',       'Silberschatz, Galvin, Gagne',    '10th', 1, 1, 5),       -- 2
('Data Structures Using C',         'Reema Thareja',                  '2nd',  1, 1, 3),       -- 3
('Digital Design',                  'M. Morris Mano',                 '5th',  1, 1, 3),       -- 4
('Signals and Systems',             'Alan V. Oppenheim',              '2nd',  1, 2, 5),       -- 5
('Microprocessor Architecture, Programming and Applications', 'Ramesh Gaonkar', '6th', 1, 2, 5), -- 6
('Higher Engineering Mathematics',  'B.S. Grewal',                    '44th', 1, 3, 1),       -- 7
('Engineering Drawing',             'N.D. Bhatt',                     '53rd', 1, 3, 1),       -- 8
('fx-991ES Plus Scientific Calculator', 'Casio',                      NULL,   2, NULL, NULL), -- 9
('fx-82MS Scientific Calculator',   'Casio',                          NULL,   2, NULL, NULL), -- 10
('Mini Drafter',                    'Omega',                          NULL,   3, 3, 1),       -- 11
('Lab Coat (Medium)',               NULL,                             NULL,   4, NULL, NULL), -- 12
('Breadboard and Jumper Wire Kit',  NULL,                             NULL,   4, 2, 5),       -- 13
('Surveying Vol. 1',                'B.C. Punmia',                    '17th', 1, 4, 3),       -- 14
('DBMS Handwritten Notes (Units 1-5)', NULL,                          NULL,   6, 1, 5),       -- 15
('Graph Book Pack (5 books)',       'Classmate',                      NULL,   5, NULL, NULL), -- 16
('Basic Electrical Engineering',    'V.K. Mehta',                     NULL,   1, 5, 1),       -- 17
('Strength of Materials',           'R.K. Bansal',                    '6th',  1, 4, 3);       -- 18

-- Many-to-many examples: product 4 (Digital Design) covers two subjects.
INSERT INTO product_subject (product_id, subject_id) VALUES
(1, 3), (2, 4), (3, 1), (4, 2), (4, 6), (5, 5), (6, 6), (7, 8), (8, 7),
(11, 7), (13, 6), (14, 9), (15, 3), (17, 11), (18, 10);

INSERT INTO listing (seller_id, product_id, price, item_condition, listing_type, status, description) VALUES
(2, 1,  350, 'Good',     'Sale',     'Sold',      'Some highlighting in early chapters.'),       -- 1
(2, 2,  300, 'Like New', 'Both',     'Available', 'Barely used, no markings.'),                  -- 2
(2, 15, 120, 'Good',     'Sale',     'Available', 'Neat notes, all 5 units, exam-focused.'),     -- 3
(5, 3,  200, 'Fair',     'Sale',     'Sold',      'Cover slightly torn, pages fine.'),           -- 4
(5, 4,  280, 'Good',     'Both',     'Available', 'Useful for DLD and Microprocessors.'),        -- 5
(3, 5,  400, 'Like New', 'Sale',     'Available', 'Bought last year, like new.'),                -- 6
(3, 6,  250, 'Good',     'Exchange', 'Available', 'Want to exchange for a DLD book.'),           -- 7
(3, 13, 150, 'Good',     'Sale',     'Sold',      'Breadboard plus 40 jumper wires.'),           -- 8
(4, 7,  300, 'Fair',     'Sale',     'Available', 'Old edition cover, content same.'),          -- 9
(4, 8,  220, 'Good',     'Both',     'Available', 'Includes a few solved sheets.'),              -- 10
(4, 11, 450, 'Like New', 'Sale',     'Sold',      'Used for one semester only.'),                -- 11
(6, 14, 260, 'Good',     'Sale',     'Available', 'Clean copy.'),                                -- 12
(6, 9,  700, 'Like New', 'Sale',     'Available', 'With original box and cover.'),               -- 13
(7, 17, 180, 'Good',     'Sale',     'Available', 'Some pencil notes.'),                         -- 14
(7, 10, 250, 'Fair',     'Sale',     'Available', 'Works perfectly, minor scratches.'),          -- 15
(8, 16, 60,  'New',      'Sale',     'Available', 'Sealed pack, bought extra.'),                 -- 16
(6, 18, 240, 'Good',     'Exchange', 'Available', 'Looking to swap for Surveying Vol. 2.'),      -- 17
(2, 12, 150, 'Good',     'Sale',     'Removed',   'No longer available.'),                       -- 18
(5, 9,  650, 'Good',     'Sale',     'Sold',      'Allowed in university exams.');               -- 19

INSERT INTO orders (buyer_id, listing_id, amount, status, order_date) VALUES
(5, 1,  350, 'Completed', '2026-08-02 10:15:00'),  -- 1 Sneha bought DBMS book from Aarav
(8, 4,  200, 'Completed', '2026-08-05 14:30:00'),  -- 2 Dev bought DS book from Sneha
(8, 8,  150, 'Completed', '2026-08-20 11:00:00'),  -- 3 Dev bought breadboard from Priya
(7, 11, 450, 'Completed', '2026-09-01 16:45:00'),  -- 4 Meera bought drafter from Rohan
(8, 19, 650, 'Completed', '2026-09-10 09:20:00'),  -- 5 Dev bought calculator from Sneha
(6, 6,  400, 'Cancelled', '2026-09-15 12:00:00'),  -- 6 Karan cancelled
(7, 9,  300, 'Cancelled', '2026-10-01 18:10:00');  -- 7 Meera's payment failed

INSERT INTO payment (order_id, method, status, paid_at) VALUES
(1, 'UPI',  'Success',  '2026-08-02 10:16:00'),
(2, 'Cash', 'Success',  '2026-08-05 14:30:00'),
(3, 'UPI',  'Success',  '2026-08-20 11:01:00'),
(4, 'Card', 'Success',  '2026-09-01 16:46:00'),
(5, 'UPI',  'Success',  '2026-09-10 09:21:00'),
(6, 'UPI',  'Refunded', '2026-09-15 12:01:00'),
(7, 'Card', 'Failed',   NULL);

INSERT INTO review (order_id, rating, comment) VALUES
(1, 5, 'Book exactly as described. Quick handover!'),
(2, 4, 'Good condition for the price.'),
(3, 5, 'Kit was complete, very helpful seller.'),
(4, 4, 'Drafter works well.'),
(5, 3, 'Calculator fine but had a few scratches.');

INSERT INTO wishlist (student_id, listing_id) VALUES
(8, 5), (8, 3), (5, 2), (4, 13), (7, 6), (3, 12);

INSERT INTO exchange_request (offered_listing_id, requested_listing_id, message, status) VALUES
(5, 2, 'Swap my Digital Design for your OS book?', 'Pending'),
(7, 5, 'Microprocessors book for Digital Design?', 'Rejected');

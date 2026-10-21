# CampusSwap

A student-to-student marketplace for second-hand books and study equipment, built as a DBMS mini-project.
Students list, search, buy, sell, review and exchange academic resources organised by **branch, semester, subject, category and condition**.

**Stack:** HTML, CSS, JavaScript · Node.js + Express · MySQL 8

```
Browser (HTML/CSS/JS) ──fetch──▶ Express API (Node.js) ──SQL──▶ MySQL
        ◀──────── JSON ──────────          ◀──── rows ─────
```

---

## 1. Setup

**Requirements:** Node.js 18+, MySQL Server 8.0.16+ (for CHECK constraints), MySQL Workbench.

### Database
In MySQL Workbench, open and run (⚡) these files **in this order**:

| # | File | Creates |
|---|------|---------|
| 1 | `database/schema.sql` | Database, 14 tables, constraints, indexes (drops & recreates everything) |
| 2 | `database/seed.sql` | Sample data |
| 3 | `database/views.sql` | 5 report views |
| 4 | `database/procedures.sql` | 3 stored procedures |
| 5 | `database/triggers.sql` | 3 triggers |

`database/queries.sql` contains the example queries/reports — run them one at a time (Ctrl+Enter).

### Backend
```powershell
cd backend
copy .env.example .env      # then put your MySQL password in .env
npm install
npm start
```
Open **http://localhost:3000**. Health check: http://localhost:3000/api/health

### Demo accounts (password `demo123`)
| Email | Role |
|---|---|
| `admin@campusswap.edu` | Admin — can open the **Reports** page |
| `dev@college.edu` | CSE sem 3 student, has 3 purchases |
| `sneha@college.edu` | CSE sem 5, buyer and seller, has exchange requests |
| `aarav@college.edu`, `priya@college.edu`, `rohan@college.edu`, `karan@college.edu`, `meera@college.edu` | Students |

---

## 2. Project structure

```
Campus-Swap/
├── database/
│   ├── schema.sql        tables, keys, constraints, indexes
│   ├── seed.sql          sample data
│   ├── views.sql         vw_available_listings, vw_seller_ratings, vw_order_report, vw_category_stats, vw_subject_listing_count
│   ├── procedures.sql    sp_place_order, sp_search_listings, sp_recommendations
│   ├── triggers.sql      trg_listing_status_audit, trg_prevent_self_purchase, trg_review_completed_only
│   └── queries.sql       example queries & reports
├── backend/
│   ├── server.js         starts Express, middleware, mounts routes, error handler
│   ├── db.js             MySQL connection pool
│   ├── .env              secrets (not committed) — see .env.example
│   ├── utils/            auth.js (hashing, login checks), httpError.js
│   └── routes/           auth, meta, listings, orders, reviews, wishlist, exchanges, reports
└── frontend/
    ├── index.html        browse, search, filters, recommendations
    ├── listing.html      item detail: buy, wishlist, exchange, seller reviews
    ├── sell.html         create a listing
    ├── login.html        login / register
    ├── dashboard.html    my listings, purchases, sales, wishlist, exchanges
    ├── reports.html      admin reports
    ├── css/style.css
    └── js/               api.js (shared helpers) + one script per page
```

---

## 3. Database design

### Entities and relationships

```
BRANCH ─┐                       ┌─ CATEGORY
SEMESTER┼─< SUBJECT >─┐         │
        │             │         │
        └──< PRODUCT >┴─ PRODUCT_SUBJECT (M:N bridge)
                 │
STUDENT ──< LISTING >── (product)
   │           │  │
   │           │  └──< EXCHANGE_REQUEST (offered / requested listing)
   │           │
   ├──< WISHLIST >──┘          (M:N bridge: student ↔ listing)
   │
   └──< ORDERS ──── PAYMENT (1:1, UNIQUE order_id)
            └────── REVIEW  (1:1, UNIQUE order_id)

LISTING_AUDIT ← filled automatically by a trigger
```

| Table | Primary key | Foreign keys | Notable constraints |
|---|---|---|---|
| branch | branch_id | — | UNIQUE branch_code |
| semester | semester_id | — | UNIQUE, CHECK 1–8 |
| category | category_id | — | UNIQUE name |
| subject | subject_id | branch, semester | UNIQUE subject_code |
| student | student_id | branch, semester | UNIQUE email, hashed password |
| product | product_id | category, branch*, semester* | *nullable (e.g. calculators) |
| product_subject | (product_id, subject_id) | product, subject | composite PK, ON DELETE CASCADE |
| listing | listing_id | student (seller), product | CHECK price ≥ 0, ENUM condition/type/status |
| orders | order_id | student (buyer), listing | CHECK amount ≥ 0, ENUM status |
| payment | payment_id | orders | UNIQUE order_id (1:1) |
| review | review_id | orders | UNIQUE order_id, CHECK rating 1–5 |
| wishlist | (student_id, listing_id) | student, listing | composite PK |
| exchange_request | request_id | listing ×2 | CHECK offered ≠ requested |
| listing_audit | audit_id | — | written by trigger |

### Normalization (3NF)
- **1NF:** every column holds a single value; a book with several subjects uses the `product_subject` bridge table instead of a comma-separated list.
- **2NF:** bridge tables with composite keys (`product_subject`, `wishlist`) have no columns that depend on only part of the key.
- **3NF:** no transitive dependencies:
  - `PRODUCT` vs `LISTING`: book details are stored once per product, not repeated for every copy.
  - `review` stores only `order_id`; reviewer, item and seller are reached through the order.
  - `exchange_request` has no requester column; the requester is the seller of the offered listing.
  - `orders.amount` is **not** redundant: it records the price at purchase time, which can differ from the listing's current price.

---

## 4. Where each DBMS concept is used

| Concept | Where |
|---|---|
| Primary / foreign keys, referential integrity | `schema.sql` — every table |
| CHECK, UNIQUE, NOT NULL, ENUM, DEFAULT | `schema.sql` |
| One-to-many | student → listing, product → listing, student → orders |
| One-to-one | orders → payment, orders → review (UNIQUE FK) |
| Many-to-many + bridge tables | `product_subject`, `wishlist` |
| Joins (inner, left, self-join) | `routes/listings.js`, `routes/exchanges.js` (listing/product/student joined twice) |
| Nested queries | subject filter (`EXISTS`), `queries.sql` #3, #10, #11, `sp_recommendations` |
| Aggregates, GROUP BY, HAVING, ORDER BY | seller ratings, category stats, `queries.sql` |
| Views | `views.sql` → used by the Reports page |
| Stored procedures | `procedures.sql`; `sp_recommendations` is called by `GET /api/listings/recommended` |
| Triggers | `triggers.sql`; audit log shown on the Reports page |
| Indexes | `idx_listing_status_price`, `idx_product_name`, `idx_orders_status`; see `EXPLAIN` in `queries.sql` |
| Transactions, COMMIT / ROLLBACK, row locking | `routes/orders.js` (buy, cancel), `routes/listings.js` (create), `routes/exchanges.js` (accept), `sp_place_order` |

---

## 5. API reference

| Method | URL | Login | Purpose |
|---|---|---|---|
| GET | `/api/health` | – | Server + DB check |
| POST | `/api/auth/register` · `/login` · `/logout` | – | Accounts |
| GET | `/api/auth/me` | – | Current user |
| GET | `/api/meta` · `/api/meta/products` | – | Dropdown data |
| GET | `/api/listings?q&branch&semester&subject&category&condition&maxPrice&sort` | – | Search |
| GET | `/api/listings/:id` | – | Detail + subjects + seller rating |
| GET | `/api/listings/mine` · `/recommended` | ✔ | My listings / recommendations |
| POST · PUT · DELETE | `/api/listings[/:id]` | ✔ | Create / edit / soft-delete |
| POST | `/api/orders` `{listing_id, method, simulate_failure?}` | ✔ | Buy (transaction) |
| GET | `/api/orders/mine` · `/sales` | ✔ | Purchases / sales |
| POST | `/api/orders/:id/cancel` | ✔ | Cancel + refund (transaction) |
| POST | `/api/reviews` · GET `/api/reviews/seller/:id` | ✔ / – | Reviews |
| GET · POST · DELETE | `/api/wishlist[/:listingId]` | ✔ | Wishlist |
| GET · POST · PUT | `/api/exchanges[/:id]` | ✔ | Exchange requests |
| GET | `/api/reports` | admin | All reports |

Status codes: 200 OK · 201 Created · 400 invalid input · 401 not logged in · 403 not allowed · 404 not found · 409 conflict (e.g. already sold).

---

## 6. Security notes
- Passwords are hashed with **scrypt** + a random salt (Node's built-in `crypto`); plain passwords are never stored.
- All SQL uses `?` placeholders, which prevents **SQL injection**. Sort order comes from a fixed whitelist.
- Text is HTML-escaped before display (`esc()` in `api.js`), which prevents **XSS**.
- The DB password lives in `backend/.env`, which `.gitignore` keeps out of Git.
- Sessions use an `httpOnly` cookie. Ownership is checked on every change (you can only edit your own listings, review your own orders, and so on).

---

## 7. Demo script (about 5 minutes)

1. **Search:** home page → Branch CSE, Semester 5 → 2 results (JOIN + filters).
2. **Login** as `dev@college.edu` → "Recommended for you" appears (stored procedure).
3. **ROLLBACK:** open *Signals and Systems* → tick *simulate payment failure* → Buy → error, and the item is still available.
4. **COMMIT:** untick → Buy → order appears under My Account → Purchases. Leave a review.
5. **Reports:** log in as admin → Reports → the new order, rating and the trigger's audit-log row for "Available → Sold".
6. **Workbench:** run queries from `queries.sql`, including `EXPLAIN` (index used) and the manual transaction demo.

## 8. One-minute explanation

> CampusSwap is a student-to-student marketplace for second-hand books and study equipment. Students can list, search, buy, sell and exchange academic resources organised by branch, semester, subject, category and condition. The frontend uses HTML, CSS and JavaScript; Node.js and Express provide a REST API; MySQL stores the data. The focus is the database: 14 tables normalised to 3NF, primary and foreign keys, CHECK and UNIQUE constraints, two bridge tables for many-to-many relationships, joins and nested queries, five views for reports, stored procedures for ordering and recommendations, triggers for audit logging and business rules, indexes for search, and transactions with COMMIT and ROLLBACK so that a purchase updates the order, payment and listing tables together or not at all.

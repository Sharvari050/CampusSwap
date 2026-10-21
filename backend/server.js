// server.js - the entry point. Run with: npm start
require('dotenv').config({ quiet: true }); // loads .env into process.env

const path = require('path');
const express = require('express');
const session = require('express-session');
const pool = require('./db');

const app = express();
const PORT = process.env.PORT || 3000;
const isProduction = process.env.NODE_ENV === 'production';

if (isProduction && !process.env.SESSION_SECRET) {
  throw new Error('SESSION_SECRET must be set in production');
}
// Hosts like Render put a proxy in front of the app; trust it so that
// secure (HTTPS-only) cookies work.
if (isProduction) app.set('trust proxy', 1);

// ---- Middleware: code that runs on every request before our routes ----
app.use(express.json()); // turns a JSON request body into req.body
app.use(session({
  secret: process.env.SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,       // JavaScript in the page can't read the cookie
    secure: isProduction, // online: only send the cookie over HTTPS
    sameSite: 'lax',
    maxAge: 1000 * 60 * 60 * 4, // 4 hours
  },
}));

// Log each request so you can watch traffic in the terminal.
app.use((req, res, next) => {
  console.log(`${req.method} ${req.url}`);
  next();
});

// Serve the website files (HTML/CSS/JS) from the frontend folder.
app.use(express.static(path.join(__dirname, '..', 'frontend')));

// ---- Routes ----
// Health check: proves the server is up AND can reach MySQL.
app.get('/api/health', async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT COUNT(*) AS listings FROM listing');
    res.json({ server: 'ok', database: 'ok', listings: rows[0].listings });
  } catch (err) {
    res.status(500).json({ server: 'ok', database: 'error', message: err.message });
  }
});

// Each feature lives in its own file under routes/.
app.use('/api/auth',      require('./routes/auth'));
app.use('/api/meta',      require('./routes/meta'));
app.use('/api/listings',  require('./routes/listings'));
app.use('/api/orders',    require('./routes/orders'));
app.use('/api/reviews',   require('./routes/reviews'));
app.use('/api/wishlist',  require('./routes/wishlist'));
app.use('/api/exchanges', require('./routes/exchanges'));
app.use('/api/reports',   require('./routes/reports'));

// Unknown /api URL -> 404 in JSON.
app.use('/api', (req, res) => res.status(404).json({ error: 'API route not found' }));

// Error handler. Express 5 sends errors thrown in async routes here.
// HttpError (e.g. 404 'Listing not found') -> its own status + message.
// Anything else is a bug -> 500, without leaking details to the browser.
app.use((err, req, res, next) => {
  if (err.status) return res.status(err.status).json({ error: err.message });
  console.error(err);
  res.status(500).json({ error: 'Something went wrong on the server' });
});

app.listen(PORT, () => {
  console.log(`CampusSwap server running at http://localhost:${PORT}`);
});

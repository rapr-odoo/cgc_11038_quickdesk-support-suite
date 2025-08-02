// Complete QuickDesk App in a single file (monolithic)
// This includes backend (Express), database (SQLite), and frontend (HTML + JS embedded)
console.log("Server file is running...");

const express = require("express");
const sqlite3 = require("sqlite3").verbose();
const jwt = require("jsonwebtoken");
const bcrypt = require("bcryptjs");
const multer = require("multer");
const path = require("path");
const fs = require("fs");

const app = express();
const PORT = 3000;
const SECRET = "quickdesk_secret_2025";
const DB_PATH = "quickdesk.sqlite";
const UPLOADS = "uploads";

// Ensure uploads folder exists
if (!fs.existsSync(UPLOADS)) fs.mkdirSync(UPLOADS);

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use("/uploads", express.static(path.join(__dirname, UPLOADS)));

// Multer Setup
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOADS),
  filename: (req, file, cb) => cb(null, Date.now() + path.extname(file.originalname))
});
const upload = multer({ storage });

// Database Init
const db = new sqlite3.Database(DB_PATH);
db.serialize(() => {
  db.run(`CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY,
    name TEXT,
    email TEXT UNIQUE,
    password TEXT,
    role TEXT DEFAULT 'end_user'
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS tickets (
    id INTEGER PRIMARY KEY,
    subject TEXT,
    description TEXT,
    category TEXT,
    status TEXT DEFAULT 'Open',
    attachment TEXT,
    user_id INTEGER,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(user_id) REFERENCES users(id)
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS replies (
    id INTEGER PRIMARY KEY,
    ticket_id INTEGER,
    user_id INTEGER,
    message TEXT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(ticket_id) REFERENCES tickets(id),
    FOREIGN KEY(user_id) REFERENCES users(id)
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS categories (
    id INTEGER PRIMARY KEY,
    name TEXT UNIQUE
  )`);
});

// Auth Middleware
function auth(req, res, next) {
  const header = req.headers.authorization;
  if (!header) return res.status(401).json({ error: "No token" });
  try {
    req.user = jwt.verify(header.split(" ")[1], SECRET);
    next();
  } catch {
    res.status(401).json({ error: "Invalid token" });
  }
}

// === ROUTES ===
// Register
app.post("/api/register", (req, res) => {
  const { name, email, password, role } = req.body;
  if (!email || !password || !name) return res.status(400).json({ error: "Missing fields" });
  db.get("SELECT id FROM users WHERE email=?", email, (err, user) => {
    if (user) return res.status(409).json({ error: "Email exists" });
    const hash = bcrypt.hashSync(password, 10);
    db.run("INSERT INTO users (name, email, password, role) VALUES (?, ?, ?, ?)",
      [name, email, hash, role || 'end_user'],
      function (err2) {
        if (err2) return res.status(500).json({ error: "Register failed" });
        res.json({ id: this.lastID });
      });
  });
});

// Login
app.post("/api/login", (req, res) => {
  const { email, password } = req.body;
  db.get("SELECT * FROM users WHERE email=?", email, (err, user) => {
    if (!user) return res.status(404).json({ error: "User not found" });
    if (!bcrypt.compareSync(password, user.password))
      return res.status(401).json({ error: "Wrong password" });
    const token = jwt.sign({ id: user.id, email: user.email, role: user.role }, SECRET, { expiresIn: '8h' });
    res.json({ token });
  });
});

// Get All Categories
app.get("/api/categories", auth, (req, res) => {
  db.all("SELECT * FROM categories", [], (err, rows) => {
    if (err) return res.status(500).json({ error: "DB error" });
    res.json(rows);
  });
});

// Add Category
app.post("/api/categories", auth, (req, res) => {
  const { name } = req.body;
  if (req.user.role !== 'admin') return res.status(403).json({ error: "Only admin can add" });
  db.run("INSERT INTO categories (name) VALUES (?)", [name], function (err) {
    if (err) return res.status(500).json({ error: "Add failed" });
    res.json({ id: this.lastID });
  });
});

// Delete Category
app.delete("/api/categories/:id", auth, (req, res) => {
  if (req.user.role !== 'admin') return res.status(403).json({ error: "Only admin can delete" });
  db.run("DELETE FROM categories WHERE id=?", [req.params.id], function (err) {
    if (err) return res.status(500).json({ error: "Delete failed" });
    res.json({ success: true });
  });
});

// Create Ticket
app.post("/api/tickets", auth, upload.single("attachment"), (req, res) => {
  const { subject, description, category } = req.body;
  const attachment = req.file ? req.file.filename : null;
  db.run(`INSERT INTO tickets (subject, description, category, attachment, user_id)
    VALUES (?, ?, ?, ?, ?)`, [subject, description, category, attachment, req.user.id],
    function (err) {
      if (err) return res.status(500).json({ error: "Ticket creation failed" });
      res.json({ id: this.lastID });
    });
});

// Get Tickets
app.get("/api/tickets", auth, (req, res) => {
  const q = req.user.role === 'admin' ? "" : "WHERE user_id = ?";
  const params = req.user.role === 'admin' ? [] : [req.user.id];
  db.all(`SELECT * FROM tickets ${q}`, params, (err, rows) => {
    if (err) return res.status(500).json({ error: "Fetch failed" });
    res.json(rows);
  });
});

// Change Ticket Status
app.patch("/api/tickets/:id/status", auth, (req, res) => {
  const { status } = req.body;
  if (req.user.role !== 'admin') return res.status(403).json({ error: "Only admin" });
  db.run("UPDATE tickets SET status=? WHERE id=?", [status, req.params.id], function (err) {
    if (err) return res.status(500).json({ error: "Update failed" });
    res.json({ success: true });
  });
});

// Get Users (admin)
app.get("/api/users", auth, (req, res) => {
  if (req.user.role !== 'admin') return res.status(403).json({ error: "Only admin" });
  db.all("SELECT id, name, email, role FROM users", [], (err, users) => {
    if (err) return res.status(500).json({ error: "Fetch failed" });
    res.json(users);
  });
});

// Change User Role
app.patch("/api/users/:id/role", auth, (req, res) => {
  const { role } = req.body;
  if (req.user.role !== 'admin') return res.status(403).json({ error: "Only admin" });
  db.run("UPDATE users SET role=? WHERE id=?", [role, req.params.id], function (err) {
    if (err) return res.status(500).json({ error: "Update failed" });
    res.json({ success: true });
  });
});
app.get("/", (req, res) => {
  res.redirect("/login.html");
});
// Server Start
app.listen(PORT, () => {
  console.log(`QuickDesk running at http://localhost:${PORT}`);
});


require("dotenv").config();

const express = require("express");
const session = require("express-session");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");
const nodemailer = require("nodemailer");
const Database = require("better-sqlite3");
const crypto = require("crypto");
const fs = require("fs");

const app = express();
const PORT = process.env.PORT || 3000;

fs.mkdirSync("data", { recursive: true });

const db = new Database("data/cabanelas.db");

db.pragma("journal_mode = WAL");

db.exec(`
CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT
);

CREATE TABLE IF NOT EXISTS inquiries (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT,
  package TEXT NOT NULL,
  date TEXT NOT NULL,
  guests INTEGER,
  message TEXT,
  status TEXT DEFAULT 'Pending',
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS reviews (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  rating INTEGER NOT NULL,
  comment TEXT NOT NULL,
  status TEXT DEFAULT 'Pending',
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);
`);

const defaults = {
  name: "Cabanelas Place",
  tagline: "Your place to relax, celebrate, and create memories.",
  address: "Add your resort address here",
  phone: "Add your contact number",
  email: "Add your business email",
  dayPrice: "0",
  overnightPrice: "0",
  eventPrice: "0",
  announcementEnabled: "false",
  announcementTitle: "",
  announcementMessage: "",
  announcementButton: "Learn More",
  announcementLink: "inquiries.html"
};

for (const [key, value] of Object.entries(defaults)) {
  db.prepare("INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)").run(key, value);
}

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: Number(process.env.SMTP_PORT || 587),
  secure: process.env.SMTP_SECURE === "true",
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS
  }
});

app.use(helmet({
  contentSecurityPolicy: false
}));

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use(session({
  secret: process.env.SESSION_SECRET || "change-this-secret-before-deployment",
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: 1000 * 60 * 60 * 4
  }
}));

app.use(express.static("public"));

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5
});

let loginCode = null;
let loginCodeExpiry = 0;

function getSettings() {
  return Object.fromEntries(
    db.prepare("SELECT key, value FROM settings").all().map(row => [row.key, row.value])
  );
}

function saveSettings(settings) {
  const statement = db.prepare(
    "INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value"
  );

  const save = db.transaction(data => {
    for (const [key, value] of Object.entries(data)) {
      statement.run(key, String(value));
    }
  });

  save(settings);
}

function requireAdmin(req, res, next) {
  if (!req.session.admin) {
    return res.status(401).json({ error: "Unauthorized" });
  }
  next();
}

async function sendEmail(to, subject, text) {
  if (!process.env.SMTP_USER || !process.env.SMTP_PASS) {
    throw new Error("Email settings are not configured.");
  }

  return transporter.sendMail({
    from: process.env.SMTP_USER,
    to,
    subject,
    text
  });
}

app.get("/api/settings", (req, res) => {
  res.json(getSettings());
});

app.post("/api/inquiries", async (req, res) => {
  const { name, email, phone, package: selectedPackage, date, guests, message } = req.body;

  if (!name || !email || !selectedPackage || !date) {
    return res.status(400).json({ error: "Please complete all required fields." });
  }

  const result = db.prepare(`
    INSERT INTO inquiries (name, email, phone, package, date, guests, message)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(name, email, phone || "", selectedPackage, date, Number(guests) || 1, message || "");

  try {
    await sendEmail(
      process.env.ADMIN_EMAIL,
      "New Cabanelas Place Inquiry",
      `Name: ${name}\nEmail: ${email}\nPhone: ${phone}\nPackage: ${selectedPackage}\nDate: ${date}\nGuests: ${guests}\nMessage: ${message}`
    );
  } catch (error) {
    console.error("Inquiry email failed:", error.message);
  }

  res.json({ success: true, id: result.lastInsertRowid });
});

app.get("/api/reviews", (req, res) => {
  const reviews = db.prepare(
    "SELECT id, name, rating, comment, created_at FROM reviews WHERE status = 'Approved' ORDER BY id DESC"
  ).all();

  res.json(reviews);
});

app.post("/api/reviews", (req, res) => {
  const { name, rating, comment } = req.body;

  if (!name || !comment || !Number.isInteger(Number(rating)) || rating < 1 || rating > 5) {
    return res.status(400).json({ error: "Please provide a valid review." });
  }

  db.prepare(`
    INSERT INTO reviews (name, rating, comment)
    VALUES (?, ?, ?)
  `).run(name, Number(rating), comment);

  res.json({ success: true, message: "Your review has been submitted for approval." });
});

app.post("/api/admin/request-code", loginLimiter, async (req, res) => {
  const email = String(req.body.email || "").trim().toLowerCase();
  const adminEmail = String(process.env.ADMIN_EMAIL || "").trim().toLowerCase();

  if (!adminEmail || email !== adminEmail) {
    return res.status(403).json({ error: "This email is not authorized." });
  }

  loginCode = crypto.randomInt(100000, 1000000).toString();
  loginCodeExpiry = Date.now() + 5 * 60 * 1000;

  try {
    await sendEmail(
      adminEmail,
      "Cabanelas Place Admin Login Code",
      `Your verification code is ${loginCode}. It expires in 5 minutes.`
    );

    res.json({ success: true, message: "Verification code sent." });
  } catch (error) {
    console.error(error.message);
    res.status(500).json({ error: "Could not send the verification code. Check your email settings." });
  }
});

app.post("/api/admin/verify-code", loginLimiter, (req, res) => {
  const code = String(req.body.code || "");

  if (!loginCode || Date.now() > loginCodeExpiry || code !== loginCode) {
    return res.status(400).json({ error: "Invalid or expired code." });
  }

  loginCode = null;
  loginCodeExpiry = 0;
  req.session.admin = true;

  res.json({ success: true });
});

app.post("/api/admin/logout", requireAdmin, (req, res) => {
  req.session.destroy(() => {
    res.json({ success: true });
  });
});

app.get("/api/admin/check", (req, res) => {
  res.json({ authenticated: Boolean(req.session.admin) });
});

app.get("/api/admin/inquiries", requireAdmin, (req, res) => {
  res.json(db.prepare("SELECT * FROM inquiries ORDER BY id DESC").all());
});

app.patch("/api/admin/inquiries/:id", requireAdmin, (req, res) => {
  const { status } = req.body;

  if (!["Pending", "Confirmed", "Declined"].includes(status)) {
    return res.status(400).json({ error: "Invalid status." });
  }

  const inquiry = db.prepare("SELECT * FROM inquiries WHERE id = ?").get(req.params.id);

  if (!inquiry) {
    return res.status(404).json({ error: "Inquiry not found." });
  }

  if (status === "Confirmed") {
    const existing = db.prepare(`
      SELECT id FROM inquiries
      WHERE date = ? AND status = 'Confirmed' AND id != ?
    `).get(inquiry.date, inquiry.id);

    if (existing) {
      return res.status(409).json({ error: "Another booking is already confirmed for this date." });
    }
  }

  db.prepare("UPDATE inquiries SET status = ? WHERE id = ?").run(status, inquiry.id);
  res.json({ success: true });
});

app.put("/api/admin/settings", requireAdmin, (req, res) => {
  const allowed = [
    "name",
    "tagline",
    "address",
    "phone",
    "email",
    "dayPrice",
    "overnightPrice",
    "eventPrice",
    "announcementEnabled",
    "announcementTitle",
    "announcementMessage",
    "announcementButton",
    "announcementLink"
  ];

  const updates = {};

  for (const key of allowed) {
    if (req.body[key] !== undefined) {
      updates[key] = req.body[key];
    }
  }

  saveSettings(updates);
  res.json({ success: true });
});

app.get("/api/admin/reviews", requireAdmin, (req, res) => {
  res.json(db.prepare("SELECT * FROM reviews ORDER BY id DESC").all());
});

app.patch("/api/admin/reviews/:id", requireAdmin, (req, res) => {
  const { status } = req.body;

  if (!["Approved", "Rejected", "Pending"].includes(status)) {
    return res.status(400).json({ error: "Invalid status." });
  }

  db.prepare("UPDATE reviews SET status = ? WHERE id = ?").run(status, req.params.id);
  res.json({ success: true });
});

app.listen(PORT, () => {
  console.log(`Cabanelas Place running at http://localhost:${PORT}`);
});

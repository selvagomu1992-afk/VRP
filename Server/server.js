import crypto from "node:crypto";
import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import pg from "pg";

dotenv.config();

const { Pool } = pg;
const app = express();
const PORT = Number(process.env.PORT) || 5000;

const ADMIN_USERNAME = process.env.ADMIN_USERNAME || "Kanagu";
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "VRP1234";
const TOKEN_SECRET =
  process.env.ADMIN_TOKEN_SECRET ||
  crypto.createHash("sha256").update(`${process.env.DATABASE_URL || "vrb"}:${ADMIN_USERNAME}:${ADMIN_PASSWORD}`).digest("hex");
const TOKEN_TTL_MS = 1000 * 60 * 60 * 24; // 24 hours

const ALLOWED_STATUSES = new Set(["new", "contacted", "quoted", "closed"]);
const ALLOWED_CHANNELS = new Set(["whatsapp", "email", "web"]);

// Middleware
const corsOrigins = process.env.CORS_ORIGIN
  ? process.env.CORS_ORIGIN.split(",").map((origin) => origin.trim()).filter(Boolean)
  : true;

app.use(
  cors({
    origin: corsOrigins,
    methods: ["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
  })
);
app.use(express.json({ limit: "1mb" }));

// PostgreSQL Pool (Neon / standard Postgres)
if (!process.env.DATABASE_URL) {
  console.warn("WARNING: DATABASE_URL is not set in .env. Database operations will fail.");
}

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.DATABASE_URL?.includes("localhost")
    ? false
    : { rejectUnauthorized: false },
});

function safeEqualString(a, b) {
  const bufA = Buffer.from(String(a || ""), "utf8");
  const bufB = Buffer.from(String(b || ""), "utf8");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function signAdminToken(username) {
  const payload = Buffer.from(
    JSON.stringify({ sub: username, exp: Date.now() + TOKEN_TTL_MS }),
    "utf8"
  ).toString("base64url");
  const sig = crypto.createHmac("sha256", TOKEN_SECRET).update(payload).digest("base64url");
  return `${payload}.${sig}`;
}

function verifyAdminToken(token) {
  if (typeof token !== "string" || !token.includes(".")) return null;
  const [payload, sig] = token.split(".");
  if (!payload || !sig) return null;
  const expectedSig = crypto
    .createHmac("sha256", TOKEN_SECRET)
    .update(payload)
    .digest("base64url");
  if (!safeEqualString(sig, expectedSig)) return null;
  try {
    const decoded = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    if (!decoded?.sub || typeof decoded?.exp !== "number" || Date.now() > decoded.exp) {
      return null;
    }
    return decoded;
  } catch {
    return null;
  }
}

function requireAdminAuth(req, res, next) {
  const authHeader = req.headers.authorization || "";
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  const token = match ? match[1].trim() : "";
  const decoded = verifyAdminToken(token);
  if (!decoded) {
    return res.status(401).json({ error: "Admin login required. Please sign in again." });
  }
  req.adminUser = { username: decoded.sub };
  return next();
}

async function initDatabase() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS enquiries (
      id SERIAL PRIMARY KEY,
      name VARCHAR(200) NOT NULL,
      phone VARCHAR(40) NOT NULL,
      email VARCHAR(200),
      product VARCHAR(120) NOT NULL,
      size VARCHAR(120),
      micron VARCHAR(120),
      quantity VARCHAR(120),
      city VARCHAR(120),
      notes TEXT,
      channel VARCHAR(20) NOT NULL DEFAULT 'whatsapp',
      wa_target VARCHAR(30),
      status VARCHAR(20) NOT NULL DEFAULT 'new',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);
  await pool.query(`
    CREATE INDEX IF NOT EXISTS idx_enquiries_created_at ON enquiries (created_at DESC);
  `);
  await pool.query(`
    CREATE INDEX IF NOT EXISTS idx_enquiries_status ON enquiries (status);
  `);
}

function cleanText(value, maxLen = 200) {
  if (typeof value !== "string") return "";
  return value.trim().slice(0, maxLen);
}

// Health check (public)
app.get("/api/health", async (_req, res) => {
  try {
    await pool.query("SELECT 1");
    res.json({ ok: true, database: "connected", timestamp: new Date().toISOString() });
  } catch (err) {
    console.error("Health check error:", err.message);
    res.status(500).json({ ok: false, database: "disconnected", error: err.message });
  }
});

// Admin login
app.post("/api/admin/login", (req, res) => {
  const username = cleanText(req.body?.username, 100);
  const password = typeof req.body?.password === "string" ? req.body.password : "";

  if (!username || !password) {
    return res.status(400).json({ error: "Username and password are required." });
  }

  const userOk = safeEqualString(username, ADMIN_USERNAME);
  const passOk = safeEqualString(password, ADMIN_PASSWORD);

  if (!userOk || !passOk) {
    return res.status(401).json({ error: "Invalid username or password." });
  }

  const token = signAdminToken(ADMIN_USERNAME);
  return res.json({
    message: "Login successful.",
    token,
    user: { username: ADMIN_USERNAME },
  });
});

// Verify admin session
app.get("/api/admin/me", requireAdminAuth, (req, res) => {
  return res.json({ authenticated: true, user: req.adminUser });
});

// Create enquiry (public — called from customer website form)
app.post("/api/enquiries", async (req, res) => {
  try {
    const name = cleanText(req.body?.name, 200);
    const phone = cleanText(req.body?.phone, 40);
    const email = cleanText(req.body?.email, 200) || null;
    const product = cleanText(req.body?.product, 120);
    const size = cleanText(req.body?.size, 120) || null;
    const micron = cleanText(req.body?.micron, 120) || null;
    const quantity = cleanText(req.body?.quantity, 120) || null;
    const city = cleanText(req.body?.city, 120) || null;
    const notes = cleanText(req.body?.notes, 2000) || null;
    const rawChannel = cleanText(req.body?.channel, 20).toLowerCase();
    const channel = ALLOWED_CHANNELS.has(rawChannel) ? rawChannel : "whatsapp";
    const waTarget = cleanText(req.body?.waTarget, 30) || null;

    if (!name || !phone || !product) {
      return res.status(400).json({
        error: "Name / Company, Phone / WhatsApp number, and Product are required.",
      });
    }

    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({
        error: "Please enter a valid email address.",
      });
    }

    const result = await pool.query(
      `INSERT INTO enquiries
        (name, phone, email, product, size, micron, quantity, city, notes, channel, wa_target, status)
       VALUES
        ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, 'new')
       RETURNING
        id, name, phone, email, product, size, micron, quantity, city, notes,
        channel, wa_target AS "waTarget", status, created_at AS "createdAt", updated_at AS "updatedAt";`,
      [name, phone, email, product, size, micron, quantity, city, notes, channel, waTarget]
    );

    return res.status(201).json({
      message: "Enquiry saved successfully.",
      enquiry: result.rows[0],
    });
  } catch (err) {
    console.error("POST /api/enquiries error:", err);
    return res.status(500).json({ error: "Failed to save enquiry." });
  }
});

// List enquiries (admin protected)
app.get("/api/enquiries", requireAdminAuth, async (req, res) => {
  try {
    const statusParam = cleanText(req.query?.status, 20).toLowerCase();
    const searchParam = cleanText(req.query?.search, 120);

    const conditions = [];
    const values = [];

    if (statusParam && statusParam !== "all" && ALLOWED_STATUSES.has(statusParam)) {
      values.push(statusParam);
      conditions.push(`status = $${values.length}`);
    }

    if (searchParam) {
      values.push(`%${searchParam}%`);
      const idx = values.length;
      conditions.push(
        `(name ILIKE $${idx} OR phone ILIKE $${idx} OR COALESCE(email, '') ILIKE $${idx} OR product ILIKE $${idx} OR COALESCE(city, '') ILIKE $${idx} OR COALESCE(size, '') ILIKE $${idx})`
      );
    }

    const whereClause = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";

    const [listResult, countsResult] = await Promise.all([
      pool.query(
        `SELECT
          id, name, phone, email, product, size, micron, quantity, city, notes,
          channel, wa_target AS "waTarget", status, created_at AS "createdAt", updated_at AS "updatedAt"
         FROM enquiries
         ${whereClause}
         ORDER BY created_at DESC;`,
        values
      ),
      pool.query(`
        SELECT
          COUNT(*)::int AS total,
          COUNT(*) FILTER (WHERE status = 'new')::int AS new,
          COUNT(*) FILTER (WHERE status = 'contacted')::int AS contacted,
          COUNT(*) FILTER (WHERE status = 'quoted')::int AS quoted,
          COUNT(*) FILTER (WHERE status = 'closed')::int AS closed
        FROM enquiries;
      `),
    ]);

    return res.json({
      enquiries: listResult.rows,
      counts: countsResult.rows[0],
    });
  } catch (err) {
    console.error("GET /api/enquiries error:", err);
    return res.status(500).json({ error: "Failed to fetch enquiries." });
  }
});

// Update enquiry status (admin protected)
app.patch("/api/enquiries/:id/status", requireAdminAuth, async (req, res) => {
  try {
    const id = Number.parseInt(req.params.id, 10);
    const status = cleanText(req.body?.status, 20).toLowerCase();

    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: "Invalid enquiry ID." });
    }
    if (!ALLOWED_STATUSES.has(status)) {
      return res.status(400).json({
        error: "Invalid status. Allowed values: new, contacted, quoted, closed.",
      });
    }

    const result = await pool.query(
      `UPDATE enquiries
       SET status = $1, updated_at = NOW()
       WHERE id = $2
       RETURNING
        id, name, phone, email, product, size, micron, quantity, city, notes,
        channel, wa_target AS "waTarget", status, created_at AS "createdAt", updated_at AS "updatedAt";`,
      [status, id]
    );

    if (result.rowCount === 0) {
      return res.status(404).json({ error: "Enquiry not found." });
    }

    return res.json({ message: "Status updated.", enquiry: result.rows[0] });
  } catch (err) {
    console.error("PATCH /api/enquiries/:id/status error:", err);
    return res.status(500).json({ error: "Failed to update enquiry status." });
  }
});

// Delete enquiry (admin protected)
app.delete("/api/enquiries/:id", requireAdminAuth, async (req, res) => {
  try {
    const id = Number.parseInt(req.params.id, 10);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: "Invalid enquiry ID." });
    }

    const result = await pool.query(
      `DELETE FROM enquiries WHERE id = $1 RETURNING id;`,
      [id]
    );

    if (result.rowCount === 0) {
      return res.status(404).json({ error: "Enquiry not found." });
    }

    return res.json({ message: "Enquiry deleted.", id: result.rows[0].id });
  } catch (err) {
    console.error("DELETE /api/enquiries/:id error:", err);
    return res.status(500).json({ error: "Failed to delete enquiry." });
  }
});

// Start server after ensuring table exists
async function start() {
  try {
    await initDatabase();
    console.log("PostgreSQL connected and enquiries table ready.");
  } catch (err) {
    console.error("Initial database setup failed:", err.message);
  }

  app.listen(PORT, () => {
    console.log(`VR Packtech Server running on http://localhost:${PORT}`);
  });
}

start();

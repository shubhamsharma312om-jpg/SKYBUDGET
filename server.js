// server.ts
import "dotenv/config";
import express from "express";
import fs2 from "fs";
import path from "path";
import { fileURLToPath } from "url";

// server/tidbHandlers.ts
import fs from "fs";
import { randomUUID } from "crypto";
import mysql from "mysql2/promise";
var DEFAULT_TIDB_HOST = "gateway01.ap-northeast-1.prod.aws.tidbcloud.com";
var DEFAULT_TIDB_PORT = 4e3;
var DEFAULT_TIDB_USER = "28qmMR2pjQHMZdo.root";
var DEFAULT_TIDB_DATABASE = "skybudget";
var DB_IDENTIFIER_RE = /^[A-Za-z][A-Za-z0-9_]{0,63}$/;
var DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
var VALID_EVENT_STATUSES = /* @__PURE__ */ new Map([
  ["planned", "Planned"],
  ["upcoming", "Planned"],
  ["confirmed", "Confirmed"],
  ["ongoing", "Ongoing"],
  ["completed", "Completed"],
  ["cancelled", "Cancelled"]
]);
function normalizeEventStatus(raw, fallback = "Planned") {
  if (raw === void 0 || raw === null || raw === "") return fallback;
  if (typeof raw !== "string") throw new HttpError(422, "status must be a string.");
  const canonical = VALID_EVENT_STATUSES.get(raw.trim().toLowerCase());
  if (!canonical) {
    throw new HttpError(
      422,
      "Invalid event status. Allowed values: Planned, Confirmed, Ongoing, Completed, Cancelled."
    );
  }
  return canonical;
}
function resolveCaPath() {
  const custom = (process.env.TIDB_SSL_CA || "").trim();
  if (custom && fs.existsSync(custom)) return custom;
  for (const candidate of [
    "/etc/ssl/certs/ca-certificates.crt",
    "/etc/pki/tls/certs/ca-bundle.crt",
    "/etc/ssl/cert.pem"
  ]) {
    if (fs.existsSync(candidate)) return candidate;
  }
  return null;
}
function getTiDBConfig() {
  const host = (process.env.TIDB_HOST || DEFAULT_TIDB_HOST).trim();
  const parsedPort = Number.parseInt((process.env.TIDB_PORT || String(DEFAULT_TIDB_PORT)).trim(), 10);
  const port = Number.isFinite(parsedPort) && parsedPort > 0 ? parsedPort : DEFAULT_TIDB_PORT;
  const user = (process.env.TIDB_USER || DEFAULT_TIDB_USER).trim();
  const password = process.env.TIDB_PASSWORD || "";
  const database = (process.env.TIDB_DATABASE || DEFAULT_TIDB_DATABASE).trim();
  if (database.toLowerCase() === "sys") {
    throw new Error("The 'sys' system database must not be used for SKYBUDGET application data.");
  }
  if (!DB_IDENTIFIER_RE.test(database)) {
    throw new Error("Invalid TIDB_DATABASE identifier configured.");
  }
  return {
    host,
    port,
    user,
    password,
    database,
    sslCaPath: resolveCaPath(),
    isConfigured: Boolean(host && user && password && database)
  };
}
function buildSslOptions(cfg) {
  if (cfg.sslCaPath) {
    return {
      ca: fs.readFileSync(cfg.sslCaPath, "utf8"),
      minVersion: "TLSv1.2",
      rejectUnauthorized: true
    };
  }
  return {
    minVersion: "TLSv1.2",
    rejectUnauthorized: true
  };
}
var pool = null;
var poolKey = "";
var schemaEnsured = false;
async function getPool() {
  const cfg = getTiDBConfig();
  if (!cfg.isConfigured) {
    throw new HttpError(
      503,
      "TIDB_PASSWORD environment variable is not configured in backend secrets."
    );
  }
  const nextKey = `${cfg.host}:${cfg.port}:${cfg.user}:${cfg.database}`;
  if (!pool || poolKey !== nextKey) {
    if (pool) {
      await pool.end().catch(() => void 0);
    }
    pool = mysql.createPool({
      host: cfg.host,
      port: cfg.port,
      user: cfg.user,
      password: cfg.password,
      database: cfg.database,
      ssl: buildSslOptions(cfg),
      waitForConnections: true,
      connectionLimit: 5,
      enableKeepAlive: true,
      keepAliveInitialDelay: 3e4,
      dateStrings: true
    });
    poolKey = nextKey;
    schemaEnsured = false;
  }
  if (!schemaEnsured) {
    await ensureDatabaseAndTables(cfg);
    schemaEnsured = true;
  }
  return pool;
}
async function ensureDatabaseAndTables(cfg) {
  const bootstrap = await mysql.createConnection({
    host: cfg.host,
    port: cfg.port,
    user: cfg.user,
    password: cfg.password,
    ssl: buildSslOptions(cfg)
  });
  try {
    await bootstrap.query(
      `CREATE DATABASE IF NOT EXISTS \`${cfg.database}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`
    );
    await bootstrap.query(`USE \`${cfg.database}\``);
    await bootstrap.query(`
      CREATE TABLE IF NOT EXISTS passengers (
        id BIGINT AUTO_INCREMENT PRIMARY KEY,
        passenger_code VARCHAR(20) NOT NULL UNIQUE,
        full_name VARCHAR(150) NOT NULL,
        email VARCHAR(255) NULL,
        phone VARCHAR(30) NULL,
        gender VARCHAR(30) NULL,
        date_of_birth DATE NULL,
        preferred_airline VARCHAR(80) NULL,
        preferred_class VARCHAR(40) NULL,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      )
    `);
    await bootstrap.query(`
      CREATE TABLE IF NOT EXISTS events (
        id BIGINT AUTO_INCREMENT PRIMARY KEY,
        event_code VARCHAR(24) NOT NULL UNIQUE,
        event_name VARCHAR(200) NOT NULL,
        event_type VARCHAR(60) NOT NULL,
        travel_type VARCHAR(20) NOT NULL,
        organizer_name VARCHAR(150) NULL,
        source_city VARCHAR(100) NOT NULL,
        destination_city VARCHAR(100) NOT NULL,
        departure_date DATE NOT NULL,
        return_date DATE NULL,
        passenger_count INT NOT NULL DEFAULT 1,
        description TEXT NULL,
        status VARCHAR(40) NOT NULL DEFAULT 'Planned',
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      )
    `);
    await bootstrap.query(`
      CREATE TABLE IF NOT EXISTS event_passengers (
        id BIGINT AUTO_INCREMENT PRIMARY KEY,
        event_id BIGINT NOT NULL,
        passenger_id BIGINT NOT NULL,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        UNIQUE KEY uq_event_passengers_event_passenger (event_id, passenger_id),
        INDEX ix_event_passengers_event_id (event_id),
        INDEX ix_event_passengers_passenger_id (passenger_id),
        CONSTRAINT fk_event_passengers_event FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE CASCADE,
        CONSTRAINT fk_event_passengers_passenger FOREIGN KEY (passenger_id) REFERENCES passengers(id) ON DELETE CASCADE
      )
    `);
    await bootstrap.query(`
      CREATE TABLE IF NOT EXISTS budgets (
        id BIGINT AUTO_INCREMENT PRIMARY KEY,
        budget_name VARCHAR(200) NOT NULL,
        budget_type VARCHAR(20) NOT NULL,
        event_id BIGINT NULL,
        passenger_id BIGINT NULL,
        allocated_amount DECIMAL(12, 2) NOT NULL,
        currency VARCHAR(10) NOT NULL DEFAULT 'INR',
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        INDEX ix_budgets_event_id (event_id),
        INDEX ix_budgets_passenger_id (passenger_id),
        CONSTRAINT fk_budgets_event FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE SET NULL,
        CONSTRAINT fk_budgets_passenger FOREIGN KEY (passenger_id) REFERENCES passengers(id) ON DELETE SET NULL
      )
    `);
    await bootstrap.query(`
      CREATE TABLE IF NOT EXISTS expenses (
        id BIGINT AUTO_INCREMENT PRIMARY KEY,
        budget_id BIGINT NULL,
        event_id BIGINT NULL,
        passenger_id BIGINT NULL,
        category VARCHAR(80) NOT NULL,
        description VARCHAR(500) NOT NULL,
        amount DECIMAL(12, 2) NOT NULL,
        expense_date DATE NOT NULL,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        INDEX ix_expenses_budget_id (budget_id),
        INDEX ix_expenses_event_id (event_id),
        INDEX ix_expenses_passenger_id (passenger_id),
        CONSTRAINT fk_expenses_budget FOREIGN KEY (budget_id) REFERENCES budgets(id) ON DELETE SET NULL,
        CONSTRAINT fk_expenses_event FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE SET NULL,
        CONSTRAINT fk_expenses_passenger FOREIGN KEY (passenger_id) REFERENCES passengers(id) ON DELETE SET NULL
      )
    `);
  } finally {
    await bootstrap.end().catch(() => void 0);
  }
}
var HttpError = class extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
};
function cleanOptionalStr(val, maxLen) {
  if (val === void 0 || val === null) return null;
  if (typeof val !== "string") throw new HttpError(422, "Expected string value.");
  const trimmed = val.trim();
  if (!trimmed) return null;
  return trimmed.slice(0, maxLen);
}
function cleanRequiredStr(val, field, maxLen) {
  if (typeof val !== "string" || !val.trim()) {
    throw new HttpError(422, `${field} is required.`);
  }
  return val.trim().slice(0, maxLen);
}
function cleanOptionalDate(val, field) {
  if (val === void 0 || val === null || val === "") return null;
  if (typeof val !== "string" || !DATE_RE.test(val.trim())) {
    throw new HttpError(422, `${field} must be formatted as YYYY-MM-DD.`);
  }
  return val.trim();
}
function cleanRequiredDate(val, field) {
  const parsed = cleanOptionalDate(val, field);
  if (!parsed) throw new HttpError(422, `${field} is required (YYYY-MM-DD).`);
  return parsed;
}
function parsePositiveId(raw, field) {
  const num = Number(raw);
  if (!Number.isInteger(num) || num <= 0) {
    throw new HttpError(422, `${field} must be a positive integer.`);
  }
  return num;
}
function parseOptionalPositiveId(raw, field) {
  if (raw === void 0 || raw === null || raw === "") return null;
  return parsePositiveId(raw, field);
}
var EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
var PHONE_CHARS_RE = /^[+\d\s().-]+$/;
function validateEmailOptional(raw) {
  const email = cleanOptionalStr(raw, 255);
  if (!email) return null;
  if (!EMAIL_RE.test(email)) {
    throw new HttpError(422, "Please provide a valid email address (e.g. name@example.com).");
  }
  return email;
}
function validatePhoneOptional(raw) {
  const phone = cleanOptionalStr(raw, 30);
  if (!phone) return null;
  const digitsOnly = phone.replace(/\D/g, "");
  if (!PHONE_CHARS_RE.test(phone) || digitsOnly.length < 7 || digitsOnly.length > 15) {
    throw new HttpError(422, "Phone number must contain 7 to 15 digits.");
  }
  return phone;
}
function validateDateOfBirthOptional(raw) {
  const dob = cleanOptionalDate(raw, "date_of_birth");
  if (!dob) return null;
  const parsed = /* @__PURE__ */ new Date(`${dob}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== dob) {
    throw new HttpError(422, "date_of_birth must be a valid calendar date (YYYY-MM-DD).");
  }
  const todayIso = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
  if (dob > todayIso) {
    throw new HttpError(422, "date_of_birth cannot be in the future.");
  }
  if (dob < "1900-01-01") {
    throw new HttpError(422, "date_of_birth must be on or after 1900-01-01.");
  }
  return dob;
}
function validatePassengerPayload(body) {
  return {
    full_name: cleanRequiredStr(body.full_name, "full_name", 150),
    email: validateEmailOptional(body.email),
    phone: validatePhoneOptional(body.phone),
    gender: cleanOptionalStr(body.gender, 30),
    date_of_birth: validateDateOfBirthOptional(body.date_of_birth),
    preferred_airline: cleanOptionalStr(body.preferred_airline, 80),
    preferred_class: cleanOptionalStr(body.preferred_class, 40)
  };
}
async function checkPassengerDuplicates(connOrDb, payload, excludeId = null) {
  if (payload.email) {
    const sql = excludeId ? "SELECT id, passenger_code FROM passengers WHERE LOWER(email) = LOWER(?) AND id != ? LIMIT 1" : "SELECT id, passenger_code FROM passengers WHERE LOWER(email) = LOWER(?) LIMIT 1";
    const params = excludeId ? [payload.email, excludeId] : [payload.email];
    const [rows] = await connOrDb.execute(sql, params);
    if (rows.length) {
      throw new HttpError(
        409,
        `A passenger with email '${payload.email}' is already registered (${rows[0].passenger_code}).`
      );
    }
  }
  if (payload.phone) {
    const sql = excludeId ? "SELECT id, passenger_code FROM passengers WHERE LOWER(full_name) = LOWER(?) AND phone = ? AND id != ? LIMIT 1" : "SELECT id, passenger_code FROM passengers WHERE LOWER(full_name) = LOWER(?) AND phone = ? LIMIT 1";
    const params = excludeId ? [payload.full_name, payload.phone, excludeId] : [payload.full_name, payload.phone];
    const [rows] = await connOrDb.execute(sql, params);
    if (rows.length) {
      throw new HttpError(
        409,
        `Passenger '${payload.full_name}' with phone '${payload.phone}' is already registered (${rows[0].passenger_code}).`
      );
    }
  }
}
async function insertPassengerInTx(conn, p) {
  await checkPassengerDuplicates(conn, p, null);
  const tempCode = `TMP-${randomUUID().replace(/-/g, "").slice(0, 14)}`;
  const [res] = await conn.execute(
    `INSERT INTO passengers
     (passenger_code, full_name, email, phone, gender, date_of_birth, preferred_airline, preferred_class)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [tempCode, p.full_name, p.email, p.phone, p.gender, p.date_of_birth, p.preferred_airline, p.preferred_class]
  );
  const id = res.insertId;
  const passengerCode = `P${String(id).padStart(4, "0")}`;
  await conn.execute("UPDATE passengers SET passenger_code = ? WHERE id = ?", [passengerCode, id]);
  const [rows] = await conn.execute("SELECT * FROM passengers WHERE id = ?", [id]);
  return rows[0];
}
async function serializePassenger(db, passengerRow, includeFullDetails = false) {
  const [eventRows] = await db.execute(
    `SELECT e.*,
            (SELECT COUNT(*) FROM event_passengers ep2 WHERE ep2.event_id = e.id) AS assigned_passengers_count
     FROM events e
     INNER JOIN event_passengers ep ON ep.event_id = e.id
     WHERE ep.passenger_id = ?
     ORDER BY e.departure_date ASC, e.id DESC`,
    [passengerRow.id]
  );
  const todayIso = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
  let currentCount = 0;
  let upcomingCount = 0;
  let completedCount = 0;
  let cancelledCount = 0;
  let hasIndividualEvent = false;
  let hasGroupEvent = false;
  const assignedEvents = eventRows.map((evt) => {
    const status = normalizeEventStatus(evt.status, "Planned");
    const dep = String(evt.departure_date || "").slice(0, 10);
    if (evt.travel_type === "INDIVIDUAL") hasIndividualEvent = true;
    if (evt.travel_type === "GROUP") hasGroupEvent = true;
    if (status === "Cancelled") {
      cancelledCount += 1;
    } else if (status === "Completed") {
      completedCount += 1;
    } else if (status === "Ongoing") {
      currentCount += 1;
    } else if (!dep || dep >= todayIso || status === "Planned" || status === "Confirmed") {
      upcomingCount += 1;
    }
    return {
      ...evt,
      status,
      assigned_passengers_count: Number(evt.assigned_passengers_count || 0)
    };
  });
  const [indivBudgetRows] = await db.execute(
    `SELECT COALESCE(SUM(allocated_amount), 0) AS individual_budget, COUNT(*) AS indiv_count
     FROM budgets
     WHERE passenger_id = ? AND budget_type = 'INDIVIDUAL'`,
    [passengerRow.id]
  );
  const [budgetAggRows] = await db.execute(
    `SELECT COALESCE(SUM(allocated_amount), 0) AS total_allocated_budget, COUNT(*) AS budgets_count
     FROM budgets
     WHERE passenger_id = ?`,
    [passengerRow.id]
  );
  const [expenseAggRows] = await db.execute(
    `SELECT COALESCE(SUM(amount), 0) AS total_expenses, COUNT(*) AS expenses_count
     FROM expenses
     WHERE passenger_id = ?`,
    [passengerRow.id]
  );
  const indivCount = Number(indivBudgetRows?.[0]?.indiv_count || 0);
  const individualBudget = indivCount > 0 ? Number(indivBudgetRows?.[0]?.individual_budget || 0) : null;
  const totalAllocatedBudget = Number(budgetAggRows?.[0]?.total_allocated_budget || 0);
  const totalExpenses = Number(expenseAggRows?.[0]?.total_expenses || 0);
  const budgetsCount = Number(budgetAggRows?.[0]?.budgets_count || 0);
  const expensesCount = Number(expenseAggRows?.[0]?.expenses_count || 0);
  const remainingBalance = Math.round((totalAllocatedBudget - totalExpenses) * 100) / 100;
  let budgets;
  let expenses;
  if (includeFullDetails) {
    const [bRows] = await db.execute(
      `SELECT b.*, e.event_code, e.event_name
       FROM budgets b
       LEFT JOIN events e ON e.id = b.event_id
       WHERE b.passenger_id = ?
       ORDER BY b.id DESC`,
      [passengerRow.id]
    );
    const [eRows] = await db.execute(
      `SELECT ex.*, e.event_code, e.event_name, b.budget_name
       FROM expenses ex
       LEFT JOIN events e ON e.id = ex.event_id
       LEFT JOIN budgets b ON b.id = ex.budget_id
       WHERE ex.passenger_id = ?
       ORDER BY ex.expense_date DESC, ex.id DESC`,
      [passengerRow.id]
    );
    budgets = bRows.map((b) => ({ ...b, allocated_amount: Number(b.allocated_amount) }));
    expenses = eRows.map((ex) => ({ ...ex, amount: Number(ex.amount) }));
  }
  return {
    ...passengerRow,
    assigned_events_count: assignedEvents.length,
    assigned_events: assignedEvents,
    has_individual_event: hasIndividualEvent,
    has_group_event: hasGroupEvent,
    event_participation: {
      current: currentCount,
      upcoming: upcomingCount,
      completed: completedCount,
      cancelled: cancelledCount,
      total: assignedEvents.length
    },
    financial_summary: {
      individual_budget: individualBudget,
      total_allocated_budget: totalAllocatedBudget,
      total_expenses: totalExpenses,
      remaining_balance: remainingBalance,
      budgets_count: budgetsCount,
      expenses_count: expensesCount
    },
    ...includeFullDetails ? { budgets, expenses } : {}
  };
}
async function serializeEvent(db, eventRow, includeFinancialDetails = false) {
  const [passengers] = await db.execute(
    `SELECT p.*
     FROM passengers p
     INNER JOIN event_passengers ep ON ep.passenger_id = p.id
     WHERE ep.event_id = ?
     ORDER BY ep.id ASC`,
    [eventRow.id]
  );
  const [budgetAggRows] = await db.execute(
    `SELECT COALESCE(SUM(allocated_amount), 0) AS allocated_budget, COUNT(*) AS budgets_count
     FROM budgets
     WHERE event_id = ?`,
    [eventRow.id]
  );
  const [expenseAggRows] = await db.execute(
    `SELECT COALESCE(SUM(amount), 0) AS total_expenses, COUNT(*) AS expenses_count
     FROM expenses
     WHERE event_id = ?`,
    [eventRow.id]
  );
  const allocatedBudget = Number(budgetAggRows?.[0]?.allocated_budget || 0);
  const totalExpenses = Number(expenseAggRows?.[0]?.total_expenses || 0);
  const budgetsCount = Number(budgetAggRows?.[0]?.budgets_count || 0);
  const expensesCount = Number(expenseAggRows?.[0]?.expenses_count || 0);
  const remainingBalance = Math.round((allocatedBudget - totalExpenses) * 100) / 100;
  const utilizationPct = allocatedBudget > 0 ? Math.round(totalExpenses / allocatedBudget * 1e3) / 10 : 0;
  let budgets;
  let expenses;
  if (includeFinancialDetails) {
    const [bRows] = await db.execute(
      "SELECT * FROM budgets WHERE event_id = ? ORDER BY id DESC",
      [eventRow.id]
    );
    const [eRows] = await db.execute(
      "SELECT * FROM expenses WHERE event_id = ? ORDER BY expense_date DESC, id DESC",
      [eventRow.id]
    );
    budgets = bRows.map((b) => ({ ...b, allocated_amount: Number(b.allocated_amount) }));
    expenses = eRows.map((e) => ({ ...e, amount: Number(e.amount) }));
  }
  return {
    ...eventRow,
    assigned_passengers_count: passengers.length,
    passengers,
    financial_summary: {
      allocated_budget: allocatedBudget,
      total_expenses: totalExpenses,
      remaining_balance: remainingBalance,
      utilization_pct: utilizationPct,
      budgets_count: budgetsCount,
      expenses_count: expensesCount
    },
    ...includeFinancialDetails ? { budgets, expenses } : {}
  };
}
function handleRouteError(res, err) {
  if (err instanceof HttpError) {
    return res.status(err.status).json({ error: err.message, detail: err.message });
  }
  const message = err instanceof Error ? err.message : "Database request failed.";
  console.error("[TiDB Route Error]", message);
  if (err?.code === "ER_DUP_ENTRY") {
    return res.status(409).json({ error: "Duplicate record conflict.", detail: "Duplicate record conflict." });
  }
  if (message.includes("TIDB_PASSWORD") || message.includes("ECONNREFUSED") || message.includes("ETIMEDOUT") || message.includes("Access denied")) {
    return res.status(503).json({
      error: "TiDB database is not connected or credentials are unavailable.",
      detail: "TiDB database is not connected or credentials are unavailable."
    });
  }
  return res.status(500).json({ error: "Internal database error.", detail: "Internal database error." });
}
async function checkTiDBHealth() {
  let cfg;
  try {
    cfg = getTiDBConfig();
  } catch (err) {
    return {
      statusCode: 500,
      payload: {
        status: "error",
        connected: false,
        database: null,
        error: err instanceof Error ? err.message : "Invalid database config."
      }
    };
  }
  if (!cfg.isConfigured) {
    return {
      statusCode: 503,
      payload: {
        status: "unconfigured",
        connected: false,
        database: cfg.database,
        host: cfg.host,
        port: cfg.port,
        tls_verified: Boolean(cfg.sslCaPath),
        error: "TIDB_PASSWORD environment variable is not configured."
      }
    };
  }
  try {
    const db = await getPool();
    const [rows] = await db.query("SELECT 1 AS ok");
    const ok = rows?.[0]?.ok === 1;
    if (!ok) {
      return {
        statusCode: 503,
        payload: {
          status: "unavailable",
          connected: false,
          database: cfg.database,
          error: "SELECT 1 health query returned an unexpected result."
        }
      };
    }
    return {
      statusCode: 200,
      payload: {
        status: "connected",
        connected: true,
        database: cfg.database,
        host: cfg.host,
        port: cfg.port,
        tls_verified: true
      }
    };
  } catch {
    return {
      statusCode: 503,
      payload: {
        status: "unavailable",
        connected: false,
        database: cfg.database,
        host: cfg.host,
        port: cfg.port,
        tls_verified: Boolean(cfg.sslCaPath),
        error: "Unable to execute SELECT 1 against TiDB Cloud."
      }
    };
  }
}
async function getTiDBDashboardSummaryData() {
  const health = await checkTiDBHealth();
  if (health.statusCode !== 200 || !health.payload.connected) {
    return {
      databaseConnected: false,
      databaseMessage: health.payload.error || "Operational database for Events, Travellers, Budgets, and Expenses is not yet connected.",
      events: [],
      travellers: [],
      budgets: [],
      expenses: [],
      activities: []
    };
  }
  const db = await getPool();
  const [eventRows] = await db.execute(
    `SELECT e.*, COUNT(ep.id) AS assigned_passengers_count
     FROM events e
     LEFT JOIN event_passengers ep ON ep.event_id = e.id
     GROUP BY e.id
     ORDER BY e.departure_date ASC, e.id DESC`
  );
  const [passengerRows] = await db.execute(
    "SELECT * FROM passengers ORDER BY id DESC"
  );
  const [budgetRows] = await db.execute(
    "SELECT * FROM budgets ORDER BY id DESC"
  );
  const [expenseRows] = await db.execute(
    "SELECT * FROM expenses ORDER BY expense_date DESC, id DESC"
  );
  const events = eventRows.map((e) => ({
    id: e.id,
    eventCode: e.event_code,
    name: e.event_name,
    eventType: e.event_type,
    travelType: e.travel_type,
    sourceCity: e.source_city,
    destinationCity: e.destination_city,
    destination: e.destination_city,
    location: `${e.source_city} \u2192 ${e.destination_city}`,
    departureDate: e.departure_date,
    returnDate: e.return_date,
    travellersCount: Number(e.assigned_passengers_count) > 0 ? Number(e.assigned_passengers_count) : Number(e.passenger_count || 0),
    status: e.status,
    createdAt: e.created_at
  }));
  const travellers = passengerRows.map((p) => ({
    id: p.id,
    passengerCode: p.passenger_code,
    name: p.full_name,
    email: p.email,
    status: "Active",
    createdAt: p.created_at
  }));
  const budgets = budgetRows.map((b) => ({
    id: b.id,
    name: b.budget_name,
    budgetType: b.budget_type,
    eventId: b.event_id,
    passengerId: b.passenger_id,
    amount: Number(b.allocated_amount),
    currency: b.currency,
    createdAt: b.created_at
  }));
  const expenses = expenseRows.map((exp) => ({
    id: exp.id,
    budgetId: exp.budget_id,
    eventId: exp.event_id,
    passengerId: exp.passenger_id,
    category: exp.category,
    description: exp.description,
    amount: Number(exp.amount),
    date: exp.expense_date,
    createdAt: exp.created_at
  }));
  const recentEventRows = [...eventRows].sort(
    (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
  );
  const activities = [
    ...recentEventRows.slice(0, 5).map((e) => ({
      id: `EVT-ACT-${e.id}`,
      type: "event",
      title: `${e.travel_type === "GROUP" ? "Group" : "Individual"} event ${e.event_code}: ${e.event_name}`,
      detail: `${e.source_city} \u2192 ${e.destination_city} \xB7 ${e.status}`,
      timestamp: e.created_at
    })),
    ...passengerRows.slice(0, 4).map((p) => ({
      id: `PAX-ACT-${p.id}`,
      type: "passenger",
      title: `Passenger registered (${p.passenger_code}): ${p.full_name}`,
      detail: [p.preferred_airline, p.preferred_class].filter(Boolean).join(" \xB7 ") || "Registered in directory",
      timestamp: p.created_at
    })),
    ...budgetRows.slice(0, 4).map((b) => ({
      id: `BDG-ACT-${b.id}`,
      type: "budget",
      title: `${b.budget_type === "EVENT" ? "Event" : "Individual"} budget created: ${b.budget_name}`,
      detail: `\u20B9${Number(b.allocated_amount).toLocaleString("en-IN")}`,
      timestamp: b.created_at
    })),
    ...expenseRows.slice(0, 5).map((exp) => ({
      id: `EXP-ACT-${exp.id}`,
      type: "expense",
      title: `Expense recorded (${exp.category}): ${exp.description}`,
      detail: `\u20B9${Number(exp.amount).toLocaleString("en-IN")}`,
      timestamp: exp.created_at
    }))
  ].sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()).slice(0, 10);
  return {
    databaseConnected: true,
    databaseMessage: `Connected to TiDB database '${health.payload.database}'.`,
    events,
    travellers,
    budgets,
    expenses,
    activities
  };
}
function registerTiDBRoutes(app) {
  app.get("/api/database/health", async (_req, res) => {
    const result = await checkTiDBHealth();
    return res.status(result.statusCode).json(result.payload);
  });
  app.get("/api/passengers", async (req, res) => {
    try {
      const db = await getPool();
      const whereClauses = [];
      const params = [];
      const search = cleanOptionalStr(req.query.search, 120);
      if (search) {
        whereClauses.push(
          "(p.full_name LIKE ? OR p.passenger_code LIKE ? OR p.email LIKE ? OR p.phone LIKE ?)"
        );
        const pattern = `%${search}%`;
        params.push(pattern, pattern, pattern, pattern);
      }
      const preferredAirline = cleanOptionalStr(req.query.preferred_airline, 80);
      if (preferredAirline) {
        if (preferredAirline === "NONE") {
          whereClauses.push("(p.preferred_airline IS NULL OR p.preferred_airline = '')");
        } else {
          whereClauses.push("p.preferred_airline = ?");
          params.push(preferredAirline);
        }
      }
      const preferredClass = cleanOptionalStr(req.query.preferred_class, 40);
      if (preferredClass) {
        if (preferredClass === "NONE") {
          whereClauses.push("(p.preferred_class IS NULL OR p.preferred_class = '')");
        } else {
          whereClauses.push("p.preferred_class = ?");
          params.push(preferredClass);
        }
      }
      const participation = cleanOptionalStr(req.query.participation, 30);
      if (participation) {
        switch (participation) {
          case "assigned":
            whereClauses.push(
              "EXISTS (SELECT 1 FROM event_passengers ep WHERE ep.passenger_id = p.id)"
            );
            break;
          case "unassigned":
            whereClauses.push(
              "NOT EXISTS (SELECT 1 FROM event_passengers ep WHERE ep.passenger_id = p.id)"
            );
            break;
          case "individual":
            whereClauses.push(
              "EXISTS (SELECT 1 FROM event_passengers ep INNER JOIN events ev ON ev.id = ep.event_id WHERE ep.passenger_id = p.id AND ev.travel_type = 'INDIVIDUAL')"
            );
            break;
          case "group":
            whereClauses.push(
              "EXISTS (SELECT 1 FROM event_passengers ep INNER JOIN events ev ON ev.id = ep.event_id WHERE ep.passenger_id = p.id AND ev.travel_type = 'GROUP')"
            );
            break;
          default:
            throw new HttpError(
              422,
              "Invalid participation filter. Allowed values: assigned, unassigned, individual, group."
            );
        }
      }
      const SORT_COLUMNS = {
        created_at: "p.created_at",
        passenger_code: "p.passenger_code",
        full_name: "p.full_name",
        preferred_airline: "p.preferred_airline",
        preferred_class: "p.preferred_class",
        assigned_events_count: "assigned_events_count"
      };
      const sortByRaw = typeof req.query.sort_by === "string" ? req.query.sort_by : "created_at";
      const sortColumn = SORT_COLUMNS[sortByRaw] || "p.created_at";
      const sortDir = typeof req.query.sort_dir === "string" && req.query.sort_dir.toUpperCase() === "ASC" ? "ASC" : "DESC";
      const whereSql = whereClauses.length ? `WHERE ${whereClauses.join(" AND ")}` : "";
      const [rows] = await db.execute(
        `SELECT p.*,
                (SELECT COUNT(*) FROM event_passengers ep WHERE ep.passenger_id = p.id) AS assigned_events_count
         FROM passengers p
         ${whereSql}
         ORDER BY ${sortColumn} ${sortDir}, p.id DESC`,
        params
      );
      const enriched = await Promise.all(rows.map((row) => serializePassenger(db, row, false)));
      return res.status(200).json(enriched);
    } catch (err) {
      return handleRouteError(res, err);
    }
  });
  app.post("/api/passengers", async (req, res) => {
    try {
      const data = validatePassengerPayload(req.body || {});
      const db = await getPool();
      const conn = await db.getConnection();
      let createdId = 0;
      try {
        await conn.beginTransaction();
        const created = await insertPassengerInTx(conn, data);
        createdId = Number(created.id);
        await conn.commit();
      } catch (err) {
        await conn.rollback();
        throw err;
      } finally {
        conn.release();
      }
      const [rows] = await db.execute("SELECT * FROM passengers WHERE id = ?", [
        createdId
      ]);
      return res.status(201).json(await serializePassenger(db, rows[0], true));
    } catch (err) {
      return handleRouteError(res, err);
    }
  });
  app.get("/api/passengers/:id", async (req, res) => {
    try {
      const id = parsePositiveId(req.params.id, "passenger_id");
      const db = await getPool();
      const [rows] = await db.execute("SELECT * FROM passengers WHERE id = ?", [id]);
      if (!rows.length) throw new HttpError(404, "Passenger not found.");
      return res.status(200).json(await serializePassenger(db, rows[0], true));
    } catch (err) {
      return handleRouteError(res, err);
    }
  });
  app.put("/api/passengers/:id", async (req, res) => {
    try {
      const id = parsePositiveId(req.params.id, "passenger_id");
      const body = req.body || {};
      const db = await getPool();
      const [existingRows] = await db.execute("SELECT * FROM passengers WHERE id = ?", [id]);
      if (!existingRows.length) throw new HttpError(404, "Passenger not found.");
      const current = existingRows[0];
      const next = {
        full_name: body.full_name !== void 0 ? cleanRequiredStr(body.full_name, "full_name", 150) : current.full_name,
        email: body.email !== void 0 ? validateEmailOptional(body.email) : current.email,
        phone: body.phone !== void 0 ? validatePhoneOptional(body.phone) : current.phone,
        gender: body.gender !== void 0 ? cleanOptionalStr(body.gender, 30) : current.gender,
        date_of_birth: body.date_of_birth !== void 0 ? validateDateOfBirthOptional(body.date_of_birth) : current.date_of_birth,
        preferred_airline: body.preferred_airline !== void 0 ? cleanOptionalStr(body.preferred_airline, 80) : current.preferred_airline,
        preferred_class: body.preferred_class !== void 0 ? cleanOptionalStr(body.preferred_class, 40) : current.preferred_class
      };
      await checkPassengerDuplicates(db, next, id);
      await db.execute(
        `UPDATE passengers
         SET full_name = ?, email = ?, phone = ?, gender = ?, date_of_birth = ?, preferred_airline = ?, preferred_class = ?
         WHERE id = ?`,
        [
          next.full_name,
          next.email,
          next.phone,
          next.gender,
          next.date_of_birth,
          next.preferred_airline,
          next.preferred_class,
          id
        ]
      );
      const [updated] = await db.execute("SELECT * FROM passengers WHERE id = ?", [id]);
      return res.status(200).json(await serializePassenger(db, updated[0], true));
    } catch (err) {
      return handleRouteError(res, err);
    }
  });
  app.delete("/api/passengers/:id", async (req, res) => {
    try {
      const id = parsePositiveId(req.params.id, "passenger_id");
      const db = await getPool();
      const [paxRows] = await db.execute(
        "SELECT id, passenger_code, full_name FROM passengers WHERE id = ?",
        [id]
      );
      if (!paxRows.length) throw new HttpError(404, "Passenger not found.");
      const [[evRow]] = await db.execute(
        "SELECT COUNT(*) AS cnt FROM event_passengers WHERE passenger_id = ?",
        [id]
      );
      const [[bdgRow]] = await db.execute(
        "SELECT COUNT(*) AS cnt FROM budgets WHERE passenger_id = ?",
        [id]
      );
      const [[expRow]] = await db.execute(
        "SELECT COUNT(*) AS cnt FROM expenses WHERE passenger_id = ?",
        [id]
      );
      const eventsCount = Number(evRow?.cnt || 0);
      const budgetsCount = Number(bdgRow?.cnt || 0);
      const expensesCount = Number(expRow?.cnt || 0);
      if (eventsCount > 0 || budgetsCount > 0 || expensesCount > 0) {
        const parts = [];
        if (eventsCount > 0) parts.push(`${eventsCount} event assignment(s)`);
        if (budgetsCount > 0) parts.push(`${budgetsCount} linked budget(s)`);
        if (expensesCount > 0) parts.push(`${expensesCount} linked expense(s)`);
        const reason = `Cannot delete passenger ${paxRows[0].passenger_code} (${paxRows[0].full_name}) because dependent records exist (${parts.join(", ")}). Remove event assignments and unlink or resolve associated financial records first.`;
        return res.status(409).json({
          error: reason,
          detail: reason,
          dependencies: {
            events: eventsCount,
            budgets: budgetsCount,
            expenses: expensesCount
          }
        });
      }
      const [result] = await db.execute("DELETE FROM passengers WHERE id = ?", [id]);
      if (result.affectedRows === 0) throw new HttpError(404, "Passenger not found.");
      return res.status(200).json({ deleted: true, id });
    } catch (err) {
      return handleRouteError(res, err);
    }
  });
  app.get("/api/events", async (req, res) => {
    try {
      const db = await getPool();
      const whereClauses = [];
      const params = [];
      const search = cleanOptionalStr(req.query.search, 120);
      if (search) {
        whereClauses.push("(event_name LIKE ? OR event_code LIKE ?)");
        const pattern = `%${search}%`;
        params.push(pattern, pattern);
      }
      const eventType = cleanOptionalStr(req.query.event_type, 60);
      if (eventType) {
        whereClauses.push("event_type = ?");
        params.push(eventType);
      }
      const travelType = cleanOptionalStr(req.query.travel_type, 20);
      if (travelType) {
        if (travelType !== "INDIVIDUAL" && travelType !== "GROUP") {
          throw new HttpError(422, "travel_type filter must be INDIVIDUAL or GROUP.");
        }
        whereClauses.push("travel_type = ?");
        params.push(travelType);
      }
      const statusFilter = cleanOptionalStr(req.query.status, 40);
      if (statusFilter) {
        whereClauses.push("status = ?");
        params.push(normalizeEventStatus(statusFilter));
      }
      const departureDate = cleanOptionalDate(req.query.departure_date, "departure_date");
      if (departureDate) {
        whereClauses.push("departure_date = ?");
        params.push(departureDate);
      }
      const SORT_COLUMNS = {
        departure_date: "departure_date",
        event_name: "event_name",
        event_code: "event_code",
        passenger_count: "passenger_count",
        status: "status",
        created_at: "created_at"
      };
      const sortByRaw = typeof req.query.sort_by === "string" ? req.query.sort_by : "departure_date";
      const sortColumn = SORT_COLUMNS[sortByRaw] || "departure_date";
      const sortDir = typeof req.query.sort_dir === "string" && req.query.sort_dir.toUpperCase() === "DESC" ? "DESC" : "ASC";
      const whereSql = whereClauses.length ? `WHERE ${whereClauses.join(" AND ")}` : "";
      const [rows] = await db.execute(
        `SELECT * FROM events ${whereSql} ORDER BY ${sortColumn} ${sortDir}, id DESC`,
        params
      );
      const enriched = await Promise.all(rows.map((row) => serializeEvent(db, row, false)));
      return res.status(200).json(enriched);
    } catch (err) {
      return handleRouteError(res, err);
    }
  });
  app.post("/api/events", async (req, res) => {
    try {
      const body = req.body || {};
      const travelTypeRaw = cleanOptionalStr(body.travel_type, 20) || "INDIVIDUAL";
      if (travelTypeRaw !== "INDIVIDUAL" && travelTypeRaw !== "GROUP") {
        throw new HttpError(422, "travel_type must be INDIVIDUAL or GROUP.");
      }
      const source_city = cleanRequiredStr(body.source_city, "source_city", 100);
      const destination_city = cleanRequiredStr(body.destination_city, "destination_city", 100);
      const departure_date = cleanRequiredDate(body.departure_date, "departure_date");
      const return_date = cleanOptionalDate(body.return_date, "return_date");
      if (return_date && return_date < departure_date) {
        throw new HttpError(422, "return_date cannot be earlier than departure_date.");
      }
      const event_type = cleanOptionalStr(body.event_type, 60) || (travelTypeRaw === "INDIVIDUAL" ? "Individual" : "Corporate");
      const organizer_name = cleanOptionalStr(body.organizer_name, 150);
      const description = cleanOptionalStr(body.description, 2e3);
      const status = normalizeEventStatus(body.status, "Planned");
      const singlePassengerPayload = body.passenger && typeof body.passenger === "object" ? validatePassengerPayload(body.passenger) : null;
      let event_name = cleanOptionalStr(body.event_name, 200);
      if (travelTypeRaw === "INDIVIDUAL") {
        if (!event_name) {
          event_name = singlePassengerPayload ? `${singlePassengerPayload.full_name} \u2014 ${source_city} to ${destination_city}`.slice(0, 200) : `Individual Trip \u2014 ${source_city} to ${destination_city}`.slice(0, 200);
        }
      } else if (!event_name) {
        throw new HttpError(422, "event_name is required for GROUP travel.");
      }
      const requestedCount = body.passenger_count !== void 0 ? Number(body.passenger_count) : 1;
      if (!Number.isInteger(requestedCount) || requestedCount < 1 || requestedCount > 500) {
        throw new HttpError(422, "passenger_count must be between 1 and 500.");
      }
      const existingPassengerId = parseOptionalPositiveId(body.passenger_id, "passenger_id");
      const existingPassengerIds = Array.isArray(body.passenger_ids) ? body.passenger_ids.map((item) => parsePositiveId(item, "passenger_ids")) : [];
      const newPassengersList = Array.isArray(body.passengers) ? body.passengers.map((item) => validatePassengerPayload(item || {})) : [];
      if (travelTypeRaw === "INDIVIDUAL") {
        const totalSelected = (existingPassengerId ? 1 : 0) + (singlePassengerPayload ? 1 : 0) + existingPassengerIds.length + newPassengersList.length;
        if (totalSelected > 1) {
          throw new HttpError(422, "An INDIVIDUAL event can only have one assigned passenger.");
        }
      }
      const db = await getPool();
      const conn = await db.getConnection();
      let createdEventId = 0;
      try {
        await conn.beginTransaction();
        const linkedIds = [];
        if (travelTypeRaw === "INDIVIDUAL") {
          const indivPid = existingPassengerId || existingPassengerIds[0] || null;
          const indivDraft = singlePassengerPayload || newPassengersList[0] || null;
          if (indivPid) {
            const [pRows] = await conn.execute("SELECT id FROM passengers WHERE id = ?", [
              indivPid
            ]);
            if (!pRows.length) throw new HttpError(404, "Selected passenger does not exist.");
            linkedIds.push(indivPid);
          } else if (indivDraft) {
            const createdPassenger = await insertPassengerInTx(conn, indivDraft);
            linkedIds.push(Number(createdPassenger.id));
          }
        } else {
          for (const pid of existingPassengerIds) {
            const [pRows] = await conn.execute("SELECT id FROM passengers WHERE id = ?", [pid]);
            if (!pRows.length) throw new HttpError(404, `Passenger ${pid} does not exist.`);
            if (!linkedIds.includes(pid)) linkedIds.push(pid);
          }
          for (const pPayload of newPassengersList) {
            const createdPassenger = await insertPassengerInTx(conn, pPayload);
            linkedIds.push(Number(createdPassenger.id));
          }
        }
        const effectiveCount = travelTypeRaw === "INDIVIDUAL" ? 1 : Math.max(requestedCount, linkedIds.length, 1);
        const tempEventCode = `TMP-${randomUUID().replace(/-/g, "").slice(0, 14)}`;
        const [insertRes] = await conn.execute(
          `INSERT INTO events
           (event_code, event_name, event_type, travel_type, organizer_name, source_city, destination_city, departure_date, return_date, passenger_count, description, status)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            tempEventCode,
            event_name,
            event_type,
            travelTypeRaw,
            organizer_name,
            source_city,
            destination_city,
            departure_date,
            return_date,
            effectiveCount,
            description,
            status
          ]
        );
        createdEventId = insertRes.insertId;
        const eventCode = `EVT${String(createdEventId).padStart(4, "0")}`;
        await conn.execute("UPDATE events SET event_code = ? WHERE id = ?", [eventCode, createdEventId]);
        for (const pid of linkedIds) {
          await conn.execute("INSERT INTO event_passengers (event_id, passenger_id) VALUES (?, ?)", [
            createdEventId,
            pid
          ]);
        }
        await conn.commit();
      } catch (err) {
        await conn.rollback();
        throw err;
      } finally {
        conn.release();
      }
      const [eventRows] = await db.execute("SELECT * FROM events WHERE id = ?", [createdEventId]);
      const serialized = await serializeEvent(db, eventRows[0], true);
      return res.status(201).json(serialized);
    } catch (err) {
      return handleRouteError(res, err);
    }
  });
  app.get("/api/events/:id", async (req, res) => {
    try {
      const id = parsePositiveId(req.params.id, "event_id");
      const db = await getPool();
      const [rows] = await db.execute("SELECT * FROM events WHERE id = ?", [id]);
      if (!rows.length) throw new HttpError(404, "Event not found.");
      return res.status(200).json(await serializeEvent(db, rows[0], true));
    } catch (err) {
      return handleRouteError(res, err);
    }
  });
  app.put("/api/events/:id", async (req, res) => {
    try {
      const id = parsePositiveId(req.params.id, "event_id");
      const body = req.body || {};
      const db = await getPool();
      const [rows] = await db.execute("SELECT * FROM events WHERE id = ?", [id]);
      if (!rows.length) throw new HttpError(404, "Event not found.");
      const current = rows[0];
      const departure_date = body.departure_date !== void 0 ? cleanRequiredDate(body.departure_date, "departure_date") : current.departure_date;
      const return_date = body.return_date !== void 0 ? cleanOptionalDate(body.return_date, "return_date") : current.return_date;
      if (return_date && return_date < departure_date) {
        throw new HttpError(422, "return_date cannot be earlier than departure_date.");
      }
      const next = {
        event_name: body.event_name !== void 0 ? cleanRequiredStr(body.event_name, "event_name", 200) : current.event_name,
        event_type: body.event_type !== void 0 ? cleanRequiredStr(body.event_type, "event_type", 60) : current.event_type,
        travel_type: body.travel_type !== void 0 ? cleanRequiredStr(body.travel_type, "travel_type", 20) : current.travel_type,
        organizer_name: body.organizer_name !== void 0 ? cleanOptionalStr(body.organizer_name, 150) : current.organizer_name,
        source_city: body.source_city !== void 0 ? cleanRequiredStr(body.source_city, "source_city", 100) : current.source_city,
        destination_city: body.destination_city !== void 0 ? cleanRequiredStr(body.destination_city, "destination_city", 100) : current.destination_city,
        departure_date,
        return_date,
        passenger_count: body.passenger_count !== void 0 ? parsePositiveId(body.passenger_count, "passenger_count") : current.passenger_count,
        description: body.description !== void 0 ? cleanOptionalStr(body.description, 2e3) : current.description,
        status: body.status !== void 0 ? normalizeEventStatus(body.status) : normalizeEventStatus(current.status, "Planned")
      };
      await db.execute(
        `UPDATE events
         SET event_name = ?, event_type = ?, travel_type = ?, organizer_name = ?, source_city = ?, destination_city = ?, departure_date = ?, return_date = ?, passenger_count = ?, description = ?, status = ?
         WHERE id = ?`,
        [
          next.event_name,
          next.event_type,
          next.travel_type,
          next.organizer_name,
          next.source_city,
          next.destination_city,
          next.departure_date,
          next.return_date,
          next.passenger_count,
          next.description,
          next.status,
          id
        ]
      );
      const [updated] = await db.execute("SELECT * FROM events WHERE id = ?", [id]);
      return res.status(200).json(await serializeEvent(db, updated[0], true));
    } catch (err) {
      return handleRouteError(res, err);
    }
  });
  app.delete("/api/events/:id", async (req, res) => {
    try {
      const id = parsePositiveId(req.params.id, "event_id");
      const db = await getPool();
      const [eventRows] = await db.execute(
        "SELECT id, event_code, event_name FROM events WHERE id = ?",
        [id]
      );
      if (!eventRows.length) throw new HttpError(404, "Event not found.");
      const [[paxRow]] = await db.execute(
        "SELECT COUNT(*) AS cnt FROM event_passengers WHERE event_id = ?",
        [id]
      );
      const [[bdgRow]] = await db.execute(
        "SELECT COUNT(*) AS cnt FROM budgets WHERE event_id = ?",
        [id]
      );
      const [[expRow]] = await db.execute(
        "SELECT COUNT(*) AS cnt FROM expenses WHERE event_id = ?",
        [id]
      );
      const passengersCount = Number(paxRow?.cnt || 0);
      const budgetsCount = Number(bdgRow?.cnt || 0);
      const expensesCount = Number(expRow?.cnt || 0);
      if (passengersCount > 0 || budgetsCount > 0 || expensesCount > 0) {
        const parts = [];
        if (passengersCount > 0) parts.push(`${passengersCount} assigned passenger(s)`);
        if (budgetsCount > 0) parts.push(`${budgetsCount} linked budget(s)`);
        if (expensesCount > 0) parts.push(`${expensesCount} linked expense(s)`);
        const reason = `Cannot delete event ${eventRows[0].event_code} because dependent records exist (${parts.join(", ")}). Remove assigned passengers and unlink or delete associated financial records first.`;
        return res.status(409).json({
          error: reason,
          detail: reason,
          dependencies: {
            passengers: passengersCount,
            budgets: budgetsCount,
            expenses: expensesCount
          }
        });
      }
      const [result] = await db.execute("DELETE FROM events WHERE id = ?", [id]);
      if (result.affectedRows === 0) throw new HttpError(404, "Event not found.");
      return res.status(200).json({ deleted: true, id });
    } catch (err) {
      return handleRouteError(res, err);
    }
  });
  app.get("/api/events/:id/passengers", async (req, res) => {
    try {
      const eventId = parsePositiveId(req.params.id, "event_id");
      const db = await getPool();
      const [eventRows] = await db.execute("SELECT id FROM events WHERE id = ?", [eventId]);
      if (!eventRows.length) throw new HttpError(404, "Event not found.");
      const [rows] = await db.execute(
        `SELECT p.*
         FROM passengers p
         INNER JOIN event_passengers ep ON ep.passenger_id = p.id
         WHERE ep.event_id = ?
         ORDER BY ep.id ASC`,
        [eventId]
      );
      return res.status(200).json(rows);
    } catch (err) {
      return handleRouteError(res, err);
    }
  });
  app.post("/api/events/:id/passengers", async (req, res) => {
    try {
      const eventId = parsePositiveId(req.params.id, "event_id");
      const body = req.body || {};
      const singleId = parseOptionalPositiveId(body.passenger_id, "passenger_id");
      const multiIds = Array.isArray(body.passenger_ids) ? body.passenger_ids.map((v) => parsePositiveId(v, "passenger_ids")) : [];
      const newPassenger = body.passenger && typeof body.passenger === "object" ? validatePassengerPayload(body.passenger) : null;
      if (!singleId && multiIds.length === 0 && !newPassenger) {
        throw new HttpError(422, "Provide passenger_id, passenger_ids, or a passenger payload.");
      }
      const targetIds = Array.from(/* @__PURE__ */ new Set([...singleId ? [singleId] : [], ...multiIds]));
      const db = await getPool();
      const conn = await db.getConnection();
      try {
        await conn.beginTransaction();
        const [eventRows] = await conn.execute(
          "SELECT id, travel_type FROM events WHERE id = ?",
          [eventId]
        );
        if (!eventRows.length) throw new HttpError(404, "Event not found.");
        if (eventRows[0].travel_type === "INDIVIDUAL") {
          const [[countRow]] = await conn.execute(
            "SELECT COUNT(*) AS cnt FROM event_passengers WHERE event_id = ?",
            [eventId]
          );
          const currentCount = Number(countRow?.cnt || 0);
          const addingCount = targetIds.length + (newPassenger ? 1 : 0);
          if (currentCount + addingCount > 1) {
            throw new HttpError(
              409,
              "Individual events can only have one assigned passenger. Remove the existing passenger before assigning another."
            );
          }
        }
        for (const pid of targetIds) {
          const [pRows] = await conn.execute(
            "SELECT id, passenger_code FROM passengers WHERE id = ?",
            [pid]
          );
          if (!pRows.length) throw new HttpError(404, `Passenger ${pid} not found.`);
          const [existingLink] = await conn.execute(
            "SELECT id FROM event_passengers WHERE event_id = ? AND passenger_id = ?",
            [eventId, pid]
          );
          if (existingLink.length) {
            throw new HttpError(
              409,
              `Passenger ${pRows[0].passenger_code} is already assigned to this event.`
            );
          }
          await conn.execute("INSERT INTO event_passengers (event_id, passenger_id) VALUES (?, ?)", [
            eventId,
            pid
          ]);
        }
        if (newPassenger) {
          const created = await insertPassengerInTx(conn, newPassenger);
          await conn.execute("INSERT INTO event_passengers (event_id, passenger_id) VALUES (?, ?)", [
            eventId,
            created.id
          ]);
        }
        await conn.commit();
      } catch (err) {
        await conn.rollback();
        throw err;
      } finally {
        conn.release();
      }
      const [updatedRows] = await db.execute(
        `SELECT p.*
         FROM passengers p
         INNER JOIN event_passengers ep ON ep.passenger_id = p.id
         WHERE ep.event_id = ?
         ORDER BY ep.id ASC`,
        [eventId]
      );
      return res.status(201).json(updatedRows);
    } catch (err) {
      return handleRouteError(res, err);
    }
  });
  app.delete("/api/events/:id/passengers/:passenger_id", async (req, res) => {
    try {
      const eventId = parsePositiveId(req.params.id, "event_id");
      const passengerId = parsePositiveId(req.params.passenger_id, "passenger_id");
      const db = await getPool();
      const [result] = await db.execute(
        "DELETE FROM event_passengers WHERE event_id = ? AND passenger_id = ?",
        [eventId, passengerId]
      );
      if (result.affectedRows === 0) {
        throw new HttpError(404, "Passenger assignment not found for this event.");
      }
      return res.status(200).json({ removed: true, event_id: eventId, passenger_id: passengerId });
    } catch (err) {
      return handleRouteError(res, err);
    }
  });
  function computeBudgetFinancials(allocatedRaw, spentRaw, expensesCountRaw) {
    const allocated = Math.round((Number(allocatedRaw) || 0) * 100) / 100;
    const actualExpenses = Math.round((Number(spentRaw) || 0) * 100) / 100;
    const expensesCount = Number(expensesCountRaw || 0);
    const remainingBalance = Math.round((allocated - actualExpenses) * 100) / 100;
    const utilizationPct = allocated > 0 ? Math.round(actualExpenses / allocated * 1e3) / 10 : actualExpenses > 0 ? null : 0;
    const isOverspent = actualExpenses > allocated;
    let alertLevel = "none";
    let status = "On Track";
    if (isOverspent) {
      alertLevel = "overspent";
      status = "Overspent";
    } else if (utilizationPct !== null && utilizationPct >= 90) {
      alertLevel = "critical_90";
      status = "Critical (90%+)";
    } else if (utilizationPct !== null && utilizationPct >= 75) {
      alertLevel = "warning_75";
      status = "Warning (75%+)";
    }
    return {
      allocated_amount: allocated,
      actual_expenses: actualExpenses,
      expenses_count: expensesCount,
      remaining_balance: remainingBalance,
      utilization_pct: utilizationPct,
      is_overspent: isOverspent,
      alert_level: alertLevel,
      status
    };
  }
  function formatBudgetSummaryRow(r) {
    const financials = computeBudgetFinancials(
      r.allocated_amount,
      r.actual_expenses,
      r.expenses_count
    );
    return {
      id: Number(r.id),
      budget_code: `BDG${String(r.id).padStart(4, "0")}`,
      budget_name: r.budget_name,
      budget_type: r.budget_type,
      event_id: r.event_id ? Number(r.event_id) : null,
      passenger_id: r.passenger_id ? Number(r.passenger_id) : null,
      currency: r.currency || "INR",
      created_at: r.created_at,
      updated_at: r.updated_at,
      event_code: r.event_code || null,
      event_name: r.event_name || null,
      event_travel_type: r.event_travel_type || null,
      event_status: r.event_status || null,
      source_city: r.source_city || null,
      destination_city: r.destination_city || null,
      departure_date: r.departure_date || null,
      passenger_code: r.passenger_code || null,
      passenger_name: r.passenger_name || null,
      passenger_email: r.passenger_email || null,
      ...financials
    };
  }
  async function fetchSerializedBudgetById(db, budgetId, includeExpenses = false) {
    const [rows] = await db.execute(
      `SELECT b.*,
              e.event_code,
              e.event_name,
              e.travel_type AS event_travel_type,
              e.status AS event_status,
              e.source_city,
              e.destination_city,
              e.departure_date,
              p.passenger_code,
              p.full_name AS passenger_name,
              p.email AS passenger_email,
              COALESCE(ex.actual_expenses, 0) AS actual_expenses,
              COALESCE(ex.expenses_count, 0) AS expenses_count
       FROM budgets b
       LEFT JOIN events e ON e.id = b.event_id
       LEFT JOIN passengers p ON p.id = b.passenger_id
       LEFT JOIN (
         SELECT budget_id,
                COALESCE(SUM(amount), 0) AS actual_expenses,
                COUNT(*) AS expenses_count
         FROM expenses
         WHERE budget_id IS NOT NULL
         GROUP BY budget_id
       ) ex ON ex.budget_id = b.id
       WHERE b.id = ?`,
      [budgetId]
    );
    if (!rows.length) return null;
    const summary = formatBudgetSummaryRow(rows[0]);
    if (!includeExpenses) return summary;
    const [expenseRows] = await db.execute(
      `SELECT ex.*,
              e.event_code,
              e.event_name,
              p.passenger_code,
              p.full_name AS passenger_name
       FROM expenses ex
       LEFT JOIN events e ON e.id = ex.event_id
       LEFT JOIN passengers p ON p.id = ex.passenger_id
       WHERE ex.budget_id = ?
       ORDER BY ex.expense_date DESC, ex.id DESC`,
      [budgetId]
    );
    const expenses = expenseRows.map((ex) => ({
      ...ex,
      id: Number(ex.id),
      budget_id: ex.budget_id ? Number(ex.budget_id) : null,
      event_id: ex.event_id ? Number(ex.event_id) : null,
      passenger_id: ex.passenger_id ? Number(ex.passenger_id) : null,
      category: String(ex.category || "Other"),
      amount: Number(ex.amount)
    }));
    const categoryTotals = /* @__PURE__ */ new Map();
    expenses.forEach((ex) => {
      categoryTotals.set(ex.category, (categoryTotals.get(ex.category) || 0) + ex.amount);
    });
    const category_breakdown = Array.from(categoryTotals.entries()).map(([category, total]) => ({
      category,
      total: Math.round(total * 100) / 100
    })).sort((a, b) => b.total - a.total);
    return {
      ...summary,
      expenses,
      category_breakdown
    };
  }
  app.get("/api/budgets", async (req, res) => {
    try {
      const db = await getPool();
      const whereClauses = [];
      const params = [];
      const search = cleanOptionalStr(req.query.search, 120);
      if (search) {
        whereClauses.push(
          "(b.budget_name LIKE ? OR CONCAT('BDG', LPAD(b.id, 4, '0')) LIKE ? OR e.event_name LIKE ? OR e.event_code LIKE ? OR p.full_name LIKE ? OR p.passenger_code LIKE ?)"
        );
        const pattern = `%${search}%`;
        params.push(pattern, pattern, pattern, pattern, pattern, pattern);
      }
      const budgetType = cleanOptionalStr(req.query.budget_type, 20);
      if (budgetType) {
        if (budgetType !== "INDIVIDUAL" && budgetType !== "EVENT") {
          throw new HttpError(422, "budget_type filter must be INDIVIDUAL or EVENT.");
        }
        whereClauses.push("b.budget_type = ?");
        params.push(budgetType);
      }
      const eventIdFilter = parseOptionalPositiveId(req.query.event_id, "event_id");
      if (eventIdFilter) {
        whereClauses.push("b.event_id = ?");
        params.push(eventIdFilter);
      }
      const passengerIdFilter = parseOptionalPositiveId(req.query.passenger_id, "passenger_id");
      if (passengerIdFilter) {
        whereClauses.push("b.passenger_id = ?");
        params.push(passengerIdFilter);
      }
      const statusFilter = cleanOptionalStr(req.query.status, 30);
      const SORT_COLUMNS = {
        created_at: "b.created_at",
        id: "b.id",
        budget_name: "b.budget_name",
        budget_type: "b.budget_type",
        allocated_amount: "b.allocated_amount",
        actual_expenses: "COALESCE(ex.actual_expenses, 0)",
        remaining_balance: "(b.allocated_amount - COALESCE(ex.actual_expenses, 0))",
        utilization_pct: "CASE WHEN b.allocated_amount > 0 THEN (COALESCE(ex.actual_expenses, 0) / b.allocated_amount) ELSE 0 END"
      };
      const sortByRaw = typeof req.query.sort_by === "string" ? req.query.sort_by : "created_at";
      const sortColumn = Object.prototype.hasOwnProperty.call(SORT_COLUMNS, sortByRaw) ? SORT_COLUMNS[sortByRaw] : "b.created_at";
      const sortDir = typeof req.query.sort_dir === "string" && req.query.sort_dir.toUpperCase() === "ASC" ? "ASC" : "DESC";
      const whereSql = whereClauses.length ? `WHERE ${whereClauses.join(" AND ")}` : "";
      const [rows] = await db.execute(
        `SELECT b.*,
                e.event_code,
                e.event_name,
                e.travel_type AS event_travel_type,
                e.status AS event_status,
                e.source_city,
                e.destination_city,
                e.departure_date,
                p.passenger_code,
                p.full_name AS passenger_name,
                p.email AS passenger_email,
                COALESCE(ex.actual_expenses, 0) AS actual_expenses,
                COALESCE(ex.expenses_count, 0) AS expenses_count
         FROM budgets b
         LEFT JOIN events e ON e.id = b.event_id
         LEFT JOIN passengers p ON p.id = b.passenger_id
         LEFT JOIN (
           SELECT budget_id,
                  COALESCE(SUM(amount), 0) AS actual_expenses,
                  COUNT(*) AS expenses_count
           FROM expenses
           WHERE budget_id IS NOT NULL
           GROUP BY budget_id
         ) ex ON ex.budget_id = b.id
         ${whereSql}
         ORDER BY ${sortColumn} ${sortDir}, b.id DESC`,
        params
      );
      let serialized = rows.map(formatBudgetSummaryRow);
      if (statusFilter) {
        switch (statusFilter) {
          case "none":
          case "healthy":
            serialized = serialized.filter((b) => b.alert_level === "none");
            break;
          case "warning_75":
            serialized = serialized.filter((b) => b.alert_level === "warning_75");
            break;
          case "critical_90":
            serialized = serialized.filter((b) => b.alert_level === "critical_90");
            break;
          case "overspent":
            serialized = serialized.filter((b) => b.alert_level === "overspent");
            break;
          case "at_risk":
            serialized = serialized.filter((b) => b.alert_level !== "none");
            break;
          default:
            throw new HttpError(
              422,
              "Invalid status filter. Allowed values: healthy, warning_75, critical_90, overspent, at_risk."
            );
        }
      }
      return res.status(200).json(serialized);
    } catch (err) {
      return handleRouteError(res, err);
    }
  });
  app.get("/api/budgets/:id", async (req, res) => {
    try {
      const id = parsePositiveId(req.params.id, "budget_id");
      const db = await getPool();
      const serialized = await fetchSerializedBudgetById(db, id, true);
      if (!serialized) throw new HttpError(404, "Budget not found.");
      return res.status(200).json(serialized);
    } catch (err) {
      return handleRouteError(res, err);
    }
  });
  app.post("/api/budgets", async (req, res) => {
    try {
      const body = req.body || {};
      const budget_name = cleanRequiredStr(body.budget_name, "budget_name", 200);
      if (budget_name.length < 2) {
        throw new HttpError(422, "budget_name must be at least 2 characters.");
      }
      const budget_type = cleanRequiredStr(body.budget_type, "budget_type", 20);
      if (budget_type !== "INDIVIDUAL" && budget_type !== "EVENT") {
        throw new HttpError(422, "budget_type must be INDIVIDUAL or EVENT.");
      }
      const event_id = parseOptionalPositiveId(body.event_id, "event_id");
      const passenger_id = parseOptionalPositiveId(body.passenger_id, "passenger_id");
      if (budget_type === "EVENT") {
        if (!event_id) {
          throw new HttpError(422, "An existing event must be selected for an EVENT budget.");
        }
        if (passenger_id) {
          throw new HttpError(422, "EVENT budgets cannot also specify passenger_id.");
        }
      } else {
        if (!passenger_id) {
          throw new HttpError(422, "An existing passenger must be selected for an INDIVIDUAL budget.");
        }
        if (event_id) {
          throw new HttpError(422, "INDIVIDUAL budgets cannot also specify event_id.");
        }
      }
      const amountNum = Number(body.allocated_amount);
      if (!Number.isFinite(amountNum) || amountNum <= 0 || amountNum > 99999999999e-2) {
        throw new HttpError(
          422,
          "allocated_amount must be greater than 0 and at most \u20B999,99,99,999.99."
        );
      }
      const allocated_amount = amountNum.toFixed(2);
      const currency = (cleanOptionalStr(body.currency, 10) || "INR").toUpperCase();
      if (currency !== "INR") {
        throw new HttpError(422, "SKYBUDGET budgets must use INR currency.");
      }
      const db = await getPool();
      if (event_id) {
        const [eRows] = await db.execute("SELECT id FROM events WHERE id = ?", [event_id]);
        if (!eRows.length) throw new HttpError(404, `Event ${event_id} not found.`);
      }
      if (passenger_id) {
        const [pRows] = await db.execute("SELECT id FROM passengers WHERE id = ?", [passenger_id]);
        if (!pRows.length) throw new HttpError(404, `Passenger ${passenger_id} not found.`);
      }
      const [resInsert] = await db.execute(
        `INSERT INTO budgets (budget_name, budget_type, event_id, passenger_id, allocated_amount, currency)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [budget_name, budget_type, event_id, passenger_id, allocated_amount, currency]
      );
      const created = await fetchSerializedBudgetById(db, resInsert.insertId, true);
      return res.status(201).json(created);
    } catch (err) {
      return handleRouteError(res, err);
    }
  });
  app.put("/api/budgets/:id", async (req, res) => {
    try {
      const id = parsePositiveId(req.params.id, "budget_id");
      const body = req.body || {};
      const db = await getPool();
      const [rows] = await db.execute("SELECT * FROM budgets WHERE id = ?", [id]);
      if (!rows.length) throw new HttpError(404, "Budget not found.");
      const current = rows[0];
      if (body.budget_type !== void 0) {
        const requestedType = cleanRequiredStr(body.budget_type, "budget_type", 20);
        if (requestedType !== current.budget_type) {
          throw new HttpError(
            409,
            "Budget ownership cannot be silently changed. Create a new budget to assign a different type."
          );
        }
      }
      if (body.event_id !== void 0) {
        const requestedEventId = parseOptionalPositiveId(body.event_id, "event_id");
        const currentEventId = current.event_id ? Number(current.event_id) : null;
        if (requestedEventId !== currentEventId) {
          throw new HttpError(
            409,
            "Associated event ownership cannot be changed after budget creation."
          );
        }
      }
      if (body.passenger_id !== void 0) {
        const requestedPassengerId = parseOptionalPositiveId(body.passenger_id, "passenger_id");
        const currentPassengerId = current.passenger_id ? Number(current.passenger_id) : null;
        if (requestedPassengerId !== currentPassengerId) {
          throw new HttpError(
            409,
            "Associated passenger ownership cannot be changed after budget creation."
          );
        }
      }
      const budget_name = body.budget_name !== void 0 ? cleanRequiredStr(body.budget_name, "budget_name", 200) : current.budget_name;
      if (budget_name.length < 2) {
        throw new HttpError(422, "budget_name must be at least 2 characters.");
      }
      let allocated_amount = Number(current.allocated_amount).toFixed(2);
      if (body.allocated_amount !== void 0) {
        const amountNum = Number(body.allocated_amount);
        if (!Number.isFinite(amountNum) || amountNum <= 0 || amountNum > 99999999999e-2) {
          throw new HttpError(
            422,
            "allocated_amount must be greater than 0 and at most \u20B999,99,99,999.99."
          );
        }
        allocated_amount = amountNum.toFixed(2);
      }
      const currency = body.currency !== void 0 ? (cleanOptionalStr(body.currency, 10) || "INR").toUpperCase() : current.currency;
      if (currency !== "INR") {
        throw new HttpError(422, "SKYBUDGET budgets must use INR currency.");
      }
      await db.execute(
        `UPDATE budgets
         SET budget_name = ?, allocated_amount = ?, currency = ?
         WHERE id = ?`,
        [budget_name, allocated_amount, currency, id]
      );
      const updated = await fetchSerializedBudgetById(db, id, true);
      return res.status(200).json(updated);
    } catch (err) {
      return handleRouteError(res, err);
    }
  });
  app.delete("/api/budgets/:id", async (req, res) => {
    try {
      const id = parsePositiveId(req.params.id, "budget_id");
      const db = await getPool();
      const [budgetRows] = await db.execute(
        "SELECT id, budget_name FROM budgets WHERE id = ?",
        [id]
      );
      if (!budgetRows.length) throw new HttpError(404, "Budget not found.");
      const [[expRow]] = await db.execute(
        "SELECT COUNT(*) AS cnt, COALESCE(SUM(amount), 0) AS total_amount FROM expenses WHERE budget_id = ?",
        [id]
      );
      const expensesCount = Number(expRow?.cnt || 0);
      const expensesTotal = Number(expRow?.total_amount || 0);
      if (expensesCount > 0) {
        const budgetCode = `BDG${String(id).padStart(4, "0")}`;
        const reason = `Cannot delete budget ${budgetCode} (${budgetRows[0].budget_name}) because ${expensesCount} associated expense record(s) (\u20B9${expensesTotal.toLocaleString("en-IN")}) would be orphaned. Reassign or remove those expenses first.`;
        return res.status(409).json({
          error: reason,
          detail: reason,
          dependencies: {
            expenses: expensesCount,
            total_amount: expensesTotal
          }
        });
      }
      const [result] = await db.execute("DELETE FROM budgets WHERE id = ?", [id]);
      if (result.affectedRows === 0) throw new HttpError(404, "Budget not found.");
      return res.status(200).json({ deleted: true, id });
    } catch (err) {
      return handleRouteError(res, err);
    }
  });
  function validateCalendarDateStrict(val, field) {
    const iso = cleanRequiredDate(val, field);
    const parsed = /* @__PURE__ */ new Date(`${iso}T00:00:00Z`);
    if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== iso) {
      throw new HttpError(422, `${field} must be a valid calendar date (YYYY-MM-DD).`);
    }
    if (iso < "1900-01-01" || iso > "2100-12-31") {
      throw new HttpError(422, `${field} must be between 1900-01-01 and 2100-12-31.`);
    }
    return iso;
  }
  function validateExpenseAmountStrict(raw) {
    const num = Number(raw);
    if (!Number.isFinite(num) || num <= 0 || num > 99999999999e-2) {
      throw new HttpError(422, "amount must be greater than 0 and at most \u20B999,99,99,999.99.");
    }
    return num.toFixed(2);
  }
  function formatExpenseRow(r) {
    return {
      ...r,
      id: Number(r.id),
      expense_code: `EXP${String(r.id).padStart(4, "0")}`,
      budget_id: r.budget_id ? Number(r.budget_id) : null,
      event_id: r.event_id ? Number(r.event_id) : null,
      passenger_id: r.passenger_id ? Number(r.passenger_id) : null,
      category: String(r.category || "Other"),
      description: String(r.description || ""),
      amount: Number(r.amount),
      expense_date: String(r.expense_date || "").slice(0, 10),
      budget_name: r.budget_name || null,
      budget_type: r.budget_type || null,
      budget_allocated_amount: r.budget_allocated_amount !== null && r.budget_allocated_amount !== void 0 ? Number(r.budget_allocated_amount) : null,
      event_code: r.event_code || null,
      event_name: r.event_name || null,
      passenger_code: r.passenger_code || null,
      passenger_name: r.passenger_name || null
    };
  }
  async function fetchSerializedExpenseById(db, expenseId) {
    const [rows] = await db.execute(
      `SELECT ex.*,
              b.budget_name,
              b.budget_type,
              b.allocated_amount AS budget_allocated_amount,
              e.event_code,
              e.event_name,
              p.passenger_code,
              p.full_name AS passenger_name
       FROM expenses ex
       LEFT JOIN budgets b ON b.id = ex.budget_id
       LEFT JOIN events e ON e.id = ex.event_id
       LEFT JOIN passengers p ON p.id = ex.passenger_id
       WHERE ex.id = ?`,
      [expenseId]
    );
    if (!rows.length) return null;
    const formatted = formatExpenseRow(rows[0]);
    const budget_summary = formatted.budget_id ? await fetchSerializedBudgetById(db, formatted.budget_id, false) : null;
    return {
      ...formatted,
      budget_summary
    };
  }
  async function fetchAffectedBudgets(db, budgetIds) {
    const uniqueIds = Array.from(
      new Set(budgetIds.filter((id) => typeof id === "number" && id > 0))
    );
    if (!uniqueIds.length) return [];
    const results = await Promise.all(
      uniqueIds.map((bid) => fetchSerializedBudgetById(db, bid, false))
    );
    return results.filter(Boolean);
  }
  app.get("/api/expenses", async (req, res) => {
    try {
      const db = await getPool();
      const whereClauses = [];
      const params = [];
      const search = cleanOptionalStr(req.query.search, 120);
      if (search) {
        whereClauses.push(
          "(ex.description LIKE ? OR ex.category LIKE ? OR CONCAT('EXP', LPAD(ex.id, 4, '0')) LIKE ? OR b.budget_name LIKE ? OR e.event_name LIKE ? OR e.event_code LIKE ? OR p.full_name LIKE ? OR p.passenger_code LIKE ?)"
        );
        const pattern = `%${search}%`;
        params.push(pattern, pattern, pattern, pattern, pattern, pattern, pattern, pattern);
      }
      const categoryFilter = cleanOptionalStr(req.query.category, 80);
      if (categoryFilter) {
        whereClauses.push("ex.category = ?");
        params.push(categoryFilter);
      }
      const dateFrom = cleanOptionalDate(req.query.date_from, "date_from");
      const dateTo = cleanOptionalDate(req.query.date_to, "date_to");
      if (dateFrom && dateTo && dateFrom > dateTo) {
        throw new HttpError(422, "date_from cannot be later than date_to.");
      }
      if (dateFrom) {
        whereClauses.push("ex.expense_date >= ?");
        params.push(dateFrom);
      }
      if (dateTo) {
        whereClauses.push("ex.expense_date <= ?");
        params.push(dateTo);
      }
      const budgetFilterRaw = cleanOptionalStr(req.query.budget_id, 20);
      if (budgetFilterRaw) {
        if (budgetFilterRaw === "NONE") {
          whereClauses.push("ex.budget_id IS NULL");
        } else {
          whereClauses.push("ex.budget_id = ?");
          params.push(parsePositiveId(budgetFilterRaw, "budget_id"));
        }
      }
      const eventFilterRaw = cleanOptionalStr(req.query.event_id, 20);
      if (eventFilterRaw) {
        if (eventFilterRaw === "NONE") {
          whereClauses.push("ex.event_id IS NULL");
        } else {
          whereClauses.push("ex.event_id = ?");
          params.push(parsePositiveId(eventFilterRaw, "event_id"));
        }
      }
      const passengerFilterRaw = cleanOptionalStr(req.query.passenger_id, 20);
      if (passengerFilterRaw) {
        if (passengerFilterRaw === "NONE") {
          whereClauses.push("ex.passenger_id IS NULL");
        } else {
          whereClauses.push("ex.passenger_id = ?");
          params.push(parsePositiveId(passengerFilterRaw, "passenger_id"));
        }
      }
      const EXPENSE_SORT_COLUMNS = {
        expense_date: "ex.expense_date",
        amount: "ex.amount",
        category: "ex.category",
        created_at: "ex.created_at",
        id: "ex.id"
      };
      const sortByRaw = typeof req.query.sort_by === "string" ? req.query.sort_by : "expense_date";
      const sortColumn = Object.prototype.hasOwnProperty.call(EXPENSE_SORT_COLUMNS, sortByRaw) ? EXPENSE_SORT_COLUMNS[sortByRaw] : "ex.expense_date";
      const sortDir = typeof req.query.sort_dir === "string" && req.query.sort_dir.toUpperCase() === "ASC" ? "ASC" : "DESC";
      const whereSql = whereClauses.length ? `WHERE ${whereClauses.join(" AND ")}` : "";
      const [rows] = await db.execute(
        `SELECT ex.*,
                b.budget_name,
                b.budget_type,
                b.allocated_amount AS budget_allocated_amount,
                e.event_code,
                e.event_name,
                p.passenger_code,
                p.full_name AS passenger_name
         FROM expenses ex
         LEFT JOIN budgets b ON b.id = ex.budget_id
         LEFT JOIN events e ON e.id = ex.event_id
         LEFT JOIN passengers p ON p.id = ex.passenger_id
         ${whereSql}
         ORDER BY ${sortColumn} ${sortDir}, ex.id DESC`,
        params
      );
      return res.status(200).json(rows.map(formatExpenseRow));
    } catch (err) {
      return handleRouteError(res, err);
    }
  });
  app.get("/api/expenses/:id", async (req, res) => {
    try {
      const id = parsePositiveId(req.params.id, "expense_id");
      const db = await getPool();
      const serialized = await fetchSerializedExpenseById(db, id);
      if (!serialized) throw new HttpError(404, "Expense not found.");
      return res.status(200).json(serialized);
    } catch (err) {
      return handleRouteError(res, err);
    }
  });
  app.post("/api/expenses", async (req, res) => {
    try {
      const body = req.body || {};
      const budget_id = parseOptionalPositiveId(body.budget_id, "budget_id");
      const event_id = parseOptionalPositiveId(body.event_id, "event_id");
      const passenger_id = parseOptionalPositiveId(body.passenger_id, "passenger_id");
      const category = cleanRequiredStr(body.category, "category", 80);
      const description = cleanRequiredStr(body.description, "description", 500);
      if (description.length < 2) {
        throw new HttpError(422, "description must be at least 2 characters.");
      }
      const amount = validateExpenseAmountStrict(body.amount);
      const expense_date = validateCalendarDateStrict(body.expense_date, "expense_date");
      const db = await getPool();
      if (budget_id) {
        const [bRows] = await db.execute("SELECT id FROM budgets WHERE id = ?", [budget_id]);
        if (!bRows.length) throw new HttpError(404, `Budget ${budget_id} not found.`);
      }
      if (event_id) {
        const [eRows] = await db.execute("SELECT id FROM events WHERE id = ?", [event_id]);
        if (!eRows.length) throw new HttpError(404, `Event ${event_id} not found.`);
      }
      if (passenger_id) {
        const [pRows] = await db.execute("SELECT id FROM passengers WHERE id = ?", [passenger_id]);
        if (!pRows.length) throw new HttpError(404, `Passenger ${passenger_id} not found.`);
      }
      const [resInsert] = await db.execute(
        `INSERT INTO expenses (budget_id, event_id, passenger_id, category, description, amount, expense_date)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [budget_id, event_id, passenger_id, category, description, amount, expense_date]
      );
      const created = await fetchSerializedExpenseById(db, resInsert.insertId);
      const updated_budgets = await fetchAffectedBudgets(db, [budget_id]);
      return res.status(201).json({
        ...created,
        updated_budgets
      });
    } catch (err) {
      return handleRouteError(res, err);
    }
  });
  app.put("/api/expenses/:id", async (req, res) => {
    try {
      const id = parsePositiveId(req.params.id, "expense_id");
      const body = req.body || {};
      const db = await getPool();
      const [rows] = await db.execute("SELECT * FROM expenses WHERE id = ?", [id]);
      if (!rows.length) throw new HttpError(404, "Expense not found.");
      const current = rows[0];
      const previousBudgetId = current.budget_id ? Number(current.budget_id) : null;
      const budget_id = body.budget_id !== void 0 ? parseOptionalPositiveId(body.budget_id, "budget_id") : previousBudgetId;
      const event_id = body.event_id !== void 0 ? parseOptionalPositiveId(body.event_id, "event_id") : current.event_id ? Number(current.event_id) : null;
      const passenger_id = body.passenger_id !== void 0 ? parseOptionalPositiveId(body.passenger_id, "passenger_id") : current.passenger_id ? Number(current.passenger_id) : null;
      if (budget_id) {
        const [bRows] = await db.execute("SELECT id FROM budgets WHERE id = ?", [budget_id]);
        if (!bRows.length) throw new HttpError(404, `Budget ${budget_id} not found.`);
      }
      if (event_id) {
        const [eRows] = await db.execute("SELECT id FROM events WHERE id = ?", [event_id]);
        if (!eRows.length) throw new HttpError(404, `Event ${event_id} not found.`);
      }
      if (passenger_id) {
        const [pRows] = await db.execute("SELECT id FROM passengers WHERE id = ?", [passenger_id]);
        if (!pRows.length) throw new HttpError(404, `Passenger ${passenger_id} not found.`);
      }
      const category = body.category !== void 0 ? cleanRequiredStr(body.category, "category", 80) : current.category;
      const description = body.description !== void 0 ? cleanRequiredStr(body.description, "description", 500) : current.description;
      if (description.length < 2) {
        throw new HttpError(422, "description must be at least 2 characters.");
      }
      const amount = body.amount !== void 0 ? validateExpenseAmountStrict(body.amount) : Number(current.amount).toFixed(2);
      const expense_date = body.expense_date !== void 0 ? validateCalendarDateStrict(body.expense_date, "expense_date") : String(current.expense_date).slice(0, 10);
      await db.execute(
        `UPDATE expenses
         SET budget_id = ?, event_id = ?, passenger_id = ?, category = ?, description = ?, amount = ?, expense_date = ?
         WHERE id = ?`,
        [budget_id, event_id, passenger_id, category, description, amount, expense_date, id]
      );
      const updated = await fetchSerializedExpenseById(db, id);
      const updated_budgets = await fetchAffectedBudgets(db, [previousBudgetId, budget_id]);
      return res.status(200).json({
        ...updated,
        updated_budgets
      });
    } catch (err) {
      return handleRouteError(res, err);
    }
  });
  app.delete("/api/expenses/:id", async (req, res) => {
    try {
      const id = parsePositiveId(req.params.id, "expense_id");
      const db = await getPool();
      const [rows] = await db.execute(
        "SELECT id, budget_id FROM expenses WHERE id = ?",
        [id]
      );
      if (!rows.length) throw new HttpError(404, "Expense not found.");
      const linkedBudgetId = rows[0].budget_id ? Number(rows[0].budget_id) : null;
      const [result] = await db.execute("DELETE FROM expenses WHERE id = ?", [id]);
      if (result.affectedRows === 0) throw new HttpError(404, "Expense not found.");
      const updated_budgets = await fetchAffectedBudgets(db, [linkedBudgetId]);
      return res.status(200).json({ deleted: true, id, updated_budgets });
    } catch (err) {
      return handleRouteError(res, err);
    }
  });
}

// server.ts
var __filename = fileURLToPath(import.meta.url);
var __dirname = path.dirname(__filename);
var DEFAULT_CATBOOST_BASE_URL = "https://air-fare-predictor-catboost-7000.onrender.com";
var UPSTREAM_TIMEOUT_MS = 45e3;
var VALID_AIRLINES = /* @__PURE__ */ new Set(["SpiceJet", "AirAsia", "Vistara", "GO_FIRST", "Indigo", "Air_India"]);
var VALID_CITIES = /* @__PURE__ */ new Set(["Delhi", "Mumbai", "Bangalore", "Kolkata", "Hyderabad", "Chennai"]);
var VALID_TIMES = /* @__PURE__ */ new Set(["Early_Morning", "Morning", "Afternoon", "Evening", "Night", "Late_Night"]);
var VALID_STOPS = /* @__PURE__ */ new Set(["zero", "one", "two_or_more"]);
var VALID_CLASSES = /* @__PURE__ */ new Set(["Economy", "Business"]);
function getCatBoostBaseUrl() {
  const raw = (process.env.CATBOOST_ML_API_BASE_URL || DEFAULT_CATBOOST_BASE_URL).trim();
  const normalized = (raw || DEFAULT_CATBOOST_BASE_URL).replace(/\/+$/, "");
  try {
    const parsed = new URL(normalized);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return normalized;
    }
  } catch {
  }
  return DEFAULT_CATBOOST_BASE_URL;
}
function getFastApiBackendUrl() {
  const raw = (process.env.FASTAPI_BACKEND_URL || "").trim();
  if (!raw) return null;
  const normalized = raw.replace(/\/+$/, "");
  try {
    const parsed = new URL(normalized);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return normalized;
    }
  } catch {
  }
  return null;
}
function validateCatBoostPredictPayload(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { error: "Request body must be a valid JSON object." };
  }
  const input = body;
  const airline = typeof input.airline === "string" ? input.airline.trim() : "";
  const flight = typeof input.flight === "string" ? input.flight.trim() : "";
  const source_city = typeof input.source_city === "string" ? input.source_city.trim() : "";
  const departure_time = typeof input.departure_time === "string" ? input.departure_time.trim() : "";
  const stops = typeof input.stops === "string" ? input.stops.trim() : "";
  const arrival_time = typeof input.arrival_time === "string" ? input.arrival_time.trim() : "";
  const destination_city = typeof input.destination_city === "string" ? input.destination_city.trim() : "";
  const travelClass = typeof input.class === "string" ? input.class.trim() : "";
  const duration = Number(input.duration);
  const daysLeftRaw = Number(input.days_left);
  if (!VALID_AIRLINES.has(airline)) {
    return { error: `Invalid airline "${airline}". Allowed values: ${Array.from(VALID_AIRLINES).join(", ")}.` };
  }
  if (!flight || flight.length > 32) {
    return { error: "Flight number is required and must be a non-empty string (max 32 characters)." };
  }
  if (!VALID_CITIES.has(source_city)) {
    return { error: `Invalid source_city "${source_city}". Allowed values: ${Array.from(VALID_CITIES).join(", ")}.` };
  }
  if (!VALID_CITIES.has(destination_city)) {
    return { error: `Invalid destination_city "${destination_city}". Allowed values: ${Array.from(VALID_CITIES).join(", ")}.` };
  }
  if (source_city === destination_city) {
    return { error: "Source city and destination city must be different." };
  }
  if (!VALID_TIMES.has(departure_time)) {
    return { error: `Invalid departure_time "${departure_time}". Allowed values: ${Array.from(VALID_TIMES).join(", ")}.` };
  }
  if (!VALID_TIMES.has(arrival_time)) {
    return { error: `Invalid arrival_time "${arrival_time}". Allowed values: ${Array.from(VALID_TIMES).join(", ")}.` };
  }
  if (!VALID_STOPS.has(stops)) {
    return { error: `Invalid stops "${stops}". Allowed values: ${Array.from(VALID_STOPS).join(", ")}.` };
  }
  if (!VALID_CLASSES.has(travelClass)) {
    return { error: `Invalid class "${travelClass}". Allowed values: ${Array.from(VALID_CLASSES).join(", ")}.` };
  }
  if (!Number.isFinite(duration) || duration <= 0 || duration > 48) {
    return { error: "Flight duration must be a number greater than 0 and at most 48 hours." };
  }
  if (!Number.isInteger(daysLeftRaw) || daysLeftRaw < 1 || daysLeftRaw > 49) {
    return { error: "Days left before departure must be a whole number between 1 and 49." };
  }
  return {
    data: {
      airline,
      flight,
      source_city,
      departure_time,
      stops,
      arrival_time,
      destination_city,
      class: travelClass,
      duration,
      days_left: daysLeftRaw
    }
  };
}
async function fetchWithTimeout(url, init = {}, timeoutMs = UPSTREAM_TIMEOUT_MS) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}
async function parseJsonSafe(response) {
  const rawText = await response.text();
  if (!rawText) {
    return { json: null, rawText: "", parseError: true };
  }
  try {
    return { json: JSON.parse(rawText), rawText, parseError: false };
  } catch {
    return { json: null, rawText, parseError: true };
  }
}
async function handleCatBoostHealth(_req, res) {
  const fastApiUrl = getFastApiBackendUrl();
  const targetUrl = fastApiUrl ? `${fastApiUrl}/api/fare/health` : `${getCatBoostBaseUrl()}/health`;
  try {
    const response = await fetchWithTimeout(targetUrl, {
      method: "GET",
      headers: { Accept: "application/json" }
    });
    const parsed = await parseJsonSafe(response);
    if (!response.ok) {
      console.error(`[CatBoost Health] Upstream HTTP ${response.status}`);
      return res.status(response.status >= 500 ? 502 : response.status).json({
        backend_status: "ok",
        status: "unavailable",
        connected: false,
        model_loaded: false,
        error: parsed.json?.detail || parsed.json?.error || `Upstream health endpoint returned HTTP ${response.status}.`
      });
    }
    if (parsed.parseError || !parsed.json || typeof parsed.json !== "object") {
      console.error("[CatBoost Health] Malformed JSON from upstream");
      return res.status(502).json({
        backend_status: "ok",
        status: "unavailable",
        connected: false,
        model_loaded: false,
        error: "Malformed JSON received from CatBoost health endpoint."
      });
    }
    const upstream = fastApiUrl && parsed.json.upstream ? parsed.json.upstream : parsed.json;
    const isHealthy = upstream.status === "healthy" && upstream.model_loaded === true;
    if (!isHealthy) {
      return res.status(503).json({
        backend_status: "ok",
        status: "unavailable",
        connected: false,
        model_loaded: Boolean(upstream.model_loaded),
        model_name: upstream.model_name || null,
        model_version: upstream.model_version || null,
        upstream,
        error: "CatBoost API responded, but the model is not loaded or healthy."
      });
    }
    return res.status(200).json({
      backend_status: "ok",
      status: "healthy",
      connected: true,
      model_loaded: true,
      model_name: upstream.model_name,
      model_version: upstream.model_version,
      upstream
    });
  } catch (error) {
    const isTimeout = error?.name === "AbortError";
    console.error(`[CatBoost Health] ${isTimeout ? "Timeout" : "Connection error"}:`, error?.message || error);
    return res.status(isTimeout ? 504 : 503).json({
      backend_status: "ok",
      status: "unavailable",
      connected: false,
      model_loaded: false,
      error: isTimeout ? "CatBoost health check timed out. The Render service may be waking up from a cold start." : "Unable to reach the deployed CatBoost model service."
    });
  }
}
async function handleCatBoostModelInfo(_req, res) {
  const fastApiUrl = getFastApiBackendUrl();
  const targetUrl = fastApiUrl ? `${fastApiUrl}/api/fare/model-info` : `${getCatBoostBaseUrl()}/model-info`;
  try {
    const response = await fetchWithTimeout(targetUrl, {
      method: "GET",
      headers: { Accept: "application/json" }
    });
    const parsed = await parseJsonSafe(response);
    if (!response.ok) {
      console.error(`[CatBoost Model Info] Upstream HTTP ${response.status}`);
      return res.status(response.status >= 500 ? 502 : response.status).json({
        error: parsed.json?.detail || parsed.json?.error || `CatBoost model-info returned HTTP ${response.status}.`
      });
    }
    if (parsed.parseError || !parsed.json || typeof parsed.json !== "object") {
      console.error("[CatBoost Model Info] Malformed JSON from upstream");
      return res.status(502).json({
        error: "Malformed JSON received from CatBoost model-info endpoint."
      });
    }
    return res.status(200).json(parsed.json);
  } catch (error) {
    const isTimeout = error?.name === "AbortError";
    console.error(`[CatBoost Model Info] ${isTimeout ? "Timeout" : "Connection error"}:`, error?.message || error);
    return res.status(isTimeout ? 504 : 503).json({
      error: isTimeout ? "Model metadata request timed out while the Render service was waking up." : "Unable to reach the CatBoost model-info service."
    });
  }
}
var predictionHistory = [];
var MAX_PREDICTION_HISTORY = 50;
async function handleCatBoostPredict(req, res) {
  const validation = validateCatBoostPredictPayload(req.body);
  if (validation.error || !validation.data) {
    return res.status(422).json({
      error: validation.error || "Invalid prediction request payload."
    });
  }
  const fastApiUrl = getFastApiBackendUrl();
  const targetUrl = fastApiUrl ? `${fastApiUrl}/api/fare/predict` : `${getCatBoostBaseUrl()}/predict`;
  try {
    const response = await fetchWithTimeout(targetUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json"
      },
      body: JSON.stringify(validation.data)
    });
    const parsed = await parseJsonSafe(response);
    if (!response.ok) {
      const upstreamDetail = Array.isArray(parsed.json?.detail) ? parsed.json.detail.map((item) => item?.msg || JSON.stringify(item)).join("; ") : parsed.json?.detail || parsed.json?.error;
      console.error(`[CatBoost Predict] Upstream HTTP ${response.status}:`, upstreamDetail || parsed.rawText);
      return res.status(response.status === 400 || response.status === 422 ? response.status : 502).json({
        error: upstreamDetail || `CatBoost prediction endpoint returned HTTP ${response.status}.`
      });
    }
    if (parsed.parseError || !parsed.json || typeof parsed.json !== "object") {
      console.error("[CatBoost Predict] Malformed JSON from upstream");
      return res.status(502).json({
        error: "Malformed JSON received from CatBoost prediction endpoint."
      });
    }
    if (typeof parsed.json.predicted_price === "number" && Number.isFinite(parsed.json.predicted_price)) {
      predictionHistory.unshift({
        id: `PRED-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        createdAt: (/* @__PURE__ */ new Date()).toISOString(),
        airline: validation.data.airline,
        flight: validation.data.flight,
        source_city: validation.data.source_city,
        destination_city: validation.data.destination_city,
        departure_time: validation.data.departure_time,
        arrival_time: validation.data.arrival_time,
        stops: validation.data.stops,
        class: validation.data.class,
        duration: validation.data.duration,
        days_left: validation.data.days_left,
        predicted_price: parsed.json.predicted_price,
        currency: parsed.json.currency || "INR",
        model: parsed.json.model || "CatBoost Regressor",
        model_version: String(parsed.json.model_version || "2.0")
      });
      if (predictionHistory.length > MAX_PREDICTION_HISTORY) {
        predictionHistory.length = MAX_PREDICTION_HISTORY;
      }
    }
    return res.status(200).json(parsed.json);
  } catch (error) {
    const isTimeout = error?.name === "AbortError";
    console.error(`[CatBoost Predict] ${isTimeout ? "Timeout" : "Connection error"}:`, error?.message || error);
    return res.status(isTimeout ? 504 : 503).json({
      error: isTimeout ? "CatBoost prediction timed out. The Render service may be waking up from a cold start\u2014please retry." : "Unable to reach the deployed CatBoost prediction service."
    });
  }
}
function handleFareHistory(_req, res) {
  return res.status(200).json({
    total: predictionHistory.length,
    predictions: predictionHistory
  });
}
async function handleDashboardSummary(_req, res) {
  const fastApiUrl = getFastApiBackendUrl();
  if (fastApiUrl) {
    try {
      const response = await fetchWithTimeout(`${fastApiUrl}/api/dashboard/summary`, {
        method: "GET",
        headers: { Accept: "application/json" }
      });
      const parsed = await parseJsonSafe(response);
      if (response.ok && parsed.json && typeof parsed.json === "object") {
        return res.status(200).json(parsed.json);
      }
    } catch (error) {
      console.error("[Dashboard Summary Proxy]", error?.message || error);
    }
  }
  const predictionActivities = predictionHistory.slice(0, 10).map((pred) => ({
    id: `ACT-${pred.id}`,
    type: "fare_prediction",
    title: `CatBoost fare predicted: ${pred.source_city} to ${pred.destination_city} (${pred.flight})`,
    detail: `${pred.airline} \xB7 ${pred.class} \xB7 \u20B9${pred.predicted_price.toFixed(2)}`,
    timestamp: pred.createdAt
  }));
  const dbData = await getTiDBDashboardSummaryData();
  const combinedActivities = [...dbData.activities, ...predictionActivities].sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()).slice(0, 12);
  return res.status(200).json({
    generatedAt: (/* @__PURE__ */ new Date()).toISOString(),
    databaseConnected: dbData.databaseConnected,
    databaseMessage: dbData.databaseMessage,
    events: dbData.events,
    travellers: dbData.travellers,
    budgets: dbData.budgets,
    expenses: dbData.expenses,
    predictions: predictionHistory,
    activities: combinedActivities
  });
}
async function proxyToFastApiIfConfigured(req, res, next) {
  const fastApiUrl = getFastApiBackendUrl();
  if (!fastApiUrl) {
    return next();
  }
  try {
    const hasBody = req.method !== "GET" && req.method !== "HEAD";
    const response = await fetchWithTimeout(`${fastApiUrl}${req.originalUrl}`, {
      method: req.method,
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json"
      },
      body: hasBody ? JSON.stringify(req.body ?? {}) : void 0
    });
    const parsed = await parseJsonSafe(response);
    if (!parsed.parseError && parsed.json !== null) {
      return res.status(response.status).json(parsed.json);
    }
    return res.status(response.status).send(parsed.rawText);
  } catch (error) {
    console.error("[FastAPI Proxy Error]", error?.message || error);
    return res.status(503).json({
      error: "Unable to reach configured FastAPI backend service."
    });
  }
}
async function startServer() {
  const app = express();
  app.use(express.json({ limit: "64kb" }));
  app.use((err, _req, res, next) => {
    if (err && err.type === "entity.parse.failed") {
      return res.status(400).json({ error: "Invalid JSON syntax in request body." });
    }
    return next(err);
  });
  app.get("/api/fare/health", handleCatBoostHealth);
  app.get("/api/fare/model-info", handleCatBoostModelInfo);
  app.post("/api/fare/predict", handleCatBoostPredict);
  app.get("/api/fare/history", handleFareHistory);
  app.get("/api/dashboard/summary", handleDashboardSummary);
  app.use(
    ["/api/database", "/api/passengers", "/api/events", "/api/budgets", "/api/expenses"],
    proxyToFastApiIfConfigured
  );
  registerTiDBRoutes(app);
  app.use("/api", (_req, res) => {
    res.status(404).json({ error: "API route not found." });
  });
  const distDir = path.resolve(__dirname, "dist");
  const distIndex = path.join(distDir, "index.html");
  const isProduction = process.env.NODE_ENV === "production";
  if (isProduction && fs2.existsSync(distIndex)) {
    app.use(express.static(distDir));
    app.use((req, res, next) => {
      if (req.method === "GET") {
        return res.sendFile(distIndex);
      }
      return next();
    });
  } else {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa"
    });
    app.use(vite.middlewares);
  }
  const port = process.env.PORT ? parseInt(process.env.PORT, 10) : 3e3;
  app.listen(port, "0.0.0.0", () => {
    console.log(
      `SKYBUDGET server running on http://0.0.0.0:${port} (${isProduction ? "production" : "development"})`
    );
  });
}
startServer().catch((err) => {
  console.error("Failed to start SKYBUDGET server:", err);
  process.exit(1);
});
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

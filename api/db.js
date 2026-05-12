const fs = require("fs");
const path = require("path");
const { DatabaseSync } = require("node:sqlite");
const bcrypt = require("bcryptjs");
const { customAlphabet } = require("nanoid");

/** Лише латинські літери a–z та цифри 0–9 */
const idAlphabet = "abcdefghijklmnopqrstuvwxyz0123456789";
const newSysId = customAlphabet(idAlphabet, 21);
const newSessionToken = customAlphabet(idAlphabet, 32);

const dataDir = path.join(__dirname, "data");
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const dbPath = process.env.DB_PATH || path.join(dataDir, "itsm.db");
const db = new DatabaseSync(dbPath);

db.exec(`
  CREATE TABLE IF NOT EXISTS sys_user (
    sys_id TEXT PRIMARY KEY,
    email TEXT UNIQUE NOT NULL COLLATE NOCASE,
    password_hash TEXT NOT NULL,
    name TEXT,
    created_at TEXT DEFAULT (datetime('now')),
    created_by TEXT,
    modified_at TEXT,
    modified_by TEXT
  );
`);

function columnNames(table) {
  return db.prepare(`PRAGMA table_info(${table})`).all().map((c) => c.name);
}

function migrate() {
  const cols = columnNames("sys_user");
  if (!cols.includes("created_by")) {
    db.exec(`ALTER TABLE sys_user ADD COLUMN created_by TEXT`);
  }
  if (!cols.includes("modified_at")) {
    db.exec(`ALTER TABLE sys_user ADD COLUMN modified_at TEXT`);
  }
  if (!cols.includes("modified_by")) {
    db.exec(`ALTER TABLE sys_user ADD COLUMN modified_by TEXT`);
  }
}

migrate();

function seedDemoUser() {
  const row = db.prepare("SELECT COUNT(*) AS c FROM sys_user").get();
  if (row.c > 0) return;

  const sys_id = newSysId();
  const hash = bcrypt.hashSync("password123", 10);
  db.prepare(
    `INSERT INTO sys_user (sys_id, email, password_hash, name, created_by)
     VALUES (?, ?, ?, ?, NULL)`
  ).run(sys_id, "admin@itsm.local", hash, "ITSM Admin");

  console.log("Seeded demo user in DB: admin@itsm.local / password123");
}

function findUserByEmail(email) {
  return db.prepare("SELECT * FROM sys_user WHERE email = ? COLLATE NOCASE").get(email);
}

function findUserBySysId(sys_id) {
  return db.prepare("SELECT * FROM sys_user WHERE sys_id = ?").get(sys_id);
}

/** Single user for API with creator/modifier display names */
function findUserWithMeta(sys_id) {
  return db
    .prepare(
      `SELECT u.sys_id, u.email, u.name, u.created_at, u.created_by, u.modified_at, u.modified_by,
              c.name AS created_by_name,
              m.name AS modified_by_name
       FROM sys_user u
       LEFT JOIN sys_user c ON c.sys_id = u.created_by
       LEFT JOIN sys_user m ON m.sys_id = u.modified_by
       WHERE u.sys_id = ?`
    )
    .get(sys_id);
}

function listUsers() {
  return db
    .prepare(
      `SELECT sys_id, email, name, created_at FROM sys_user ORDER BY created_at ASC`
    )
    .all();
}

function emailTakenByOther(emailNorm, excludeSysId) {
  const row = db.prepare("SELECT sys_id FROM sys_user WHERE email = ? COLLATE NOCASE").get(emailNorm);
  if (!row) return false;
  return row.sys_id !== excludeSysId;
}

function createUser({ email, password, name, createdBySysId }) {
  const sys_id = newSysId();
  const password_hash = bcrypt.hashSync(password, 10);
  const displayName = name?.trim() || email.split("@")[0];
  const emailNorm = email.trim().toLowerCase();
  const creator = createdBySysId ?? null;
  db.prepare(
    `INSERT INTO sys_user (sys_id, email, password_hash, name, created_by, modified_at, modified_by)
     VALUES (?, ?, ?, ?, ?, datetime('now'), ?)`
  ).run(sys_id, emailNorm, password_hash, displayName, creator, creator);
  return findUserWithMeta(sys_id);
}

function updateUser(sys_id, { email, name }, modifiedBySysId) {
  const emailNorm = String(email).trim().toLowerCase();
  const nameTrim = String(name ?? "").trim() || emailNorm.split("@")[0];

  db.prepare(
    `UPDATE sys_user
     SET email = ?, name = ?, modified_at = datetime('now'), modified_by = ?
     WHERE sys_id = ?`
  ).run(emailNorm, nameTrim, modifiedBySysId, sys_id);

  return findUserWithMeta(sys_id);
}

function toPublicUser(row) {
  if (!row) return null;
  const out = {
    sys_id: row.sys_id,
    email: row.email,
    name: row.name,
    created_at: row.created_at,
    created_by: row.created_by ?? null,
    created_by_name: row.created_by_name ?? null,
    modified_at: row.modified_at ?? null,
    modified_by: row.modified_by ?? null,
    modified_by_name: row.modified_by_name ?? null
  };
  for (const k of Object.keys(out)) {
    if (typeof out[k] === "bigint") {
      out[k] = out[k].toString();
    }
  }
  return out;
}

module.exports = {
  db,
  newSysId,
  newSessionToken,
  bcrypt,
  seedDemoUser,
  findUserByEmail,
  findUserBySysId,
  findUserWithMeta,
  listUsers,
  createUser,
  updateUser,
  emailTakenByOther,
  toPublicUser
};

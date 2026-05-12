const express = require("express");
const cors = require("cors");
require("dotenv").config();

const {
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
} = require("./db");

seedDemoUser();

const app = express();
const PORT = process.env.PORT || 4000;

/** @type {Map<string, string>} token -> sys_id */
const sessions = new Map();

function authMiddleware(req, res, next) {
  const auth = req.headers.authorization;
  if (!auth?.startsWith("Bearer ")) {
    return res.status(401).json({ message: "Unauthorized" });
  }
  const token = auth.slice(7);
  const sys_id = sessions.get(token);
  if (!sys_id) {
    return res.status(401).json({ message: "Unauthorized" });
  }
  req.authenticatedSysId = sys_id;
  next();
}

function issueToken(sys_id) {
  const token = newSessionToken();
  sessions.set(token, sys_id);
  return token;
}

app.use(
  cors({
    origin: true,
    methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"]
  })
);
app.use(express.json());

app.use((err, _req, res, next) => {
  if (err.type === "entity.parse.failed" || (err instanceof SyntaxError && err.status === 400 && "body" in err)) {
    return res.status(400).json({ message: "Invalid JSON in request body" });
  }
  next(err);
});

app.get("/", (_req, res) => {
  res.json({
    service: "ITSM API",
    status: "running",
    webApp: "http://localhost:5173",
    endpoints: ["/health", "/auth/login", "/auth/register", "GET /sys_user (Bearer)"]
  });
});

app.get("/.well-known/appspecific/com.chrome.devtools.json", (_req, res) => {
  res.status(204).end();
});

app.get("/health", (_req, res) => {
  res.json({ status: "ok" });
});

app.post("/auth/register", (req, res) => {
  const { email, password, name } = req.body || {};

  if (!email || !password) {
    return res.status(400).json({ message: "Email and password are required" });
  }
  const emailNorm = String(email).trim().toLowerCase();
  if (String(password).length < 6) {
    return res.status(400).json({ message: "Password must be at least 6 characters" });
  }

  if (findUserByEmail(emailNorm)) {
    return res.status(409).json({ message: "Email is already registered" });
  }

  const row = createUser({ email: emailNorm, password, name });
  const publicUser = toPublicUser(row);
  const token = issueToken(row.sys_id);

  return res.status(201).json({ token, user: publicUser });
});

app.post("/auth/login", (req, res) => {
  const { email, password } = req.body || {};

  if (!email || !password) {
    return res.status(400).json({ message: "Email and password are required" });
  }

  const emailNorm = String(email).trim().toLowerCase();
  const row = findUserByEmail(emailNorm);
  if (!row || !bcrypt.compareSync(password, row.password_hash)) {
    return res.status(401).json({ message: "Invalid credentials" });
  }

  const token = issueToken(row.sys_id);
  const full = findUserWithMeta(row.sys_id);
  return res.json({ token, user: toPublicUser(full) });
});

function listSysUsers(_req, res) {
  const users = listUsers();
  return res.json({ items: users });
}

function postSysUserCreate(req, res) {
  console.log("[API] POST /sys_user — handler reached");
  try {
    const { email, password, name } = req.body || {};

    if (!email || !password) {
      return res.status(400).json({ message: "Email and password are required" });
    }
    if (String(password).length < 6) {
      return res.status(400).json({ message: "Password must be at least 6 characters" });
    }

    const emailNorm = String(email).trim().toLowerCase();
    if (findUserByEmail(emailNorm)) {
      return res.status(409).json({ message: "Email is already registered" });
    }

    const row = createUser({
      email: emailNorm,
      password,
      name,
      createdBySysId: req.authenticatedSysId
    });

    return res.status(201).json({ item: toPublicUser(row) });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: err.message || "Could not create user" });
  }
}

app.route("/sys_user").get(authMiddleware, listSysUsers).post(authMiddleware, postSysUserCreate);
app.route("/sys_user/").get(authMiddleware, listSysUsers).post(authMiddleware, postSysUserCreate);

app.put("/sys_user/:sysId", authMiddleware, (req, res) => {
  try {
    const { sysId } = req.params;
    const { email, name } = req.body || {};

    if (!email) {
      return res.status(400).json({ message: "Email is required" });
    }

    if (!findUserBySysId(sysId)) {
      return res.status(404).json({ message: "User not found" });
    }

    const emailNorm = String(email).trim().toLowerCase();
    if (emailTakenByOther(emailNorm, sysId)) {
      return res.status(409).json({ message: "Email is already in use" });
    }

    const updated = updateUser(sysId, { email: emailNorm, name }, req.authenticatedSysId);
    return res.json({ item: toPublicUser(updated) });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: err.message || "Could not update user" });
  }
});

app.get("/sys_user/:sysId", authMiddleware, (req, res) => {
  const row = findUserWithMeta(req.params.sysId);
  if (!row) {
    return res.status(404).json({ message: "User not found" });
  }
  return res.json({ item: toPublicUser(row) });
});

app.use((err, _req, res, _next) => {
  console.error(err);
  const status =
    typeof err.status === "number" && err.status >= 400 && err.status < 600 ? err.status : 500;
  res.status(status).json({ message: err.message || "Server error" });
});

app.listen(PORT, () => {
  console.log(`API listening on port ${PORT} — health check: http://127.0.0.1:${PORT}/health`);
});

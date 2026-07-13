const session = require("./session");

// ---------------------------------------------------------------------------
// Shared authentication middleware. THE single place that turns a bearer token
// into an authenticated session for protected endpoints. It reads the token
// from the Authorization header (`Bearer <token>`) or the JSON body (`token`),
// resolves it through the shared session store — which enforces absolute expiry
// AND idle timeout and refreshes lastActivity — and rejects anything invalid
// with HTTP 401. On success it attaches `req.session`.
// ---------------------------------------------------------------------------

function extractToken(req) {
  const header = req.headers?.authorization || "";
  if (header.startsWith("Bearer ")) return header.slice(7).trim();
  if (req.body && typeof req.body.token === "string") return req.body.token;
  return null;
}

function requireAuth(req, res, next) {
  const DEBUG = req.path.startsWith("/auth/lookup"); // TEMP instrumentation — /auth/lookup 401 investigation
  if (DEBUG) {
    console.log("🔍 [requireAuth DEBUG] --------------------------------");
    console.log("🔍 [requireAuth DEBUG] path:", req.path);
    console.log("🔍 [requireAuth DEBUG] Authorization header received:", JSON.stringify(req.headers?.authorization));
  }

  const token = extractToken(req);
  if (DEBUG) console.log("🔍 [requireAuth DEBUG] token extracted:", token);

  if (DEBUG) console.log("🔍 [requireAuth DEBUG] requireAuth executing, calling session.get(token)...");
  const live = session.get(token, DEBUG);
  if (DEBUG) console.log("🔍 [requireAuth DEBUG] session.get() result:", live ? { username: live.username, role: live.role, expiresAt: live.expiresAt, lastActivity: live.lastActivity } : null);

  if (!live) {
    if (DEBUG) console.log("🔍 [requireAuth DEBUG] session invalid/missing -> returning 401 at: middleware.js requireAuth() `if (!live)` branch");
    return res.status(401).json({ success: false, error: "Your session has expired. Please sign in again." });
  }

  if (DEBUG) console.log("🔍 [requireAuth DEBUG] session valid -> req.session attached, calling next()");
  req.session = live;
  next();
}

module.exports = { requireAuth, extractToken };

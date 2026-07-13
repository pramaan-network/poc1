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
  const token = extractToken(req);
  const live = session.get(token);
  if (!live) {
    return res.status(401).json({ success: false, error: "Your session has expired. Please sign in again." });
  }
  req.session = live;
  next();
}

module.exports = { requireAuth, extractToken };

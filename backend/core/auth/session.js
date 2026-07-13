const crypto = require("crypto");
const CONFIG = require("../../config");

// ---------------------------------------------------------------------------
// Shared in-memory session store for every authenticated portal user.
//
// A signed transaction requires the account's keyring password. We capture it
// once at login, hold it server-side keyed by an opaque token, and sign on the
// user's behalf. The client only ever holds the token — never the password or
// any wallet internals.
//
// Session lifecycle:
//   issuedAt     — creation time
//   expiresAt    — absolute expiry (normal TTL, or extended for "Remember me")
//   lastActivity — updated on every authenticated access (idle timeout)
// A session is invalid once it passes its absolute expiry OR has been idle
// longer than the configured idle window. Expired sessions are removed lazily
// on access and proactively by a periodic sweep. Sessions never survive a
// backend restart — nothing durable depends on them.
// ---------------------------------------------------------------------------

const sessions = new Map(); // token -> session

function isExpired(s, now = Date.now()) {
  return now > s.expiresAt || now - s.lastActivity > CONFIG.SESSION_IDLE_MS;
}

// Create a session. `remember` selects the extended absolute lifetime.
function create(account, password, { remember = false } = {}) {
  const now = Date.now();
  const ttl = remember ? CONFIG.SESSION_REMEMBER_TTL_MS : CONFIG.SESSION_TTL_MS;
  const token = crypto.randomBytes(24).toString("hex");
  const session = {
    token,
    username: account.username,
    role: account.role,
    walletId: account.walletId,
    keyName: account.keyName,
    keyringDir: account.keyringDir,
    address: account.address,
    profile: account.profile || {},
    password, // required for signing; never leaves the backend, never logged
    remember,
    issuedAt: now,
    lastActivity: now,
    expiresAt: now + ttl,
  };
  sessions.set(token, session);
  return session;
}

// Resolve a token to a live session, enforcing expiry + idle timeout and
// refreshing lastActivity. Returns null for missing/expired sessions (which are
// removed as a side effect).
function get(token) {
  const s = token && sessions.get(token);
  if (!s) return null;
  if (isExpired(s)) {
    sessions.delete(token);
    return null;
  }
  s.lastActivity = Date.now();
  return s;
}

function destroy(token) {
  return sessions.delete(token);
}

// Proactively purge expired sessions. Called on an interval.
function sweep() {
  const now = Date.now();
  let purged = 0;
  for (const [token, s] of sessions) {
    if (isExpired(s, now)) {
      sessions.delete(token);
      purged++;
    }
  }
  return purged;
}

let sweepTimer = null;
function startSweeper() {
  if (sweepTimer) return;
  sweepTimer = setInterval(() => {
    const n = sweep();
    if (n > 0) console.log(`🧹 Session sweep purged ${n} expired session(s).`);
  }, CONFIG.SESSION_SWEEP_MS);
  if (sweepTimer.unref) sweepTimer.unref();
}

// Public projection — safe to serialize to the client. Excludes the password
// and raw keyring internals; exposes `accountRef` (the address) purely so a
// portal can correlate its own on-chain records, and non-sensitive session
// timing so the UI can show/countdown the session.
function publicView(session) {
  if (!session) return null;
  return {
    token: session.token,
    username: session.username,
    role: session.role,
    profile: session.profile,
    accountRef: session.address,
    remember: session.remember,
    issuedAt: session.issuedAt,
    expiresAt: session.expiresAt,
  };
}

module.exports = { create, get, destroy, sweep, startSweeper, publicView };

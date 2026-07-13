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
    pramaanId: account.pramaanId,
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
function get(token, _debug) {
  const s = token && sessions.get(token);
  if (_debug) {
    console.log("🔍 [session.get DEBUG] token param:", token);
    console.log("🔍 [session.get DEBUG] sessions.has(token):", token ? sessions.has(token) : "n/a (no token)");
    console.log("🔍 [session.get DEBUG] total live sessions in store:", sessions.size);
  }
  if (!s) {
    if (_debug) console.log("🔍 [session.get DEBUG] no matching session for token -> returning null at: session.js get() `if (!s)` branch");
    return null;
  }
  const now = Date.now();
  if (_debug) {
    console.log("🔍 [session.get DEBUG] found session for username:", s.username);
    console.log("🔍 [session.get DEBUG] now:", now, "expiresAt:", s.expiresAt, "expired-by-absolute-ttl:", now > s.expiresAt);
    console.log("🔍 [session.get DEBUG] lastActivity:", s.lastActivity, "idleMs:", now - s.lastActivity, "idleLimitMs:", CONFIG.SESSION_IDLE_MS, "expired-by-idle:", now - s.lastActivity > CONFIG.SESSION_IDLE_MS);
  }
  if (isExpired(s, now)) {
    sessions.delete(token);
    if (_debug) console.log("🔍 [session.get DEBUG] session expired (absolute TTL or idle) -> deleted + returning null at: session.js get() `if (isExpired(s))` branch");
    return null;
  }
  s.lastActivity = now;
  if (_debug) console.log("🔍 [session.get DEBUG] session valid -> returning live session");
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

// Public projection — safe to serialize to the client. Excludes the password,
// walletId and keyName; exposes the public `pramaanId` identity plus
// non-sensitive session timing. `address` is included ONLY so the client can
// correlate itself against on-chain query results it already receives from
// unrelated public endpoints (e.g. /validators, /proposals) — it must never
// be labeled or displayed to the user as an identity (use `pramaanId` for that).
function publicView(session) {
  if (!session) return null;
  return {
    token: session.token,
    username: session.username,
    role: session.role,
    profile: session.profile,
    pramaanId: session.pramaanId,
    address: session.address,
    remember: session.remember,
    issuedAt: session.issuedAt,
    expiresAt: session.expiresAt,
  };
}

module.exports = { create, get, destroy, sweep, startSweeper, publicView };

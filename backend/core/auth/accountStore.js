const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const CONFIG = require("../../config");

// ---------------------------------------------------------------------------
// Shared, persisted account registry for ALL portals.
//
// One record per account, keyed by unique lowercase username:
//   username   -> login handle (also the keyring key name)
//   role       -> VALIDATOR | ISSUER | USER
//   pramaanId  -> opaque PUBLIC identity shown to the user (the only id the
//                 UI and cross-party workflows should ever reference)
//   walletId   -> opaque PRAMAAN internal id (never shown to the user)
//   keyName    -> Cosmos keyring key name (== username)
//   keyringDir -> per-account keyring directory (--keyring-dir)
//   address    -> Cosmos bech32 address (internal)
//   pubkey     -> secp256k1 pubkey (internal)
//   profile    -> role-specific business fields captured at registration
//
// The password is NEVER stored — it is the keyring passphrase, and the keyring
// itself is the source of truth for authentication.
//
// On first load, any legacy University records (university-accounts.json) are
// imported as role VALIDATOR so existing institutions keep working.
// ---------------------------------------------------------------------------

const FILE = CONFIG.AUTH_STORE_FILE;
const LEGACY_UNIVERSITY_FILE = CONFIG.UNIVERSITY_STORE_FILE;

const accounts = new Map(); // username(lower) -> record
const byPramaanId = new Map(); // pramaanId -> username(lower)

function generatePramaanId() {
  let id;
  do {
    id = `PRAMAAN-${crypto.randomBytes(5).toString("hex").toUpperCase()}`;
  } while (byPramaanId.has(id));
  return id;
}

function indexRecord(rec) {
  if (rec.pramaanId) byPramaanId.set(rec.pramaanId, rec.username);
}

function persist() {
  fs.mkdirSync(path.dirname(FILE), { recursive: true });
  const tmp = `${FILE}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify([...accounts.values()], null, 2), "utf-8");
  fs.renameSync(tmp, FILE);
}

function importLegacyUniversity() {
  try {
    if (!fs.existsSync(LEGACY_UNIVERSITY_FILE)) return 0;
    const legacy = JSON.parse(fs.readFileSync(LEGACY_UNIVERSITY_FILE, "utf-8") || "[]");
    let imported = 0;
    for (const r of legacy) {
      if (!r || !r.username || accounts.has(r.username.toLowerCase())) continue;
      accounts.set(r.username.toLowerCase(), {
        username: r.username.toLowerCase(),
        role: "VALIDATOR",
        pramaanId: r.pramaanId || generatePramaanId(),
        walletId: r.walletId,
        keyName: r.keyName,
        keyringDir: r.keyringDir,
        address: r.address,
        pubkey: r.pubkey || null,
        profile: {
          organizationName: r.orgName || "",
          organizationType: r.orgType || "",
          administratorName: r.adminName || "",
          administratorEmail: r.adminEmail || "",
        },
        createdAt: r.createdAt || new Date().toISOString(),
      });
      imported++;
    }
    return imported;
  } catch (err) {
    console.error("⚠️  Legacy university import failed:", err.message);
    return 0;
  }
}

function load() {
  try {
    if (fs.existsSync(FILE)) {
      const parsed = JSON.parse(fs.readFileSync(FILE, "utf-8") || "[]");
      for (const rec of parsed) {
        if (rec && rec.username) accounts.set(rec.username.toLowerCase(), rec);
      }
    }
    const imported = importLegacyUniversity();

    // Backfill pramaanId for any pre-existing record that predates this field.
    let backfilled = 0;
    for (const rec of accounts.values()) {
      if (!rec.pramaanId) {
        rec.pramaanId = generatePramaanId();
        backfilled++;
      }
      indexRecord(rec);
    }

    if (imported > 0 || backfilled > 0) {
      persist();
      if (imported > 0) console.log(`🗄️  Auth store: imported ${imported} legacy university account(s).`);
      if (backfilled > 0) console.log(`🗄️  Auth store: backfilled pramaanId for ${backfilled} account(s).`);
    }
    console.log(`🗄️  Auth store loaded (${accounts.size} account(s)) from ${FILE}`);
  } catch (err) {
    console.error(`❌ Failed to load auth store (${FILE}):`, err.message);
  }
}

function existsUsername(username) {
  return accounts.has(String(username || "").toLowerCase());
}

function getByUsername(username) {
  return accounts.get(String(username || "").toLowerCase()) || null;
}

function getByAddress(address) {
  for (const rec of accounts.values()) if (rec.address === address) return rec;
  return null;
}

function getByPramaanId(pramaanId) {
  const username = byPramaanId.get(String(pramaanId || "").trim());
  return username ? getByUsername(username) : null;
}

function create(record) {
  const username = String(record.username).toLowerCase();
  const rec = {
    username,
    role: record.role,
    pramaanId: generatePramaanId(),
    walletId: record.walletId,
    keyName: record.keyName,
    keyringDir: record.keyringDir,
    address: record.address,
    pubkey: record.pubkey || null,
    profile: record.profile || {},
    status: "ACTIVE",
    recoveryEnabled: true, // a recovery phrase is issued at registration
    createdAt: new Date().toISOString(),
    lastLoginAt: null,
  };
  accounts.set(username, rec);
  indexRecord(rec);
  persist();
  return rec;
}

// Record a successful login timestamp.
function touchLogin(username) {
  const rec = getByUsername(username);
  if (!rec) return null;
  rec.lastLoginAt = new Date().toISOString();
  persist();
  return rec;
}

// Merge editable business fields into an account's profile. Only `profile` is
// ever mutated here — username, role, walletId and address are immutable.
function updateProfile(username, partial) {
  const rec = getByUsername(username);
  if (!rec) return null;
  rec.profile = { ...(rec.profile || {}), ...(partial || {}) };
  persist();
  return rec;
}

function all() {
  return [...accounts.values()];
}

load();

module.exports = {
  existsUsername, getByUsername, getByAddress, getByPramaanId, create, all, touchLogin, updateProfile,
};

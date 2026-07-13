// Centralized configuration — the single source of truth for every
// configurable value in the backend. Override any value via environment
// variables; the fallbacks below describe the local development chain.
const env = (key, fallback) =>
  process.env[key] !== undefined && process.env[key] !== ""
    ? process.env[key]
    : fallback;

module.exports = {
  // Blockchain node / CLI
  BINARY: env("PRAMAAN_BINARY", "pramaand"),
  // Must match the chain_id in the node's genesis.json.
  CHAIN_ID: env("PRAMAAN_CHAIN_ID", "pramaan"),
  HOME: env("PRAMAAN_HOME", "/home/dhaval/edu/.pramaand"),
  NODE: env("PRAMAAN_NODE", "tcp://localhost:26657"),
  KEYRING_BACKEND: env("PRAMAAN_KEYRING_BACKEND", "file"),
  // Dev-only default; set PRAMAAN_KEYRING_PASSPHRASE in production.
  KEYRING_PASSPHRASE: env("PRAMAAN_KEYRING_PASSPHRASE", "123456789"),
  FEES: env("PRAMAAN_FEES", "1000stake"),
  DENOM: env("PRAMAAN_DENOM", "stake"),
  GAS: env("PRAMAAN_GAS", "auto"),
  GAS_ADJUSTMENT: env("PRAMAAN_GAS_ADJUSTMENT", "1.3"),

  // Infrastructure
  NODE_CONTAINER: env("PRAMAAN_NODE_CONTAINER", "pramaan-root"),
  PORT: Number(env("PORT", 4000)),

  // University Node (production account layer). Per-institution keyrings live
  // under this base directory (one sub-directory per username), and account
  // mappings are persisted to UNIVERSITY_STORE_FILE so identities survive a
  // backend restart. Both default under the shared HOME.
  UNIVERSITY_KEYRING_BASE: env(
    "PRAMAAN_UNIVERSITY_KEYRING_BASE",
    `${env("PRAMAAN_HOME", "/home/dhaval/edu/.pramaand")}/university-keyrings`
  ),
  UNIVERSITY_STORE_FILE: env(
    "PRAMAAN_UNIVERSITY_STORE_FILE",
    `${env("PRAMAAN_HOME", "/home/dhaval/edu/.pramaand")}/university-accounts.json`
  ),

  // Shared authentication layer (all portals). Per-account keyrings live under
  // AUTH_KEYRING_BASE/<role>/<username>; the durable account registry is
  // AUTH_STORE_FILE. On first load it imports any legacy university accounts.
  AUTH_KEYRING_BASE: env(
    "PRAMAAN_AUTH_KEYRING_BASE",
    `${env("PRAMAAN_HOME", "/home/dhaval/edu/.pramaand")}/auth-keyrings`
  ),
  AUTH_STORE_FILE: env(
    "PRAMAAN_AUTH_STORE_FILE",
    `${env("PRAMAAN_HOME", "/home/dhaval/edu/.pramaand")}/auth-accounts.json`
  ),

  // Session lifetimes (all configurable via env).
  //  - SESSION_TTL_MS         : absolute lifetime for a normal session (8h)
  //  - SESSION_REMEMBER_TTL_MS: absolute lifetime with "Remember me" (30d)
  //  - SESSION_IDLE_MS        : idle timeout — a session with no activity for
  //                             this long is invalidated regardless of TTL (30m)
  //  - SESSION_SWEEP_MS       : how often expired sessions are purged (5m)
  SESSION_TTL_MS: Number(env("PRAMAAN_SESSION_TTL_MS", 1000 * 60 * 60 * 8)),
  SESSION_REMEMBER_TTL_MS: Number(env("PRAMAAN_SESSION_REMEMBER_TTL_MS", 1000 * 60 * 60 * 24 * 30)),
  SESSION_IDLE_MS: Number(env("PRAMAAN_SESSION_IDLE_MS", 1000 * 60 * 30)),
  SESSION_SWEEP_MS: Number(env("PRAMAAN_SESSION_SWEEP_MS", 1000 * 60 * 5)),

  // Authority Portal (internal governance console — no login, no session,
  // no walletRegistry). Exactly three hardcoded, PRAMAAN-operator-managed
  // authority identities, each with its own keyring directory. The frontend
  // only ever sends the authority label ("authority1"/"authority2"/
  // "authority3"); the keyring key name, directory, and password never
  // leave the backend.
  AUTHORITIES: {
    authority1: {
      keyName: env("PRAMAAN_AUTHORITY1_KEY_NAME", "authority1"),
      address: env("PRAMAAN_AUTHORITY1_ADDRESS", "pramaan1ul7jfgh3pluh9vdr3lqm2fpgxun6fxxa2gnnla"),
      keyringDir: env("PRAMAAN_AUTHORITY1_KEYRING_DIR", "/app/.pramaand/authority-keyrings/authority1"),
      password: env("PRAMAAN_AUTHORITY1_PASSWORD", "123456789"),
    },
    authority2: {
      keyName: env("PRAMAAN_AUTHORITY2_KEY_NAME", "authority2"),
      address: env("PRAMAAN_AUTHORITY2_ADDRESS", "pramaan1h5vtwk0qnamsl0jyymza5rngfe5zna82v4umqn"),
      keyringDir: env("PRAMAAN_AUTHORITY2_KEYRING_DIR", "/app/.pramaand/authority-keyrings/authority2"),
      password: env("PRAMAAN_AUTHORITY2_PASSWORD", "123456789"),
    },
    authority3: {
      keyName: env("PRAMAAN_AUTHORITY3_KEY_NAME", "authority3"),
      address: env("PRAMAAN_AUTHORITY3_ADDRESS", "pramaan1rttr7ujx6d3tknrm4kyga4urmevx6lar7ns44z"),
      keyringDir: env("PRAMAAN_AUTHORITY3_KEYRING_DIR", "/app/.pramaand/authority-keyrings/authority3"),
      password: env("PRAMAAN_AUTHORITY3_PASSWORD", "123456789"),
    },
  },

  // Runtime tuning
  SCANNER_INTERVAL_MS: Number(env("PRAMAAN_SCANNER_INTERVAL_MS", 3000)),
  INDEXER_INTERVAL_MS: Number(env("PRAMAAN_INDEXER_INTERVAL_MS", 2000)),
  STDIN_INJECT_DELAY_MS: Number(env("PRAMAAN_STDIN_INJECT_DELAY_MS", 500)),
};

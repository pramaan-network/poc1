// Centralized configuration — every configurable value in the backend
// originates here. Override any value via environment variables.
const env = (key, fallback) =>
  process.env[key] !== undefined && process.env[key] !== ""
    ? process.env[key]
    : fallback;

module.exports = {
  // Blockchain
  BINARY: env("PRAMAAN_BINARY", "pramaand"),
  CHAIN_ID: env("PRAMAAN_CHAIN_ID", "pramaan-edu"),
  HOME: env("PRAMAAN_HOME", "/home/dhaval/edu/.pramaand"),
  KEYRING_BACKEND: env("PRAMAAN_KEYRING_BACKEND", "file"),
  // Dev-only default; set PRAMAAN_KEYRING_PASSPHRASE in production.
  KEYRING_PASSPHRASE: env("PRAMAAN_KEYRING_PASSPHRASE", "123456789"),
  FEES: env("PRAMAAN_FEES", "1000stake"),
  DENOM: env("PRAMAAN_DENOM", "stake"),

  // Infrastructure
  NODE_CONTAINER: env("PRAMAAN_NODE_CONTAINER", "pramaan-root"),
  PORT: Number(env("PORT", 4000)),

  // Runtime tuning
  SCANNER_INTERVAL_MS: Number(env("PRAMAAN_SCANNER_INTERVAL_MS", 3000)),
  INDEXER_INTERVAL_MS: Number(env("PRAMAAN_INDEXER_INTERVAL_MS", 2000)),
  STDIN_INJECT_DELAY_MS: Number(env("PRAMAAN_STDIN_INJECT_DELAY_MS", 500)),
};

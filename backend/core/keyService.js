const crypto = require("crypto");
const CONFIG = require("../config");
const { runCLI, keyringFlags, txFlags } = require("./executor");
const walletRegistry = require("./walletRegistry");

// ---------------------------------------------------------------------------
// Canonical signer-identity layer. This is the ONLY place in the backend
// that may create keys, resolve a wallet id to a keyring key name, or
// validate that a signer exists before a transaction is broadcast.
//
// The backend deals with three distinct concepts and never conflates them:
//   - internal entity id  (walletRegistry `id` — opaque, minted here)
//   - blockchain address  (Cosmos bech32 address)
//   - keyring key name     (the actual `--from` value, e.g. "auth_f57a0788")
//
// Callers (services, controllers) only ever see and pass around `id`. The
// keyring key name is resolved from walletRegistry internally and is never
// accepted as input from a caller/client — a client cannot pass a key name
// (or guess one) and have it reach `--from`, because `--from` is only ever
// populated by resolveKeyName() below.
//
// Filesystem keyring artifacts (e.g. `.info` files under CONFIG.HOME) are
// managed entirely by the `pramaand` keyring and must never be read,
// listed, or parsed by backend code. No other module may shell out to
// `keys add` / `keys show`, scan the keyring directory, or otherwise
// infer/derive a signer identity.
// ---------------------------------------------------------------------------

// `pramaand keys add` (Cosmos SDK convention) prints the structured key
// info (name/type/address/pubkey) to stdout, but the mnemonic warning and
// the recovery phrase itself are written to stderr — the wrapper must
// parse the combined stdout+stderr text or the mnemonic is silently lost.
function parseKeyOutput(raw) {
  const address = raw.match(/address:\s*(\S+)/)?.[1] || null;
  const pubkey = raw.match(/pubkey:\s*'([^']+)'/)?.[1] || null;

  let mnemonic = "";
  raw
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean)
    .forEach((line) => {
      const words = line.split(" ").filter(Boolean);
      if (words.length >= 12 && words.length <= 24) {
        mnemonic = words.join(" ");
      }
    });

  return { address, pubkey, mnemonic };
}

// Validate (via the keyring itself) that a key name actually exists, and
// resolve it to its live address. Internal — only this module may call it
// with a raw key name; everything else goes through a wallet id.
async function resolveKeyByName(name, passphrase = CONFIG.KEYRING_PASSPHRASE, keyringDir, debugLabel) {
  const res = await runCLI(["keys", "show", name, "-a", ...keyringFlags(keyringDir)], {
    passphrase,
    debugLabel: debugLabel ? `${debugLabel}:keys-show` : null,
  });

  if (!res.success) {
    return { success: false, error: `Signer key '${name}' was not found in the keyring` };
  }

  return { success: true, name, address: res.output.trim() };
}

// Create a new signer identity end-to-end: generate a keyring key with a
// random suffix (e.g. "auth_a1b2c3d4"), then register it in the wallet
// registry under a fresh internal id. Only `walletId` is returned to the
// caller — the keyring key name itself is never handed back, so it can
// never be re-submitted by a client as if it were a validated signer
// reference.
async function createIdentity(prefix, role) {
  const name = `${prefix}_${crypto.randomBytes(4).toString("hex")}`;

  const res = await runCLI(["keys", "add", name, ...keyringFlags()], {
    repeat: true, // file keyring prompts for the passphrase twice on first use
  });

  if (!res.success) {
    return { success: false, error: res.error };
  }

  // Combine stdout (key info) and stderr (mnemonic phrase) — see the note
  // on parseKeyOutput above for why stderr must be included here.
  const parsed = parseKeyOutput(`${res.output}\n${res.error || ""}`);
  const wallet = walletRegistry.register({
    name,
    address: parsed.address,
    pubkey: parsed.pubkey,
    role,
  });

  return {
    success: true,
    walletId: wallet.walletId,
    address: wallet.address,
    pubkey: wallet.pubkey,
    mnemonic: parsed.mnemonic,
    passphrase: CONFIG.KEYRING_PASSPHRASE,
  };
}

// Resolve a wallet id to its live address (acts as "login"), validating
// that the underlying keyring key still exists.
async function loginIdentity(walletId, passphrase = CONFIG.KEYRING_PASSPHRASE) {
  const lookup = walletRegistry.resolveKeyName(walletId);
  if (!lookup.success) {
    return { success: false, error: lookup.error };
  }

  const signer = await resolveKeyByName(lookup.name, passphrase);
  if (!signer.success) {
    return signer;
  }

  return { success: true, walletId, address: signer.address };
}

// Run a signer-authenticated `pramaand tx` command for a given wallet id.
// This is the ONLY function in the backend that may place a value into
// `--from`, and that value always comes from walletRegistry.resolveKeyName
// — never from a caller-supplied string, internal id, or address directly.
async function runSignedTx(args, { walletId, fees, passphrase } = {}) {
  const lookup = walletRegistry.resolveKeyName(walletId);
  if (!lookup.success) {
    return { success: false, error: lookup.error };
  }

  const signer = await resolveKeyByName(lookup.name, passphrase);
  if (!signer.success) {
    return signer;
  }

  return runCLI([...args, ...txFlags({ from: lookup.name, fees })], { passphrase });
}

// Run a signer-authenticated `pramaand tx` command for an already-known,
// backend-internal keyring key name (e.g. a hardcoded governance authority).
// Unlike runSignedTx, this never consults walletRegistry — callers here are
// trusted internal mappings, not client-supplied ids. `keyringDir` isolates
// the key to its own keyring directory (e.g. one per hardcoded authority).
async function runSignedTxForKey(keyName, args, { fees, passphrase, keyringDir } = {}) {
  console.log(`[DEBUG:authority-sign] keyName: ${keyName}, keyringDir: ${keyringDir}, CONFIG.HOME: ${CONFIG.HOME}`);

  const signer = await resolveKeyByName(keyName, passphrase, keyringDir, "authority-sign");
  if (!signer.success) {
    return signer;
  }

  return runCLI([...args, ...txFlags({ from: keyName, fees, keyringDir })], {
    passphrase,
    debugLabel: "authority-sign:tx",
  });
}

module.exports = {
  createIdentity,
  loginIdentity,
  runSignedTx,
  runSignedTxForKey,
};

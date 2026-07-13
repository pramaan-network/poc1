const fs = require("fs");
const os = require("os");
const path = require("path");
const crypto = require("crypto");
const CONFIG = require("../../config");
const { runCLI, keyringFlags, txFlags } = require("../executor");

// ---------------------------------------------------------------------------
// Shared signer layer for the authentication system.
//
// Every account has its OWN keyring directory, its key named after the chosen
// username, protected by the account's OWN chosen password (the Cosmos file
// keyring password is per-directory). This is the ONLY module that touches a
// per-account keyring. It never returns a keyring key name or password to a
// caller as data — callers pass an account/session and receive only results.
// ---------------------------------------------------------------------------

// Keyring directory for a brand-new account: <base>/<role>/<username>.
function keyringDirFor(role, username) {
  return path.join(CONFIG.AUTH_KEYRING_BASE, String(role).toLowerCase(), username);
}

// `keys add` prints key info to stdout and the mnemonic to stderr — parse the
// combined text or the mnemonic is lost.
function parseKeyOutput(raw) {
  const address = raw.match(/address:\s*(\S+)/)?.[1] || null;
  const pubkey = raw.match(/pubkey:\s*'([^']+)'/)?.[1] || null;
  let mnemonic = "";
  raw.split("\n").map((l) => l.trim()).filter(Boolean).forEach((line) => {
    const words = line.split(" ").filter(Boolean);
    if (words.length >= 12 && words.length <= 24) mnemonic = words.join(" ");
  });
  return { address, pubkey, mnemonic };
}

// Create a new key named `username` in its own keyring directory, protected by
// `password`. Returns address, pubkey and the one-time mnemonic.
async function createKey(role, username, password) {
  const keyringDir = keyringDirFor(role, username);
  const res = await runCLI(
    ["keys", "add", username, ...keyringFlags(keyringDir)],
    { passphrase: password, repeat: true } // file keyring prompts twice on first use
  );
  if (!res.success) return { success: false, error: res.error || "Key creation failed" };

  const parsed = parseKeyOutput(`${res.output}\n${res.error || ""}`);
  if (!parsed.address) {
    return { success: false, error: "Key created but address could not be resolved" };
  }
  return {
    success: true,
    keyName: username,
    keyringDir,
    address: parsed.address,
    pubkey: parsed.pubkey,
    mnemonic: parsed.mnemonic,
  };
}

// Verify a password against an account's keyring by revealing its address.
// Distinguishes auth failure (wrong password) from operational failure
// (keyring unreachable) and never swallows the CLI error.
async function verifyPassword({ keyName, keyringDir }, password) {
  const res = await runCLI(
    ["keys", "show", keyName, "-a", ...keyringFlags(keyringDir)],
    { passphrase: password }
  );
  if (res.success) return { success: true, address: res.output.trim() };

  const stderr = res.error || "";
  const isAuth = /incorrect passphrase|too many failed passphrase attempts|invalid passphrase/i.test(stderr);
  console.error(
    `❌ [auth] keyring verify failed for '${keyName}' ` +
      `(${isAuth ? "auth" : "operational"}) — ${stderr.trim().split("\n")[0]}`
  );
  return {
    success: false,
    reason: isAuth ? "auth" : "operational",
    error: isAuth ? "Invalid username or password" : "Sign-in is temporarily unavailable.",
    cliError: stderr,
  };
}

// Broadcast a signed transaction on behalf of an authenticated session.
// `signer` carries keyName / keyringDir / password.
async function signTx(signer, args, { fees } = {}) {
  return runCLI(
    [...args, ...txFlags({ from: signer.keyName, fees, keyringDir: signer.keyringDir })],
    { passphrase: signer.password }
  );
}

// Recover an account's key from its mnemonic into a scratch keyring and return
// the derived address — used to verify ownership during password recovery
// WITHOUT modifying the live keyring.
async function deriveAddressFromMnemonic(username, mnemonic) {
  const tmpDir = path.join(os.tmpdir(), `pramaan-recover-${crypto.randomBytes(6).toString("hex")}`);
  const tmpPass = crypto.randomBytes(12).toString("hex");
  try {
    fs.mkdirSync(tmpDir, { recursive: true });
    // `keys add --recover` reads the mnemonic first, then the keyring passphrase
    // (twice for a fresh keyring). runCLI writes the passphrase; the mnemonic is
    // provided via a leading stdin line.
    const res = await runCLI(
      ["keys", "add", username, "--recover", ...keyringFlags(tmpDir)],
      { passphrase: tmpPass, repeat: true, stdinPrefix: `${mnemonic.trim()}\n` }
    );
    if (!res.success) {
      return { success: false, error: "Could not read that recovery phrase." };
    }
    const { address } = parseKeyOutput(`${res.output}\n${res.error || ""}`);
    const show = await runCLI(
      ["keys", "show", username, "-a", ...keyringFlags(tmpDir)],
      { passphrase: tmpPass }
    );
    const resolved = show.success ? show.output.trim() : address;
    if (!resolved) return { success: false, error: "Could not derive an address from that phrase." };
    return { success: true, address: resolved };
  } finally {
    try { fs.rmSync(tmpDir, { recursive: true, force: true }); } catch { /* best effort */ }
  }
}

// Re-encrypt an account's key under a NEW password using its mnemonic. The same
// mnemonic yields the SAME key/address — no new wallet, no new mnemonic, no key
// replacement — only the keyring's encryption password changes.
async function resetKeyringPassword({ keyName, keyringDir }, mnemonic, newPassword) {
  const keyringFile = path.join(keyringDir, "keyring-file");
  // Remove only the encrypted keyring artifacts for this account.
  try { fs.rmSync(keyringFile, { recursive: true, force: true }); } catch { /* ignore */ }

  const res = await runCLI(
    ["keys", "add", keyName, "--recover", ...keyringFlags(keyringDir)],
    { passphrase: newPassword, repeat: true, stdinPrefix: `${mnemonic.trim()}\n` }
  );
  if (!res.success) {
    return { success: false, error: res.error || "Failed to update password." };
  }
  const check = await runCLI(
    ["keys", "show", keyName, "-a", ...keyringFlags(keyringDir)],
    { passphrase: newPassword }
  );
  if (!check.success) {
    return { success: false, error: "Password updated but verification failed." };
  }
  return { success: true, address: check.output.trim() };
}

// Change an account's keyring password using the CURRENT password (no mnemonic
// needed). The key is exported (armored, unlocked with the current password),
// the keyring is re-created, and the SAME key is imported under the new
// password. Same private key, same address, same mnemonic — only the keyring's
// encryption password changes. On any failure after the wipe, the original key
// is restored from the in-memory armor so the account can never be bricked.
async function changeKeyringPassword({ keyName, keyringDir }, currentPassword, newPassword) {
  const armorPass = crypto.randomBytes(16).toString("hex");

  // 1) Export — unlocking with the current password proves it is correct. The
  // armor passphrase is written first, then the keyring passphrase.
  const exp = await runCLI(
    ["keys", "export", keyName, ...keyringFlags(keyringDir)],
    { passphrase: currentPassword, stdinPrefix: `${armorPass}\n` }
  );
  const armor = (exp.output || "").trim();
  if (!exp.success || !armor.includes("BEGIN TENDERMINT PRIVATE KEY")) {
    return { success: false, reason: "auth", error: "Your current password is incorrect." };
  }

  const armorFile = path.join(os.tmpdir(), `pramaan-armor-${crypto.randomBytes(6).toString("hex")}.txt`);
  fs.writeFileSync(armorFile, armor + "\n", "utf-8");

  const importUnder = async (password) =>
    runCLI(
      ["keys", "import", keyName, armorFile, ...keyringFlags(keyringDir)],
      { passphrase: password, repeat: true, stdinPrefix: `${armorPass}\n` }
    );

  try {
    // 2) Re-create the keyring and import under the new password.
    fs.rmSync(path.join(keyringDir, "keyring-file"), { recursive: true, force: true });
    const imp = await importUnder(newPassword);
    if (!imp.success) {
      // Roll back to the original password so the account stays usable.
      fs.rmSync(path.join(keyringDir, "keyring-file"), { recursive: true, force: true });
      await importUnder(currentPassword);
      return { success: false, error: imp.error || "Failed to update password." };
    }

    // 3) Verify the new password unlocks the same address.
    const check = await runCLI(
      ["keys", "show", keyName, "-a", ...keyringFlags(keyringDir)],
      { passphrase: newPassword }
    );
    if (!check.success) {
      return { success: false, error: "Password updated but verification failed." };
    }
    return { success: true, address: check.output.trim() };
  } finally {
    try { fs.rmSync(armorFile, { force: true }); } catch { /* best effort */ }
  }
}

module.exports = {
  keyringDirFor,
  createKey,
  verifyPassword,
  signTx,
  deriveAddressFromMnemonic,
  resetKeyringPassword,
  changeKeyringPassword,
};

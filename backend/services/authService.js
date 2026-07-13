const crypto = require("crypto");
const store = require("../core/auth/accountStore");
const session = require("../core/auth/session");
const keys = require("../core/auth/keyService");
const {
  validateUsername,
  validatePassword,
  validateEmail,
} = require("../core/auth/validators");
const { fundAddress } = require("../core/provisioner");

// ---------------------------------------------------------------------------
// Shared authentication service — the ONE account-creation, login, logout,
// session, and password-recovery implementation used by every portal. Portals
// pass their own `role` and `profile`; everything auth-related lives here.
// ---------------------------------------------------------------------------

const ROLES = ["VALIDATOR", "ISSUER", "USER"];

// createAccount({ role, username, password, confirmPassword, profile })
exports.createAccount = async ({ role, username, password, confirmPassword, profile }) => {
  if (!ROLES.includes(role)) return { success: false, error: "Unknown account role." };

  const uErr = validateUsername(username);
  if (uErr) return { success: false, error: uErr, field: "username" };

  const pErr = validatePassword(password);
  if (pErr) return { success: false, error: pErr, field: "password" };

  if (password !== confirmPassword)
    return { success: false, error: "Passwords do not match.", field: "confirmPassword" };

  const uname = username.toLowerCase();
  if (store.existsUsername(uname))
    return { success: false, error: "That username is already taken.", field: "username" };

  const created = await keys.createKey(role, uname, password);
  if (!created.success) return { success: false, error: created.error || "Account provisioning failed." };

  // Provision on-chain stake so the account can transact later (best-effort).
  try {
    await fundAddress(created.address);
  } catch (err) {
    console.error("⚠️  Funding failed (continuing; can be retried):", err?.message || err);
  }

  const walletId = crypto.randomUUID();
  const account = store.create({
    username: uname,
    role,
    walletId, // internal only; store.create() also mints the public pramaanId
    keyName: created.keyName,
    keyringDir: created.keyringDir,
    address: created.address,
    pubkey: created.pubkey,
    profile: profile || {},
  });

  console.log(`✅ Account registered: ${uname} [${role}] (${created.address})`);

  // Recovery phrase is returned exactly once, here, and never persisted.
  return {
    success: true,
    username: account.username,
    role: account.role,
    pramaanId: account.pramaanId,
    recoveryPhrase: created.mnemonic,
  };
};

exports.login = async ({ username, password, remember = false }) => {
  if (!username || !password)
    return { success: false, error: "Username and password are required." };

  const account = store.getByUsername(username);
  if (!account) return { success: false, error: "Invalid username or password." };

  const check = await keys.verifyPassword(account, password);
  if (!check.success) {
    // Preserve the auth-vs-operational distinction instead of masking both.
    return { success: false, error: check.error || "Invalid username or password." };
  }

  store.touchLogin(account.username);
  const s = session.create(account, password, { remember: !!remember });
  return { success: true, ...session.publicView(s) };
};

exports.logout = async ({ token }) => {
  session.destroy(token);
  return { success: true };
};

// Verify a recovery phrase belongs to a username WITHOUT changing anything —
// the phrase must derive the account's own address. Used to gate the reset UI.
exports.verifyRecovery = async ({ username, recoveryPhrase }) => {
  const account = store.getByUsername(username);
  if (!account) return { success: false, error: "No account found for that username." };
  if (!recoveryPhrase || recoveryPhrase.trim().split(/\s+/).length < 12)
    return { success: false, error: "Enter your full recovery phrase." };

  const derived = await keys.deriveAddressFromMnemonic(account.keyName, recoveryPhrase);
  if (!derived.success) return { success: false, error: derived.error };
  if (derived.address !== account.address)
    return { success: false, error: "That recovery phrase does not match this account." };

  return { success: true };
};

// Reset a password: verify ownership via the recovery phrase, then re-encrypt
// the SAME key under the new password. Never creates a new wallet/mnemonic/key.
exports.resetPassword = async ({ username, recoveryPhrase, newPassword, confirmPassword }) => {
  const account = store.getByUsername(username);
  if (!account) return { success: false, error: "No account found for that username." };

  const pErr = validatePassword(newPassword);
  if (pErr) return { success: false, error: pErr, field: "newPassword" };
  if (newPassword !== confirmPassword)
    return { success: false, error: "Passwords do not match.", field: "confirmPassword" };

  // Ownership check: the phrase must derive this account's address.
  const derived = await keys.deriveAddressFromMnemonic(account.keyName, recoveryPhrase);
  if (!derived.success) return { success: false, error: derived.error };
  if (derived.address !== account.address)
    return { success: false, error: "That recovery phrase does not match this account." };

  const reset = await keys.resetKeyringPassword(account, recoveryPhrase, newPassword);
  if (!reset.success) return { success: false, error: reset.error };
  if (reset.address !== account.address)
    return { success: false, error: "Password reset produced an unexpected result. Aborted." };

  console.log(`🔑 Password reset for account: ${account.username}`);
  return { success: true };
};

// ---- Profile ------------------------------------------------------------

// Build the client-facing account view for the profile page. `session` is a
// resolved session (from the auth middleware). Excludes all secrets.
exports.me = (session) => {
  const account = store.getByUsername(session.username);
  if (!account) return { success: false, error: "Account not found." };
  return {
    success: true,
    account: {
      username: account.username,
      role: account.role,
      pramaanId: account.pramaanId, // the ONE public identity shown to users
      profile: account.profile || {},
      status: account.status || "ACTIVE",
      recoveryStatus: account.recoveryEnabled ? "ENABLED" : "NOT SET",
      createdAt: account.createdAt || null,
      lastLoginAt: account.lastLoginAt || null,
      session: { issuedAt: session.issuedAt, expiresAt: session.expiresAt, remember: session.remember },
    },
  };
};

// Update editable business profile fields. Immutable identity fields (username,
// role, pramaanId, walletId, address) are never accepted here.
exports.updateProfile = (session, patch) => {
  const clean = { ...(patch || {}) };
  delete clean.username;
  delete clean.role;
  delete clean.pramaanId;
  delete clean.walletId;
  delete clean.address;

  const rec = store.updateProfile(session.username, clean);
  if (!rec) return { success: false, error: "Account not found." };
  session.profile = rec.profile; // keep the live session in sync
  return { success: true, profile: rec.profile };
};

// Change the keyring password from inside an authenticated session. Verifies
// the current password, then re-encrypts the SAME key under the new one —
// wallet, address, mnemonic and account all unchanged.
exports.changePassword = async (session, { currentPassword, newPassword, confirmPassword }) => {
  if (!currentPassword) return { success: false, error: "Enter your current password." };
  const pErr = validatePassword(newPassword);
  if (pErr) return { success: false, error: pErr, field: "newPassword" };
  if (newPassword !== confirmPassword)
    return { success: false, error: "Passwords do not match.", field: "confirmPassword" };
  if (newPassword === currentPassword)
    return { success: false, error: "Choose a password different from your current one." };

  const account = store.getByUsername(session.username);
  if (!account) return { success: false, error: "Account not found." };

  const res = await keys.changeKeyringPassword(account, currentPassword, newPassword);
  if (!res.success) return { success: false, error: res.error };

  // The live session was authenticated with the old password (held for signing)
  // — refresh it so subsequent signed actions use the new password.
  session.password = newPassword;
  console.log(`🔑 Password changed for account: ${account.username}`);
  return { success: true };
};

// Resolve a PRAMAAN ID to its account's public display name. Used by issuer
// portals to auto-fill the holder's name instead of having it typed in by
// hand. Reuses the existing accountStore lookup — no new identity system.
exports.lookupByPramaanId = ({ pramaanId }) => {
  if (!pramaanId) return { success: false, error: "PRAMAAN ID is required." };
  const account = store.getByPramaanId(pramaanId.trim());
  if (!account) return { success: false, error: "No student found with this PRAMAAN ID." };
  const name = account.profile?.fullName || account.username;
  return { success: true, name, pramaanId: account.pramaanId };
};

// ---- Shared helpers for portal BUSINESS services ------------------------

// Resolve a bearer token to a live session (or null).
exports.getSession = (token) => session.get(token);

// Sign a transaction on behalf of a token's session. Portal business services
// call this instead of duplicating signer resolution. Returns the raw runCLI
// result, or a { success:false } shape if the session is gone.
exports.signByToken = async (token, args, opts = {}) => {
  const s = session.get(token);
  if (!s) return { success: false, error: "Your session has expired. Please sign in again." };
  return keys.signTx(s, args, opts);
};

exports.validateEmail = validateEmail;
exports.ROLES = ROLES;

const crypto = require("crypto");

// ---------------------------------------------------------------------------
// Canonical wallet registry. This is the ONLY mapping layer between an
// internal entity (an authority, validator, issuer, or user the backend
// created) and the Cosmos keyring key name that signs on its behalf.
//
//   internal entity        -->  wallet record { walletId, name, address, pubkey, role }
//   wallet record.walletId -->  wallet record.name (the real `--from` value)
//
// A wallet's `walletId` is an opaque handle minted here — never a keyring
// name, never a blockchain address, never guessable/derivable from either.
// It is the only thing callers (services, controllers, API clients) may
// hold on to when they mean "this signer". The keyring key name never
// leaves this module except through resolveKeyName(), and only keyService
// may call that to build a `--from` argument.
// ---------------------------------------------------------------------------

const wallets = new Map(); // walletId -> { walletId, name, address, pubkey, role }

// Register a freshly created keyring key under a new internal wallet id.
function register({ name, address, pubkey, role }) {
  const walletId = crypto.randomUUID();
  const wallet = { walletId, name, address, pubkey: pubkey || null, role: role || null };
  wallets.set(walletId, wallet);
  return wallet;
}

function getByWalletId(walletId) {
  return wallets.get(walletId) || null;
}

function getByAddress(address) {
  for (const wallet of wallets.values()) {
    if (wallet.address === address) return wallet;
  }
  return null;
}

// Resolve an internal wallet id to its keyring key name. This is the only
// legitimate source of a `--from` value anywhere in the backend.
function resolveKeyName(walletId) {
  const wallet = getByWalletId(walletId);
  if (!wallet) {
    return { success: false, error: `Unknown wallet id '${walletId}'` };
  }
  return { success: true, name: wallet.name };
}

module.exports = {
  register,
  getByWalletId,
  getByAddress,
  resolveKeyName,
};

const crypto = require("crypto");
const CONFIG = require("../config");
const { runCLI, keyringFlags } = require("./executor");

// Parse `keys add` output (address / pubkey / mnemonic).
function parseKeyOutput(raw) {
  const address = raw.match(/address:\s*(\S+)/)?.[1];
  const pubkey = raw.match(/pubkey:\s*'([^']+)'/)?.[1];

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

// Create a new key with a random suffix, e.g. createKey("user") -> user_a1b2c3d4.
async function createKey(prefix) {
  const name = `${prefix}_${crypto.randomBytes(4).toString("hex")}`;

  const res = await runCLI(["keys", "add", name, ...keyringFlags()], {
    repeat: true, // keyring asks for the passphrase twice on first use
  });

  if (!res.success) {
    return { success: false, error: res.error };
  }

  return {
    success: true,
    name,
    passphrase: CONFIG.KEYRING_PASSPHRASE,
    ...parseKeyOutput(res.raw),
    raw: res.raw,
  };
}

// Resolve a key name to its address (acts as "login").
async function showAddress(name, passphrase) {
  const res = await runCLI(["keys", "show", name, "-a", ...keyringFlags()], {
    passphrase,
  });

  if (!res.success) {
    return { success: false, error: res.error };
  }

  return { success: true, name, address: res.output.trim() };
}

module.exports = {
  createKey,
  showAddress,
};

const auth = require("./authService");
const accountStore = require("../core/auth/accountStore");

// ---------------------------------------------------------------------------
// University Node (VALIDATOR) — portal-specific BUSINESS logic only.
//
// Authentication (register / login / logout / recovery / session) is handled
// entirely by the shared authService. This module only covers the validator
// workflow: applying for a node, activating it, and registering departments.
// Every signed action is authorized by a shared session token.
// ---------------------------------------------------------------------------

exports.apply = async ({ token, domain, data }) => {
  const res = await auth.signByToken(token, [
    "tx", "validatorreg", "apply-validator",
    "--domain", domain,
    "--data", data || "{}",
  ]);
  if (!res.success) {
    console.error("❌ apply-validator failed:", res.error);
    return { success: false, error: res.error };
  }
  return { success: true, result: res.output };
};

exports.activate = async ({ token, proposalId }) => {
  const res = await auth.signByToken(token, [
    "tx", "validatorreg", "activate-validator",
    "--proposal-id", proposalId,
  ]);
  if (!res.success) {
    console.error("❌ activate-validator failed:", res.error);
    return { success: false, error: res.error };
  }
  const txHash = res.output.match(/txhash:\s*(\S+)/)?.[1];
  return { success: true, txHash, result: res.output };
};

// Look up a pending issuer identity by its PRAMAAN ID so the university can
// review it before approving. Only ISSUER-role accounts are eligible; the
// caller decides department/role/domain at approval time. The account's
// wallet/address stays fully internal — never returned to the client.
exports.lookupIssuer = async ({ pramaanId }) => {
  if (!pramaanId) return { success: false, error: "PRAMAAN ID is required." };

  const account = accountStore.getByPramaanId(pramaanId.trim());
  if (!account || account.role !== "ISSUER") {
    return { success: false, error: "No pending issuer identity found for that PRAMAAN ID." };
  }

  return {
    success: true,
    issuer: {
      pramaanId: account.pramaanId,
      name: account.profile?.fullName || "",
      email: account.profile?.officialEmail || "",
      registrationDate: account.createdAt || null,
    },
  };
};

// The university approves an issuer by PRAMAAN ID; the address the on-chain
// tx actually needs is resolved server-side and never exposed to the client.
exports.addIssuer = async ({ token, pramaanId, domain, metadata }) => {
  if (!pramaanId) return { success: false, error: "PRAMAAN ID is required." };

  const account = accountStore.getByPramaanId(pramaanId.trim());
  if (!account || account.role !== "ISSUER") {
    return { success: false, error: "No pending issuer identity found for that PRAMAAN ID." };
  }

  const note = typeof metadata === "string" ? metadata : JSON.stringify(metadata || {});

  const res = await auth.signByToken(token, [
    "tx", "issuer", "create-issuer",
    "--address", account.address,
    "--domain", domain,
    "--note", note,
    "--output", "json",
  ]);
  if (!res.success) {
    console.error("❌ create-issuer failed:", res.error);
    return { success: false, error: res.error };
  }
  try {
    return { success: true, hash: JSON.parse(res.output).txhash, result: res.output };
  } catch {
    return { success: true, result: res.output };
  }
};

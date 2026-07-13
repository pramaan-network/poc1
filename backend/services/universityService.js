const auth = require("./authService");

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

exports.addIssuer = async ({ token, issuerAddress, domain, metadata }) => {
  if (!issuerAddress) return { success: false, error: "Department reference is required." };
  const note = typeof metadata === "string" ? metadata : JSON.stringify(metadata || {});

  const res = await auth.signByToken(token, [
    "tx", "issuer", "create-issuer",
    "--address", issuerAddress,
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

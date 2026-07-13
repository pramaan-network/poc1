const { execPromise, cli } = require("../core/executor");
const { createIdentity, loginIdentity, runSignedTx } = require("../core/keyService");
const auth = require("./authService");
const yaml = require("js-yaml");
const { fundAddress } = require("../core/provisioner");

// Sign via a shared-session token when present; otherwise fall back to the
// legacy walletId signer so pre-migration callers keep working.
async function signBusinessTx({ token, walletId }, args) {
  if (token) return auth.signByToken(token, args);
  return runSignedTx(args, { walletId });
}


// 👤 CREATE USER
exports.createUser = async () => {
  const identity = await createIdentity("user", "user");
  if (!identity.success) {
    console.error("❌ User key creation failed:", identity.error);
    return { success: false, error: identity.error };
  }

  let isFunded = false;
  if (identity.address) {
    console.log(`🏦 [SYSTEM] Funding user ${identity.address}...`);
    isFunded = await fundAddress(identity.address);
  }

  return {
    success: true,
    walletId: identity.walletId,
    address: identity.address,
    passphrase: identity.passphrase,
    funded: isFunded,
  };
};

// 👤 LOGIN USER
exports.loginUser = async ({ walletId, passphrase }) => {
  const res = await loginIdentity(walletId, passphrase);
  if (!res.success) {
    console.error(`❌ User login failed for ${walletId}:`, res.error);
    return { success: false, error: res.error };
  }
  return { success: true, walletId: res.walletId, address: res.address };
};

// 👤 USER DOCUMENTS
exports.getUserDocuments = async (address) => {
  const out = await execPromise(
    cli("query docreg query-documents")
  );

  const parsed = yaml.load(out);
  let docs = parsed.documents || [];

  docs = docs.filter((d) => d.owner === address);

  const normalized = docs.map((d) => {
    let meta = {};

    try {
      meta =
        typeof d.metadata === "string"
          ? JSON.parse(d.metadata)
          : d.metadata || {};
    } catch {
      meta = {};
    }

    return {
      id: d.id,
      owner: d.owner,
      issuer: d.issuer,
      status: d.status || "ISSUED",
      domain: d.domain || d.doc_type || d.type || "education",
      metadata: meta,
    };
  });

  return {
    documents: normalized,
  };
};

// 🔥 NEW — PREVIOUSLY OWNED DOCUMENTS (FIXED)
exports.getPreviouslyOwnedDocs = async (address) => {
  const transferQuery = cli(`query txs --query "document_transferred.from='${address}'" -o json`);

  try {
    const out = await execPromise(transferQuery);
    const txs = JSON.parse(out).txs || [];

    const results = [];

    for (const tx of txs) {
      for (const event of tx.events || []) {
        if (event.type !== "document_transferred") continue;

        const attrs = {};
        (event.attributes || []).forEach((a) => {
          attrs[a.key] = a.value;
        });

        const docId = attrs.id;

        // 🔥 GET ORIGINAL ISSUE TX
        let issueTx = null;

        try {
          const issueOut = await execPromise(
            cli(`query txs --query "document.registered.doc_id='${docId}'" -o json`)
          );

          const parsedIssue = JSON.parse(issueOut).txs || [];
          issueTx = parsedIssue[0]?.txhash || null;
        } catch {}

        results.push({
          id: docId,
          from: attrs.from,
          to: attrs.to,
          transferTx: tx.txhash,
          issueTx,
        });
      }
    }

    return { documents: results };

  } catch (e) {
    return { documents: [] };
  }
};

// 👤 TRANSFER
exports.transferDocument = async ({ id, newOwner, walletId, token }) => {
  const res = await signBusinessTx(
    { token, walletId },
    ["tx", "docreg", "transfer-document", id, newOwner],
  );

  if (!res.success) {
    console.error(`❌ Transfer failed for doc ${id}:`, res.error);
    return { success: false, error: res.error };
  }

  console.log(`✅ Transfer of doc ${id} to ${newOwner} broadcast`);
  return { success: true, result: res.output };
};
const { execPromise, cli } = require("../core/executor");
const { runSignedTx } = require("../core/keyService");
const auth = require("./authService");
const yaml = require("js-yaml");
const crypto = require("crypto");
const { parseEvent } = require("../core/parser");
const accountStore = require("../core/auth/accountStore");

// The client only ever knows a student's PRAMAAN ID, never their address. If
// `owner` matches a known PRAMAAN ID, resolve it to the underlying address
// before it reaches the (unchanged) on-chain call; otherwise pass it through
// unchanged so legacy address-based callers keep working.
function resolveOwner(owner) {
  const account = accountStore.getByPramaanId(owner);
  return account ? account.address : owner;
}

// Sign a transaction for a business action. Prefers a shared-session `token`
// (the new authentication layer); falls back to a legacy `walletId` signer so
// any pre-migration caller keeps working unchanged.
async function signBusinessTx({ token, walletId }, args) {
  if (token) return auth.signByToken(token, args);
  return runSignedTx(args, { walletId });
}

exports.getAllDocuments = async (query) => {
  const { issuer, owner } = query;
  const stdout = await execPromise(cli("query docreg query-documents"));
  const parsed = yaml.load(stdout);
  let docs = parsed.documents || [];

  if (issuer && owner) {
    // If both are provided, show documents where user is involved in either role
    docs = docs.filter((d) => 
      d.issuer === issuer || d.owner === owner
    );
  } else if (issuer) {
    docs = docs.filter((d) => d.issuer === issuer);
  } else if (owner) {
    docs = docs.filter((d) => d.owner === owner);
  }

  return {
    documents: docs.map((d) => ({
      id: d.id,
      owner: d.owner,
      issuer: d.issuer,
      status: d.status || "ISSUED",
      domain: d.domain || d.type || "education",
      metadata: typeof d.metadata === "string" ? JSON.parse(d.metadata) : d.metadata || {},
      hash: d.hash,
      timestamp: d.timestamp || null
    })),
  };
};

exports.getFullHistory = async (id) => {
  const issueQuery = cli(`query txs --query "document.registered.doc_id='${id}'" -o json`);
  const transferQuery = cli(`query txs --query "document_transferred.id='${id}'" -o json`);

  const [res1, res2] = await Promise.all([
    execPromise(issueQuery).catch(() => '{"txs":[]}'),
    execPromise(transferQuery).catch(() => '{"txs":[]}')
  ]);

  const timeline = [];
  const process = (out) => {
    const txs = JSON.parse(out).txs || [];
    txs.forEach(tx => {
      (tx.events || []).forEach(ev => {
        const parsed = parseEvent(ev, tx);
        if (parsed && (parsed.docId === id || parsed.id === id)) {
          timeline.push({ ...parsed, txhash: tx.txhash, height: Number(tx.height) });
        }
      });
    });
  };

  process(res1);
  process(res2);
  return { id, timeline: Array.from(new Map(timeline.map(t => [t.txhash, t])).values()).sort((a, b) => a.height - b.height) };
};

exports.registerDocument = async (body) => {
  const { id, owner, metadata, type, walletId, token, issuerAddress } = body;
  const hash = crypto.createHash("sha256").update(JSON.stringify(metadata)).digest("hex");
  const ownerAddress = resolveOwner(owner);

  const res = await signBusinessTx(
    { token, walletId },
    ["tx", "docreg", "register-document", id, hash, ownerAddress, issuerAddress, type, JSON.stringify(metadata)],
  );

  // A successful broadcast reports `code: 0` in the tx response.
  if (!res.success || !res.output.includes("code: 0")) {
    console.error(`❌ Register document ${id} failed:`, res.error || res.output);
    throw new Error(res.error || res.output);
  }

  console.log(`✅ Document ${id} registered by wallet ${walletId}`);
  return { success: true };
};

exports.transferDocument = async (body) => {
  const { id, newOwner, walletId, token } = body;

  const res = await signBusinessTx(
    { token, walletId },
    ["tx", "docreg", "transfer-document", id, newOwner],
  );

  if (!res.success) {
    console.error(`❌ Transfer of doc ${id} failed:`, res.error);
    throw new Error(res.error);
  }

  console.log(`✅ Document ${id} transferred to ${newOwner}`);
  return { success: true, result: res.output };
};

exports.verifyDocument = async (id) => {
  const stdout = await execPromise(
    cli("query docreg query-documents")
  );

  const parsed = yaml.load(stdout);
  const docs = parsed.documents || [];

  const doc = docs.find((d) => d.id === id);

  if (!doc) {
    return { valid: false, error: "Document not found" };
  }

  let metadata = {};
  try {
    metadata =
      typeof doc.metadata === "string"
        ? JSON.parse(doc.metadata)
        : doc.metadata || {};
  } catch {}

  let txhash = null;

  try {
    const txOut = await execPromise(
      cli(`query txs --query "document.registered.doc_id='${id}'" -o json`)
    );

    const txParsed = JSON.parse(txOut);
    const tx = txParsed.txs?.[0];
    if (tx) txhash = tx.txhash;
  } catch {}

  return {
    valid: true,
    document: {
      id: doc.id,
      owner: doc.owner,
      issuer: doc.issuer,
      status: doc.status || "ISSUED",
      domain: doc.domain || doc.doc_type || "education",
      metadata,
    },
    txhash,
  };
};
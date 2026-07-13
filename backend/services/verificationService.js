const { execPromise, cli } = require("../core/executor");
const { runSignedTx } = require("../core/keyService");
const auth = require("./authService");

// 🔥 TEMP MEMORY STORE (replace later with DB / blockchain)
let requests = [];

// 🟢 Create Request
exports.createRequest = async (payload) => {
  const request = {
    ...payload,
    status: "PENDING",
    createdAt: Date.now(),
  };

  requests.push(request);

  console.log("📥 REQUEST STORED:", request.nonce);

  return request;
};

// 🟢 Get Status
exports.getStatus = async (nonce) => {
  const reqItem = requests.find(r => r.nonce === nonce);

  if (!reqItem) {
    return { verified: false, data: null };
  }

  return {
    verified: reqItem.status === "VERIFIED",
    data: reqItem
  };
};

// 🟢 Get Pending for User
exports.getPending = async (address) => {
  return requests.filter(
    r => r.owner === address && r.status === "PENDING"
  );
};

exports.approve = async ({ nonce, owner, note, walletId, token, docId }) => {
  const memo = JSON.stringify({ t: "V", d: docId, n: note.slice(0, 80) });

  const args = ["tx", "bank", "send", owner, owner, "1stake", "--note", memo];
  // Prefer the shared-session token; fall back to the legacy walletId signer.
  const res = token
    ? await auth.signByToken(token, args)
    : await runSignedTx(args, { walletId });

  if (!res.success) {
    console.error(`❌ Verification approve failed (nonce ${nonce}):`, res.error);
    return { success: false, error: res.error };
  }

  const reqItem = requests.find((r) => r.nonce === nonce);
  if (reqItem) {
    reqItem.status = "VERIFIED";
    reqItem.verifiedAt = Date.now();
  }

  console.log(`✅ Verification approved for doc ${docId} (nonce ${nonce})`);
  return { success: true, result: res.output };
};

exports.getHistory = async (address) => {
  try {
    const out = await execPromise(
      cli(`query txs --query "message.sender='${address}'" -o json`)
    );

    
    const parsed = JSON.parse(out);
    const txs = parsed.txs || [];
    

    const history = [];

    for (const tx of txs) {
      try {
        const memo = tx.tx.body.memo;

        if (!memo) continue;

        const data = JSON.parse(memo);
        // 🔥 ONLY OUR VERIFY TX
        if (data.t !== "V") continue;

        history.push({
          docId: data.d,
          note: data.n,
          owner: tx.tx.body.messages[0].from_address,
  timestamp: tx.timestamp,

          txhash: tx.txhash
        });

      } catch (e) {
        // ignore invalid memos
      }
    }

    return history.reverse(); // latest first

  } catch (e) {
    console.error("History error:", e);
    return [];
  }
};
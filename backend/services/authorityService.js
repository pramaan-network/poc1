const { execPromise, cli } = require("../core/executor");
const { runSignedTxForKey } = require("../core/keyService");
const yaml = require("js-yaml");
const CONFIG = require("../config");

// 👑 GET AUTHORITIES
exports.getAuthorities = async () => {
  const out = await execPromise(
    cli("query authority authorities")
  );

  const parsed = yaml.load(out);

  return {
    authorities: parsed?.authorities || [],
  };
};

// 👑 APPROVE VALIDATOR — Authority Portal internal governance console.
// Authorities are managed entirely by PRAMAAN operators: there is no
// registration, login, session, or wallet id. The frontend only ever sends
// a hardcoded authority label ("authority1"/"authority2"/"authority3"); the
// backend resolves it to that authority's own keyring directory, key name,
// and password, and signs from there.
exports.approveValidator = async ({ authority, proposalId }) => {
  const auth = CONFIG.AUTHORITIES[authority];
  if (!auth) {
    return { success: false, error: `Unknown authority '${authority}'` };
  }

  console.log("approveValidator()", { authority, proposalId });

  const res = await runSignedTxForKey(
    auth.keyName,
    ["tx", "validatorreg", "approve-validator", "--proposal-id", proposalId],
    { passphrase: auth.password, keyringDir: auth.keyringDir }
  );

  if (!res.success) {
    console.error(`❌ Approve validator (proposal ${proposalId}) failed:`, res.error);
    return { success: false, error: res.error };
  }

  console.log(`✅ Validator proposal ${proposalId} approved by ${authority}`);
  return { success: true, result: res.output };
};

exports.getAuthorityDetails = async (address) => {
  try {
    // 1. Get basic authority info from state
    const out = await execPromise(
      cli(`query authority authority --address ${address} --output json`)
    );
    const parsedState = JSON.parse(out);
    
    if (!parsedState || !parsedState.authority) {
        throw new Error("Authority not found in blockchain state");
    }

    let identityMetadata = {};

    // 2. Fetch the Identity Packet from the Transaction Memo
    try {
        const txSearchRaw = await execPromise(
            cli(`query txs --query "authority.created.address='${address}'" --output json`)
        );
        
        const txData = JSON.parse(txSearchRaw);
        
        // Match the structure from your terminal output: txs[0].tx.body.memo
        if (txData.txs && txData.txs.length > 0) {
            const memoString = txData.txs[0].tx?.body?.memo;
            
            if (memoString) {
                try {
                    identityMetadata = JSON.parse(memoString);
                    console.log(`✅ Identity Verified for ${address}:`, identityMetadata.n);
                } catch (e) {
                    identityMetadata = { raw: memoString };
                }
            }
        }
    } catch (txErr) {
        console.warn("⚠️ Transaction index search failed, using basic state info.");
    }

    return {
      success: true,
      address: parsedState.authority.address,
      role: parsedState.authority.role,
      identity: identityMetadata // This now returns your MoE India object!
    };
  } catch (err) {
    throw new Error(`On-chain identity lookup failed: ${err.message || String(err)}`);
  }
};
const { execPromise, cli } = require("../core/executor");
const { createIdentity, loginIdentity } = require("../core/keyService");
const { fundAddress } = require("../core/provisioner");

const yaml = require("js-yaml");

// 🏢 GET ALL ISSUERS (READ → execPromise OK)
exports.getIssuers = async () => {
  const out = await execPromise(
    cli("query issuer issuers")
  );

  const parsed = yaml.load(out);

  return {
    issuers: parsed?.issuers || [],
  };
};

exports.getIssuersByValidator = async (validatorAddress) => {
  try {
    // 1. Get the authorized addresses from State
    const stateOut = await execPromise(cli("query issuer issuers --output yaml"));
    const stateParsed = yaml.load(stateOut);
    const allIssuers = stateParsed?.issuers || [];

    const authorizedAddresses = allIssuers
      .filter(i => i.validator === validatorAddress)
      .map(i => i.address);

    if (authorizedAddresses.length === 0) {
      return { success: true, issuers: [] };
    }

    // 2. 🔥 FIXED COMMAND: Using --query instead of --event
    // We query for transactions where the action matches our issuer creation
    const txSearchOut = await execPromise(
      cli(`query txs --query "message.action='/pramaan.issuer.v1.MsgCreateIssuer'" --limit 100 --output json`)
    );
    
    const txData = JSON.parse(txSearchOut);
    const txs = txData.tx_responses || txData.txs || [];

    // 3. RECONSTRUCT Registry from Memos
    const enrichedIssuers = authorizedAddresses.map(addr => {
      const matchingTx = txs.find(t => {
        const body = t.tx?.body || t.body;
        return JSON.stringify(body.messages).includes(addr);
      });

      let metadata = { moniker: "Department Authority", coordinator: "Authorized Official", email: "N/A" };
      
      const body = matchingTx?.tx?.body || matchingTx?.body;
      if (body && body.memo) {
        try {
          metadata = JSON.parse(body.memo);
        } catch (e) {
          console.log(`⚠️ Memo is plain text for ${addr}`);
        }
      }

      return {
        address: addr,
        validator: validatorAddress,
        domain: "education", 
        moniker: metadata.moniker || "Authority Node",
        coordinator: metadata.coordinator || "Official Head",
        email: metadata.email || "dept@univ.edu",
        active: true,
        txHash: matchingTx?.txhash || "ON-CHAIN"
      };
    });

    return { success: true, issuers: enrichedIssuers };

  } catch (e) {
    console.error("❌ On-Chain Rebuild Error:", e.message);
    return { success: false, issuers: [], error: e.message };
  }
};

exports.createIssuer = async () => {
  console.log("📝 Creating Department Issuer...");

  const identity = await createIdentity("issuer", "issuer");
  if (!identity.success) {
    console.error("❌ Issuer Creation Failed:", identity.error);
    return { success: false, error: identity.error };
  }

  let fundedSuccessfully = false;
  if (identity.address) {
    console.log(`📝 [DEPARTMENT_PROVISION] Funding Issuer: ${identity.address}`);
    fundedSuccessfully = await fundAddress(identity.address);
  }

  console.log(`✅ Issuer wallet ${identity.walletId} created and funded: ${fundedSuccessfully}`);

  return {
    success: true,
    walletId: identity.walletId,
    address: identity.address,
    mnemonic: identity.mnemonic,
    passphrase: identity.passphrase,
    funded: fundedSuccessfully,
    type: "DEPARTMENT_ISSUER",
  };
};

// 🏢 LOGIN ISSUER
exports.loginIssuer = async ({ walletId, passphrase }) => {
  const res = await loginIdentity(walletId, passphrase);
  if (!res.success) {
    console.error(`❌ Issuer login failed for ${walletId}:`, res.error);
    return { success: false, error: res.error };
  }
  return { success: true, walletId: res.walletId, address: res.address };
};


exports.getSingleIssuerDetails = async (address) => {
  try {
    // 1. Validate address exists in State
    let state;
    try {
      const stateOut = await execPromise(cli(`query issuer get-issuer ${address} --output json`));
      state = JSON.parse(stateOut);
    } catch (err) {
      console.log(`⚠️ Issuer ${address} not found in state.`);
      return { success: false, error: "Not an authorized issuer" };
    }
    
    if (!state || !state.issuer) {
      return { success: false, error: "Issuer record empty" };
    }

    // 2. Scan for the specific Creation TX to get the Memo details
    // Added specific check to ensure query finds the right event
    const txSearchOut = await execPromise(
      cli(`query txs --query "message.action='/pramaan.issuer.v1.MsgCreateIssuer' AND create_issuer.address='${address}'" --output json`)
    );
    
    const txData = JSON.parse(txSearchOut || "{}");
    const txs = txData.tx_responses || txData.txs || [];

    let metadata = { moniker: "Department Office", coordinator: "Official Head", email: "N/A" };
    let txHash = "ON-CHAIN";

    if (txs.length > 0) {
      const latestTx = txs[0];
      txHash = latestTx.txhash;
      const body = latestTx.tx?.body || latestTx.body;
      
      if (body && body.memo) {
        try {
          metadata = JSON.parse(body.memo);
        } catch (e) {
          console.log(`⚠️ Memo for ${address} is plain text: ${body.memo}`);
          metadata.moniker = body.memo; // Fallback to raw text
        }
      }
    }

    return {
      success: true,
      issuer: {
        address: address,
        validator: state.issuer.validator,
        domain: state.issuer.domain,
        moniker: metadata.moniker || "Authority Node",
        coordinator: metadata.coordinator || "HOD",
        email: metadata.email || "N/A",
        txHash: txHash
      }
    };

  } catch (e) {
    // 🔥 This is where your 'undefined' was likely coming from
    console.error("❌ Single Issuer Fetch Error:", e.message || e);
    return { success: false, error: e.message || "Internal Protocol Error" };
  }
};
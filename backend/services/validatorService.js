const { execPromise, cli } = require("../core/executor");
const { createIdentity, loginIdentity, runSignedTx } = require("../core/keyService");
const yaml = require("js-yaml");
const { fundAddress } = require("../core/provisioner");

exports.getValidators = async () => {
  const [vOut, pOut] = await Promise.all([
    execPromise(cli("query validatorreg validators")),
    execPromise(cli("query validatorreg proposals")),
  ]);

  const vParsed = yaml.load(vOut);
  const pParsed = yaml.load(pOut);

  const activeAddresses = vParsed.validators || [];
  const proposals = pParsed.proposals || [];

  // We map through ALL proposals and flag those that are truly active on-chain
  const enrichedValidators = proposals.map(p => {
    const addr = p.applicant?.trim();
    return {
      address: addr,
      // 🔥 A node is ONLY 'isLive' if it's in the validators list AND status is ACTIVATED
      isLive: activeAddresses.includes(addr) && p.status === "ACTIVATED"
    };
  });

  return { validators: enrichedValidators };
};

exports.createValidator = async () => {
  console.log("🔥 [SYSTEM] Initiating Validator Genesis...");

  const identity = await createIdentity("validator", "validator");
  if (!identity.success) {
    console.error("❌ Validator key creation failed:", identity.error);
    return { success: false, error: identity.error };
  }

  let isFunded = false;
  if (identity.address) {
    console.log(`🏦 [SYSTEM] Provisioning L1 Stake for Validator: ${identity.address}...`);
    try {
      isFunded = await fundAddress(identity.address);
    } catch (fundErr) {
      console.error("❌ Funding sequence interrupted:", fundErr);
      isFunded = false;
    }
  }

  // walletName is the client-facing label for the signer. It intentionally
  // mirrors the opaque walletId (never the underlying pramaand keyring key
  // name) — the raw keyring name must never leave the backend, and login
  // must only ever accept the canonical walletId minted by walletRegistry.
  const walletName = identity.walletId;
  const { address, mnemonic, passphrase } = identity;

  // TEMPORARY — remove once mnemonic/walletName delivery is confirmed in prod.
  console.log({ walletName, address, mnemonic, passphrase });

  return {
    success: true,
    walletName,
    walletId: identity.walletId,
    address,
    pubkey: identity.pubkey,
    mnemonic,
    passphrase,
    funded: isFunded,
  };
};

exports.loginValidator = async ({ walletId, passphrase }) => {
  console.log("loginValidator()", {
    walletId,
    passphrase: passphrase ? "***" : undefined,
  });

  const res = await loginIdentity(walletId, passphrase);

  if (!res.success) {
    console.error(
      `❌ Validator login failed for ${walletId}:`,
      res.error
    );

    return {
      success: false,
      error: res.error,
    };
  }

  return {
    success: true,
    walletName: res.walletId,
    walletId: res.walletId,
    address: res.address,
  };
};


exports.applyValidator = async ({ walletId, domain, data }) => {
    const metadataValue = data || "{}";

  const res = await runSignedTx(
    ["tx", "validatorreg", "apply-validator", "--domain", domain, "--data", metadataValue],
    { walletId },
  );

  if (!res.success) {
    console.error(`❌ Apply validator failed for ${walletId}:`, res.error);
    return { success: false, error: res.error };
  }

  console.log(`✅ Validator application submitted for wallet ${walletId} (domain ${domain})`);
  return { success: true, result: res.output };
};

exports.getProposals = async () => {
  const out = await execPromise(
    cli("query validatorreg proposals")
  );

  const parsed = yaml.load(out);

  return {
    proposals: parsed?.proposals || [],
  };
};

exports.activateValidator = async ({ walletId, proposalId }) => {
  console.log(`🚀 Service: Activating node [wallet ${walletId}] via Proposal ID [${proposalId}]`);

  const res = await runSignedTx(
    ["tx", "validatorreg", "activate-validator", "--proposal-id", proposalId],
    { walletId },
  );

  if (!res.success) {
    console.error("❌ ACTIVATION ERROR:", res.error);
    return { success: false, error: res.error || "CLI Execution Failed" };
  }

  const txHash = res.output.match(/txhash:\s*(\S+)/)?.[1];
  console.log(`✅ Validator wallet ${walletId} activated (tx ${txHash || "unknown"})`);
  return { success: true, txHash, result: res.output };
};

exports.addIssuer = async (data) => {
  const { walletId, issuerAddress, domain, metadata, fees } = data;
  const noteValue = typeof metadata === "string" ? metadata : JSON.stringify(metadata || {});

  console.log(`📡 [L1_TX] Provisioning Issuer: ${issuerAddress} via --note`);

  const res = await runSignedTx(
    [
      "tx", "issuer", "create-issuer",
      "--address", issuerAddress,
      "--domain", domain,
      "--note", noteValue,
      "--output", "json", // force JSON output to capture the tx hash
    ],
    { walletId, fees },
  );

  if (!res.success) {
    console.error(`❌ [L1_ERROR] add issuer ${issuerAddress}:`, res.error);
    return { success: false, error: res.error };
  }

  try {
    const txHash = JSON.parse(res.output).txhash;
    console.log(`✅ [L1_CONFIRMED] Issuer ${issuerAddress} provisioned (tx ${txHash})`);
    return { success: true, hash: txHash, result: res.output };
  } catch {
    // CLI reported success but output was not JSON — still a success.
    console.log("📦 CLI Raw Output:", res.output);
    return { success: true, result: res.output };
  }
};

exports.revokeIssuer = async (data) => {
  const { walletId, issuerAddress, fees } = data;

  console.log(`🚫 [L1_TX] Revoking Issuer: ${issuerAddress}`);

  const res = await runSignedTx(
    ["tx", "issuer", "revoke-issuer", "--address", issuerAddress],
    { walletId, fees },
  );

  if (!res.success) {
    console.error(`❌ Revoke issuer failed for ${issuerAddress}:`, res.error);
    return { success: false, error: res.error };
  }

  console.log(`✅ Issuer ${issuerAddress} revoked by wallet ${walletId}`);
  return { success: true, result: res.output };
};
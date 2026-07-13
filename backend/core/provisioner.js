const CONFIG = require("../config");
const { execPromise } = require("./executor");

// Funds one or more addresses by invoking the in-container fund.sh script via
// `docker exec`. Runs requests in parallel when given an array.
exports.fundAddress = async (targetAddress) => {
  if (Array.isArray(targetAddress)) {
    console.log(`🌊 [BATCH_FUND] Funding ${targetAddress.length} addresses...`);
    return Promise.all(targetAddress.map((addr) => exports.fundAddress(addr)));
  }

  try {
    console.log(`📡 [DOCKER_SCRIPT] Triggering fund.sh for: ${targetAddress}`);

    const cmd =
      `docker exec ${CONFIG.NODE_CONTAINER} ` +
      `/bin/bash -c "cd /app && ./fund.sh <<< '${targetAddress}'"`;

    const stdout = await execPromise(cmd);

    console.log(`------- FUND OUTPUT [${targetAddress.substring(0, 12)}...] -------`);
    console.log(stdout);
    console.log("---------------------------------------------------------");

    return true;
  } catch (e) {
    console.error(`❌ Funder script error for ${targetAddress}:`, e);
    return false;
  }
};

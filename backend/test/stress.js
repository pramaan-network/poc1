const { registerDocument } = require("../services/documentService.js");
const { createIssuer } = require("../services/issuerService.js");
const fs = require("fs");
const path = require("path");
const { execSync } = require("child_process");
const CONFIG = require("../config");

const REPORT_PATH = path.join(__dirname, `stress_report_${Date.now()}.json`);

const waitForBlock = (ms) => new Promise(resolve => setTimeout(resolve, ms));

function getDbSizeKB() {
  try {
    // Reaches into the container and gets the size in KB (-k flag)
    const out = execSync(`docker exec ${CONFIG.NODE_CONTAINER} du -k /app/.pramaand/data/application.db`, { stdio: 'pipe' }).toString();
    
    // Parses the output (e.g., "46080    /app/.pramaand/data/application.db")
    const size = parseInt(out.split(/\s+/)[0]);
    return size || 0;
  } catch (err) {
    return 0; // If Docker isn't running or accessible
  }
}

function getBlockHeight() {
  try {
    const out = execSync(`curl -s ${CONFIG.NODE.replace(/^tcp:\/\//, "http://")}/status`, { stdio: 'pipe' }).toString();
    const json = JSON.parse(out);
    return parseInt(json.result.sync_info.latest_block_height);
  } catch (e) {
    return 0;
  }
}

function getTxHash(docId) {
  try {
    const out = execSync(`${CONFIG.BINARY} query txs --query "document.registered.doc_id='${docId}'" --home ${CONFIG.HOME} --node ${CONFIG.NODE} -o json`, { stdio: 'pipe' }).toString();
    const json = JSON.parse(out);
    if (json.txs && json.txs.length > 0) {
      return json.txs[0].txhash;
    }
    return "Pending/Not Found";
  } catch (e) {
    return "Query Error";
  }
}

async function runTrueStressTest() {
  console.log("🚀 Initiating JSON-Logging API Stress Test (100 Documents)...");

  // Provision a real issuer through the canonical wallet service — never
  // hardcode a keyring/signer name for a test fixture.
  const testIssuer = await createIssuer();
  if (!testIssuer.success) {
    console.error("❌ Could not provision a test issuer:", testIssuer.error);
    process.exit(1);
  }
  const testIssuerAddress = testIssuer.address;
  const testWalletId = testIssuer.walletId;

  let successCount = 0;
  let failCount = 0;
  const totalDocs = 100;
  
  const masterStartTime = Date.now();
  const initialDbSize = getDbSizeKB();
  const initialBlock = getBlockHeight();

  // Initialize the JSON structure
  let reportData = {
    test_info: {
      timestamp: new Date().toISOString(),
      baseline_db_size_kb: parseFloat(initialDbSize.toFixed(2)),
      baseline_block: initialBlock,
      total_attempted: totalDocs
    },
    transactions: [],
    summary: {}
  };

  console.log(`📊 Baseline recorded. Writing detailed logs to: ${REPORT_PATH}\n`);

  for (let i = 1; i <= totalDocs; i++) {
    const docId = `API-STRESS-${Date.now()}-${i}`;
    
    const body = {
      id: docId,
      owner: `STUDENT-${i}`,
      metadata: { course: "B.Tech", institute: "MetaRealm", year: "2026", grade: "O" },
      type: "education",
      issuerAddress: testIssuerAddress,
      walletId: testWalletId
    };

    const sizeBefore = getDbSizeKB();
    const blockBefore = getBlockHeight();
    const txStartTime = Date.now();

    try {
      await registerDocument(body);
      successCount++;
      const execTime = ((Date.now() - txStartTime) / 1000).toFixed(2);
      
      // Increased to 7 seconds to ensure the indexer catches the TxHash
      await waitForBlock(7000); 

      const sizeAfter = getDbSizeKB();
      const blockAfter = getBlockHeight();
      const loadKB = parseFloat((sizeAfter - sizeBefore).toFixed(2));
      const totalTxTime = ((Date.now() - txStartTime) / 1000).toFixed(2);
      const txHash = getTxHash(docId);

      // Print clean terminal log
      console.log(`[Doc ${i.toString().padStart(3, '0')}/${totalDocs}] ✅ Success | +${loadKB} KB | Hash: ${txHash.substring(0,8)}...`);

      // Push deep data to JSON
      reportData.transactions.push({
        id: docId,
        status: "success",
        tx_hash: txHash,
        execution_time_sec: parseFloat(execTime),
        total_time_sec: parseFloat(totalTxTime),
        block_advanced: blockAfter - blockBefore,
        db_size_before_kb: parseFloat(sizeBefore.toFixed(2)),
        db_size_after_kb: parseFloat(sizeAfter.toFixed(2)),
        storage_added_kb: loadKB
      });

    } catch (error) {
      console.log(`\n❌ CRITICAL FAILURE ON DOC ${i}:`);
      console.log(`================ RAW ERROR ================`);
      console.log(error.message || error);
      console.log(`===========================================\n`);
      
      // Save the failed state to JSON before crashing
      reportData.transactions.push({
        id: docId,
        status: "failed",
        error_message: error.message || String(error),
        execution_time_sec: parseFloat(((Date.now() - txStartTime) / 1000).toFixed(2))
      });
      fs.writeFileSync(REPORT_PATH, JSON.stringify(reportData, null, 2));

      process.exit(1); // Hard stop to read the error
    }
  }

  // Calculate Final Summary
  const finalDbSize = getDbSizeKB();
  const finalBlock = getBlockHeight();
  const totalLoad = (finalDbSize - initialDbSize).toFixed(2);

  reportData.summary = {
    total_time_minutes: parseFloat(((Date.now() - masterStartTime) / 1000 / 60).toFixed(2)),
    successful_txs: successCount,
    failed_txs: failCount,
    blocks_advanced: finalBlock - initialBlock,
    total_storage_added_kb: parseFloat(totalLoad)
  };

  // Write the JSON file to disk
  fs.writeFileSync(REPORT_PATH, JSON.stringify(reportData, null, 2));

  console.log(`\n=====================================================`);
  console.log(`🎉 TEST COMPLETE `);
  console.log(`=====================================================`);
  console.log(`📁 A highly detailed JSON report has been saved to:`);
  console.log(`   ${REPORT_PATH}`);
  console.log(`=====================================================`);
}

runTrueStressTest();
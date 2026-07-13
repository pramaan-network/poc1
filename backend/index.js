const express = require("express");
const cors = require("cors");
const CONFIG = require("./config");
const { startIndexer } = require("./indexer/scanner");

// Import Routes
const explorerRoutes = require("./routes/explorer");
const documentRoutes = require("./routes/documents");
const blockRoutes = require("./routes/blocks");
const txRoutes = require("./routes/txs");
const authorityRoutes = require("./routes/authorities");
const validatorRoutes = require("./routes/validators");
const universityRoutes = require("./routes/university");
const authRoutes = require("./routes/auth");
const issuerRoutes = require("./routes/issuers");
const userRoutes = require("./routes/users");
const systemRoutes = require("./routes/system");
const verificationRoutes = require("./routes/verification");

const app = express();

// Middlewares
app.use(cors());
app.use(express.json());

// Register All Modules
app.use("/", explorerRoutes);
app.use("/", documentRoutes);
app.use("/", blockRoutes);
app.use("/", txRoutes);
app.use("/", authorityRoutes);
app.use("/", validatorRoutes);
app.use("/", authRoutes);
app.use("/", universityRoutes);
app.use("/", issuerRoutes);
app.use("/", userRoutes);
app.use("/", systemRoutes);
app.use("/", verificationRoutes);

// 404 for unmatched routes
app.use((req, res) => {
  res.status(404).json({ error: `Not found: ${req.method} ${req.path}` });
});

// Global error handler — every route handler is wrapped in asyncHandler, so
// rejected promises land here instead of hanging the request.
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  console.error(`❌ [${req.method} ${req.path}]`, err);
  const message = err?.message || String(err) || "Internal server error";
  res.status(err?.status || 500).json({ success: false, error: message });
});

// Fail loudly on otherwise-silent async faults.
process.on("unhandledRejection", (reason) => {
  console.error("❌ UNHANDLED REJECTION:", reason);
});
process.on("uncaughtException", (err) => {
  console.error("❌ UNCAUGHT EXCEPTION:", err);
});

// 🔥 Start Background Engines
let SYSTEM_STARTED = false;
async function init() {
  if (SYSTEM_STARTED) return;
  SYSTEM_STARTED = true;
  console.log("🚀 PRAMAAN SYSTEM INITIALIZING...");
  startIndexer(); // Single incremental chain indexer
  require("./core/auth/session").startSweeper(); // purge expired sessions periodically
}
init();

app.listen(CONFIG.PORT, () => {
  console.log(`🚀 Pramaan Backend Online: http://localhost:${CONFIG.PORT}`);
});
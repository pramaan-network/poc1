const express = require("express");
const asyncHandler = require("../core/asyncHandler");
const router = express.Router();

const controller = require("../controllers/txController");

// 🔗 TRANSACTIONS
router.get("/tx/:hash", asyncHandler(controller.getTx));
router.get("/txhash/:id", asyncHandler(controller.getTxHashByDoc));
router.get("/txs/recent", asyncHandler(controller.getRecent));

module.exports = router;
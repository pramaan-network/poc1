const express = require("express");
const asyncHandler = require("../core/asyncHandler");
const router = express.Router();

const controller = require("../controllers/blockController");

// ⛓ BLOCKS
router.get("/blocks", asyncHandler(controller.getBlocks));
router.get("/blocks/latest", asyncHandler(controller.getLatest));
router.get("/blocks/recent", asyncHandler(controller.getRecent));
router.get("/blocks/:height", asyncHandler(controller.getByHeight));
router.get("/blocks/:height/txs", asyncHandler(controller.getTxs));

module.exports = router;
const express = require("express");
const asyncHandler = require("../core/asyncHandler");
const router = express.Router();
const memory = require("../state/memory");

const systemController = require("../controllers/systemController");

router.get("/health", asyncHandler(systemController.health));
router.get("/stats", asyncHandler(systemController.stats));
router.get("/memory", (req, res) => {
  res.json(memory.getState());
});

module.exports = router;
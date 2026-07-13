const express = require("express");
const asyncHandler = require("../core/asyncHandler");
const router = express.Router();
const controller = require("../controllers/explorerController");

// Main Dashboard Data
router.get("/explorer/overview", asyncHandler(controller.getOverview));

// Forensic Inspection Endpoints (Used by the "On-Chain Inspector" panel)
router.get("/block/:height", asyncHandler(controller.getBlockDetail));
router.get("/tx/:hash", asyncHandler(controller.getTxDetail));
router.get("/issuer/:address", asyncHandler(controller.getIssuerDetail));

module.exports = router;
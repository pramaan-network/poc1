const express = require("express");
const asyncHandler = require("../core/asyncHandler");
const router = express.Router();

const controller = require("../controllers/verificationController");

// 🔥 Verifier creates request
router.post("/verification/create", asyncHandler(controller.createRequest));

// 🔥 Verifier checks status
router.get("/verification/status/:nonce", asyncHandler(controller.getStatus));

// 🔥 User will use later
router.get("/verification/pending/:address", asyncHandler(controller.getPending));
router.post("/verification/approve", asyncHandler(controller.approve));

router.get("/verification/history/:address", asyncHandler(controller.getHistory));

module.exports = router;
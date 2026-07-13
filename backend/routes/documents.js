const express = require("express");
const asyncHandler = require("../core/asyncHandler");
const router = express.Router();
const controller = require("../controllers/documentController");

// 📄 DOCUMENTS
// Verify that controller.getAll and others are actually defined functions
router.get("/documents", asyncHandler(controller.getAll));
router.get("/verify/:id", asyncHandler(controller.verify));
router.get("/documents/full-history/:id", asyncHandler(controller.getFullHistory));

// 🔁 ACTIONS
router.post("/issuer/docreg", asyncHandler(controller.register));
router.post("/document/transfer", asyncHandler(controller.transfer));

module.exports = router;
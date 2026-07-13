const express = require("express");
const asyncHandler = require("../core/asyncHandler");
const { requireAuth } = require("../core/auth/middleware");
const router = express.Router();

const controller = require("../controllers/universityController");

// University Node (VALIDATOR) business API. Authentication lives in /auth/*.
// Every endpoint is session-protected by the shared auth middleware (401 on a
// missing/expired/idle session).
router.post("/university/apply", requireAuth, asyncHandler(controller.apply));
router.post("/university/activate", requireAuth, asyncHandler(controller.activate));
router.post("/university/add-issuer", requireAuth, asyncHandler(controller.addIssuer));
router.get("/university/issuer-lookup/:pramaanId", requireAuth, asyncHandler(controller.lookupIssuer));

module.exports = router;

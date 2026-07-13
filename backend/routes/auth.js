const express = require("express");
const asyncHandler = require("../core/asyncHandler");
const { requireAuth } = require("../core/auth/middleware");
const router = express.Router();

const controller = require("../controllers/authController");

// Shared authentication API — used by every portal (University / Registrar /
// Student). Registration carries a `role` + role-specific `profile`.
//
// Public endpoints:
router.post("/auth/register", asyncHandler(controller.register));
router.post("/auth/login", asyncHandler(controller.login));
router.post("/auth/recover/verify", asyncHandler(controller.verifyRecovery));
router.post("/auth/reset-password", asyncHandler(controller.resetPassword));

// Session-protected endpoints (401 on missing/expired/idle session):
router.post("/auth/logout", requireAuth, asyncHandler(controller.logout));
router.get("/auth/me", requireAuth, asyncHandler(controller.me));
router.get("/auth/lookup/:pramaanId", requireAuth, asyncHandler(controller.lookupByPramaanId));
router.patch("/auth/profile", requireAuth, asyncHandler(controller.updateProfile));
router.post("/auth/change-password", requireAuth, asyncHandler(controller.changePassword));

module.exports = router;

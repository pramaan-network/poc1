const express = require("express");
const asyncHandler = require("../core/asyncHandler");
const router = express.Router();

const controller = require("../controllers/validatorController");

router.get("/validators", asyncHandler(controller.getAll));
router.get("/proposals", asyncHandler(controller.getProposals));

router.post("/validator/create", asyncHandler(controller.create));
router.post("/validator/login", asyncHandler(controller.login));
router.post("/validator/apply", asyncHandler(controller.apply));
router.post("/validator/activate", asyncHandler(controller.activate));
router.post("/validator/add-issuer", asyncHandler(controller.addIssuer));
router.post("/validator/revoke-issuer", asyncHandler(controller.revokeIssuer));

module.exports = router;
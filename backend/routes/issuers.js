const express = require("express");
const asyncHandler = require("../core/asyncHandler");
const router = express.Router();

const controller = require("../controllers/issuerController");

router.get("/issuers", asyncHandler(controller.getAll));
router.get("/issuers/:validator", asyncHandler(controller.getByValidator));

router.post("/issuer/create", asyncHandler(controller.create));
router.post("/issuer/login", asyncHandler(controller.login));
router.get("/issuer/profile/:address", asyncHandler(controller.getProfile));

module.exports = router;
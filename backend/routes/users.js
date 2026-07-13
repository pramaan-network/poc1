const express = require("express");
const asyncHandler = require("../core/asyncHandler");
const router = express.Router();

const controller = require("../controllers/userController");

router.post("/users/create", asyncHandler(controller.create));
router.post("/users/login", asyncHandler(controller.login));

router.get("/users/documents/:address", asyncHandler(controller.getDocuments));
router.get("/users/previously-owned/:address", asyncHandler(controller.getPreviouslyOwned));

router.post("/users/transfer", asyncHandler(controller.transfer));

module.exports = router;
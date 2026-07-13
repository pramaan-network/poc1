const express = require("express");
const asyncHandler = require("../core/asyncHandler");
const router = express.Router();

const controller = require("../controllers/authorityController");

router.get("/authorities", asyncHandler(controller.getAll));
router.post("/authority/approve", asyncHandler(controller.approve));
router.get("/authority/details", asyncHandler(controller.getDetails));

module.exports = router;
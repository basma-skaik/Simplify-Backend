const express = require("express");
const router = express.Router();
const { authJwt } = require("../middlewares");
const discountController = require("../controllers/discount.controller");

router.post(
  "/",
  [authJwt.verifyToken, authJwt.checkAdmin],
  discountController.createDiscount
);

router.post(
  "/validate",
  [authJwt.verifyToken, authJwt.checkStudent],
  discountController.validateDiscount
);

module.exports = router;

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

// New routes
router.get(
  "/",
  [authJwt.verifyToken, authJwt.checkAdmin],
  discountController.getAllDiscounts
);
router.put(
  "/:discountId",
  [authJwt.verifyToken, authJwt.checkAdmin],
  discountController.updateDiscount
);
router.delete(
  "/:discountId",
  [authJwt.verifyToken, authJwt.checkAdmin],
  discountController.deleteDiscount
);
router.patch(
  "/:discountId/inactivate",
  [authJwt.verifyToken, authJwt.checkAdmin],
  discountController.inactivateDiscount
);

module.exports = router;

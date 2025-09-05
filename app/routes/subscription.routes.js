const express = require("express");
const router = express.Router();
const { authJwt } = require("../middlewares");
const upload = require("../middlewares/fileUpload");
const subscriptionController = require("../controllers/subscription.controller");

// Step 1: start payment (generate Paymob URL)
router.post(
  "/library/:libraryId",
  [authJwt.verifyToken, authJwt.checkStudent],
  subscriptionController.startPayment
);

// Step 2: Paymob webhook (creates subscription in DB)
router.post(
  "/webhook",
  [authJwt.verifyToken, authJwt.checkStudent],
  subscriptionController.handleWebhook
);

// User subscribes to a library (creates unpaid subscription)
// router.post(
//   "/library/:libraryId",
//   [authJwt.verifyToken, authJwt.checkStudent],
//   subscriptionController.createSubscription
// );

// Student submits payment proof with image upload
router.put(
  "/:subscriptionId/payment-proof",
  [
    authJwt.verifyToken,
    authJwt.checkStudent,
    upload.singleToS3("paymentProofImage"),
  ],
  subscriptionController.submitPaymentProof
);

// Admin views all payment submissions
router.get(
  "/all-payments",
  [authJwt.verifyToken, authJwt.checkAdmin],
  subscriptionController.getAllPayments
);

// Admin approves a payment
router.put(
  "/approve/:subscriptionId",
  [authJwt.verifyToken, authJwt.checkAdmin],
  subscriptionController.approvePayment
);

// Admin rejects a payment
router.put(
  "/reject/:subscriptionId",
  [authJwt.verifyToken, authJwt.checkAdmin],
  subscriptionController.rejectPayment
);

// Get user's paid subscriptions
router.get(
  "/my-subscriptions",
  [authJwt.verifyToken, authJwt.checkStudent],
  subscriptionController.getUserSubscriptions
);

// Cancel subscription
router.put(
  "/cancel/:subscriptionId",
  [authJwt.verifyToken, authJwt.checkAdminOrStudent],
  subscriptionController.cancelSubscription
);

// Set Subscription Duration
router.post(
  "/setSubscriptionDuration",
  [authJwt.verifyToken, authJwt.checkAdmin],
  subscriptionController.setSubscriptionDuration
);

module.exports = router;

const express = require("express");
const router = express.Router();
const { validateRequest, verifySignUp, authJwt } = require("../middlewares");
const authController = require("../controllers/auth.controller");

// Signup route
router.post(
  "/signup",
  [
    validateRequest.validateSignup,
    verifySignUp.checkDuplicatePhone,
    verifySignUp.checkRoleExisted,
  ],
  authController.signup
);

router.post(
  "/verify-code",
  [validateRequest.validateCode],
  authController.verifyCode
);

router.post("/login", [validateRequest.validateLogin], authController.login);

router.post("/forgot-password", authController.forgotPassword);

router.post(
  "/reset-password",
  [validateRequest.validateResetPassword],
  authController.resetPassword
);

router.post("/logout", [authJwt.verifyToken], authController.logout);

module.exports = router;

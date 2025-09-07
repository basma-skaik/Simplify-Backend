const signupValidationSchema = require("./signupValidationSchema");
const loginValidationSchema = require("./loginValidationSchema");
const resetPasswordValidationSchema = require("./resetPasswordValidationSchema");
const codeValidationSchema = require("./codeValidationSchema");

// Export all schemas as an object
module.exports = {
  signupValidationSchema,
  loginValidationSchema,
  resetPasswordValidationSchema,
  codeValidationSchema,
};

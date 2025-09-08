const Joi = require("joi");

const phoneRegex = /^\+?[1-9]\d{1,14}$/;

const loginValidationSchema = Joi.object({
  email: Joi.string().email().messages({
    "string.email": "Please enter a valid email",
  }),

  phone: Joi.string().pattern(phoneRegex).messages({
    "string.pattern.base":
      "Phone number must be in WhatsApp international format, e.g., +972599123456",
  }),

  password: Joi.string().min(6).required().messages({
    "string.min": "Password must be at least 6 characters",
    "string.empty": "Password is required",
  }),

  rememberMe: Joi.boolean().optional(),
})
  // ✅ Require at least one of email or phone
  .or("email", "phone")
  .messages({
    "object.missing": "Please provide either email, phone, or both to login",
  });

module.exports = loginValidationSchema;

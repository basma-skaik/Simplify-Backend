const Joi = require("joi");

const resetPasswordValidationSchema = Joi.object({
  phone: Joi.string()
    .pattern(/^\+?[1-9]\d{1,14}$/)
    .required()
    .messages({
      "string.pattern.base":
        "Phone number must be in WhatsApp international format, e.g., +972599123456",
      "string.empty": "Phone number is required",
    }),
});

module.exports = resetPasswordValidationSchema;

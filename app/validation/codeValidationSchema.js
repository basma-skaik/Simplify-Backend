const Joi = require("joi");

const codeValidationSchema = Joi.object({
  code: Joi.string()
    .pattern(/^\d{6}$/)
    .required()
    .messages({
      "string.pattern.base": "Code must be exactly 6 digits",
      "string.empty": "Code is required",
    }),
});

module.exports = codeValidationSchema;

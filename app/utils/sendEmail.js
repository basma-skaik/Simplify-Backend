const nodemailer = require("nodemailer");

const transporter = nodemailer.createTransport({
  host: process.env.EMAIL_HOST,
  port: process.env.EMAIL_PORT,
  secure: false,
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS,
  },
});

/**
 * Sends a custom email message.
 * @param {string} email - Recipient email address.
 * @param {string} subject - Subject of the email.
 * @param {string} message - Text message body of the email.
 */
const sendEmail = async (email, subject, message) => {
  const mailOptions = {
    from: `"Simplify" <${process.env.EMAIL_USER}>`, // Friendly name
    to: email,
    subject,
    text: message,
  };

  await transporter.sendMail(mailOptions);
};

module.exports = sendEmail;

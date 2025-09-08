const db = require("../../db/models");
const config = require("../../config/auth.config");
const User = db.User;
const Loginlog = db.Loginlog;
const Student = db.Student;
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { blacklistToken } = require("../middlewares/authJwt");
const Errors = require("../utils/customErrors");
const sendEmail = require("../utils/sendEmail");
const maskEmail = require("../utils/maskEmail");
// const { sendTelegramMessage } = require("../utils/telegramBot");

exports.signup = async (req, res) => {
  const t = await db.sequelize.transaction();
  try {
    const { fullName, email, phone, password } = req.body;

    // ✅ Check if email OR phone already exists
    const existingUser = await User.findOne({
      where: {
        [db.Sequelize.Op.or]: [{ email }, { phone }],
      },
    });

    if (existingUser) {
      return res
        .status(400)
        .send({ message: "User already registered with this email or phone" });
    }

    const hashedPassword = bcrypt.hashSync(password, 10);
    const verificationCode = Math.floor(
      100000 + Math.random() * 900000
    ).toString(); // 6-digit code

    const user = await User.create(
      {
        fullName,
        email,
        password: hashedPassword,
        phone,
        verificationCode,
        verificationCodeExpiresAt: Date.now() + 10 * 60 * 1000, // 10 min expiry
      },
      { transaction: t }
    );

    // Send verification email
    await sendEmail(
      email,
      "Verify your Simplify MD account",
      `Your verification code is: ${verificationCode}`
    );

    // Commit after email is sent
    await t.commit();

    res.status(201).json({
      status: "success",
      message: `6-digit code\nPlease enter the code we’ve sent to ${maskEmail(
        email
      )}\nResend code in 10:00`,
    });
  } catch (error) {
    // Rollback only if transaction not committed yet
    if (!t.finished) {
      await t.rollback();
    }

    // Handle duplicate phone/email
    if (error.name === "SequelizeUniqueConstraintError") {
      return res.status(400).send({
        message: "User already registered with this email or phone",
      });
    }

    res.status(500).send({
      message: error.message,
    });
  }
};

// Verify Email (just using code)
exports.verifyCode = async (req, res) => {
  try {
    const { code } = req.body;

    if (!code) {
      return res.status(400).json({
        status: "fail",
        message: "Verification code is required",
      });
    }

    // Find user by verification code that hasn't expired
    const user = await User.findOne({
      where: {
        verificationCode: code,
        verificationCodeExpiresAt: { [db.Sequelize.Op.gt]: Date.now() },
      },
    });

    if (!user) {
      return res.status(400).json({
        status: "fail",
        message: "Invalid or expired code. Please request a new one.",
      });
    }

    // Mark user as verified
    user.isVerified = true;
    user.verificationCode = null;
    user.verificationCodeExpiresAt = null;
    await user.save();

    // Create student record if role is "student"
    if (user.role === "student") {
      await Student.create({
        userId: user.userId,
        createdBy: process.env.ADMIN_ID,
        updatedBy: process.env.ADMIN_ID,
      });
    }

    res.json({ status: "success", message: "Account verified successfully" });
  } catch (err) {
    res.status(500).json({ status: "error", message: err.message });
  }
};

exports.login = async (req, res) => {
  try {
    const { email, phone, password, rememberMe } = req.body;

    if (!email && !phone) {
      return res.status(400).json({
        status: "fail",
        message: "Please provide either email or phone to login",
      });
    }

    let user;

    if (email && phone) {
      // 🔒 Match both together
      user = await User.findOne({ where: { email, phone } });
    } else if (email) {
      user = await User.findOne({ where: { email } });
    } else if (phone) {
      user = await User.findOne({ where: { phone } });
    }

    if (!user) {
      return res.status(404).json({
        status: "fail",
        message: "User not found with provided credentials",
      });
    }

    if (!user.isVerified)
      return res
        .status(400)
        .json({ status: "fail", message: "Please verify email first" });

    const passwordIsValid = bcrypt.compareSync(password, user.password);

    if (!passwordIsValid) {
      return res
        .status(401)
        .send({ accessToken: null, message: "Invalid Password!" });
    }

    // ✅ Log device info
    const ip =
      req.headers["x-forwarded-for"]?.split(",")[0] || // handles proxy chains
      req.connection?.remoteAddress ||
      req.socket?.remoteAddress ||
      req.connection?.socket?.remoteAddress;
    const userAgent = req.headers["user-agent"];
    console.log(`Login from IP: ${ip}, User-Agent: ${userAgent}`);
    console.log("Full headers:", req.headers);

    await Loginlog.create({
      userId: user.userId,
      ipAddress: ip,
      userAgent,
      loginTime: new Date(),
    });

    // Generate a JWT token
    const token = jwt.sign(
      { id: user.userId, role: user.role, email: user.email },
      config.secret,
      {
        expiresIn: rememberMe ? "30d" : "1d", // Optional: use '30d' and '1d' format
      }
    );

    res
      .cookie("accessToken", token, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "strict",
        maxAge: rememberMe ? 30 * 24 * 60 * 60 * 1000 : 24 * 60 * 60 * 1000, // 30 days or 1 day
      })
      .status(200)
      .send({
        id: user.userId,
        fullName: user.fullName,
        email: user.email,
        phone: user.phone,
        accessToken: token,
        role: user.role,
        message: "User logged in successfully and got verified!",
      });
  } catch (error) {
    res.status(500).send({
      message: error.message,
    });
  }
};

// Forgot Password
exports.forgotPassword = async (req, res) => {
  try {
    const { email } = req.body;
    const user = await User.findOne({ where: { email } });
    if (!user) {
      const error = Errors.NotFoundError("User", email);
      return res.status(error.status).send({ message: error.message });
    }

    const resetToken = Math.floor(100000 + Math.random() * 900000).toString(); // 6-char code

    user.resetPasswordToken = resetToken;
    user.resetPasswordExpiresAt = Date.now() + 10 * 60 * 1000; // 10 min
    await user.save();

    await sendEmail(
      email,
      "Reset Password",
      `Your reset code is: ${resetToken}`
    );

    res.status(201).json({
      status: "success",
      message: `6-digit code\nPlease enter the code we’ve sent to ${maskEmail(
        email
      )}\nResend code in 10:00`,
    });
  } catch (err) {
    res.status(500).json({ status: "error", message: err.message });
  }
};

// Reset Password
exports.resetPassword = async (req, res) => {
  try {
    const { email, code, newPassword } = req.body;

    const user = await User.findOne({
      where: { email, resetPasswordToken: code },
    });
    if (!user || user.resetPasswordExpiresAt < Date.now()) {
      return res
        .status(400)
        .json({ status: "fail", message: "Invalid or expired token" });
    }

    user.password = await bcrypt.hash(newPassword, 10);
    user.resetPasswordToken = null;
    user.resetPasswordExpiresAt = null;
    await user.save();

    res.json({ status: "success", message: "Password reset successfully" });
  } catch (err) {
    res.status(500).json({ status: "error", message: err.message });
  }
};

exports.logout = (req, res) => {
  let token = req.headers["authorization"];

  if (!token || !token.startsWith("Bearer ")) {
    return res
      .status(400)
      .send({ message: "No token provided or invalid format!" });
  }

  token = token.split(" ")[1];
  blacklistToken(token);

  return res.status(200).send({ message: "Logged out successfully." });
};

// exports.requestResetPassword = async (req, res) => {
//   try {
//     const { phone } = req.body;
//     const user = await User.findOne({ where: { phone } });
//     if (!user) return res.status(404).send({ message: "User not found" });
//     if (!user.telegramChatId) {
//       return res.status(400).send({
//         message:
//           "Telegram not linked. Please start a chat with Simplify Bot ( https://web.telegram.org/k/#@simplifymd_bot ) on Telegram first.",
//       });
//     }

//     // await sendTelegramMessage(
//     //   user.telegramChatId,
//     //   `🔐 To reset your password, please select "🔁 Reset Password" from the menu`
//     // );

//     return res.status(200).send({
//       message:
//         "To complete your password reset, please open Simplify Bot ( https://web.telegram.org/k/#@simplifymd_bot ) on Telegram and follow the instructions sent there.",
//     });
//   } catch (error) {
//     res.status(500).send({ message: error.message });
//   }
// };

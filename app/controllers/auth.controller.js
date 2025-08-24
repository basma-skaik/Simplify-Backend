const db = require("../../db/models");
const config = require("../../config/auth.config");
const User = db.User;
const Loginlog = db.Loginlog;
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { blacklistToken } = require("../middlewares/authJwt");
const Errors = require("../utils/customErrors");
const { sendTelegramMessage } = require("../utils/telegramBot");
const crypto = require("crypto");

exports.signup = async (req, res) => {
  const t = await db.sequelize.transaction();
  try {
    const { fullName, phone, password } = req.body;

    const existingUser = await User.findOne({ where: { phone } });
    if (existingUser) {
      return res.status(400).send({ message: "User already registered" });
    }
    const hashedPassword = bcrypt.hashSync(password, 10);

    const code = crypto.randomBytes(3).toString("hex");

    const user = await User.create(
      {
        fullName,
        password: hashedPassword,
        phone,
        isVerified: false,
        verificationCode: code,
        telegramChatId: null,
      },
      { transaction: t }
    );

    await t.commit();

    res.status(201).send({
      message: `User registered successfully with phone: ${user.phone} ! Please start a chat with our Simplify Bot on Telegram ( https://web.telegram.org/k/#@simplifymd_bot ) Click verification buttom then send this code to the bot to verify your account: ${code}`,
    });
  } catch (error) {
    await t.rollback();

    // Handle duplicate phone (race condition safe)
    if (error.name === "SequelizeUniqueConstraintError") {
      return res.status(400).send({
        message: "User already registered with this phone number",
      });
    }

    res.status(500).send({
      message: error.message,
    });
  }
};

exports.login = async (req, res) => {
  try {
    const { phone, password, rememberMe } = req.body;

    const user = await User.findOne({ where: { phone } });

    if (!user) {
      const error = Errors.NotFoundError("User", phone);
      return res.status(error.status).send({ message: error.message });
    }

    if (!user.isVerified) {
      return res.status(403).send({ message: "Account not verified!" });
    }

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
      { id: user.userId, role: user.role },
      config.secret,
      {
        expiresIn: rememberMe ? "30d" : "1d", // Optional: use '30d' and '1d' format
      }
    );

    res
      .cookie("accessToken", token, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        maxAge: rememberMe ? 30 * 24 * 60 * 60 * 1000 : 24 * 60 * 60 * 1000, // 30 days or 1 day
      })
      .status(200)
      .send({
        id: user.userId,
        fullName: user.fullName,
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

exports.requestResetPassword = async (req, res) => {
  try {
    const { phone } = req.body;
    const user = await User.findOne({ where: { phone } });
    if (!user) return res.status(404).send({ message: "User not found" });
    if (!user.telegramChatId) {
      return res.status(400).send({
        message:
          "Telegram not linked. Please start a chat with Simplify Bot ( https://web.telegram.org/k/#@simplifymd_bot ) on Telegram first.",
      });
    }

    await sendTelegramMessage(
      user.telegramChatId,
      `🔐 To reset your password, please select "🔁 Reset Password" from the menu`
    );

    return res.status(200).send({
      message:
        "To complete your password reset, please open Simplify Bot ( https://web.telegram.org/k/#@simplifymd_bot ) on Telegram and follow the instructions sent there.",
    });
  } catch (error) {
    res.status(500).send({ message: error.message });
  }
};

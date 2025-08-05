if (process.env.NODE_ENV === "production") {
  const TelegramBot = require("node-telegram-bot-api");
  const db = require("../../db/models");
  const User = db.User;
  const Student = db.Student;
  const Update = db.Update;
  const bcrypt = require("bcryptjs");
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const bot = new TelegramBot(token, { polling: true });
  const sessionState = {};
  /**
   * Normalize phone number (remove + if exists)
   */
  function normalizePhoneForLookup(phone) {
    return phone?.startsWith("+") ? phone.slice(1) : phone;
  }

  /**
   * Generate a random 6-digit code
   */
  function generateVerificationCode() {
    return Math.floor(100000 + Math.random() * 900000).toString();
  }

  /**
   * Send message to Telegram user
   */
  async function sendTelegramMessage(chatId, message, options = {}) {
    try {
      await bot.sendMessage(chatId, message, options);
    } catch (error) {
      console.error("Telegram send message error:", error);
      if (error.response?.body?.description === "Bad Request: chat not found") {
        console.error(
          `Chat ID ${chatId} not found. Make sure the user has started the bot.`
        );
      }
    }
  }

  /**
   * Send media (photo or document) to Telegram user with optional caption
   * @param {number|string} chatId - Telegram chat ID
   * @param {string|Buffer|Stream} mediaPathOrStream - Path to media file or Buffer or Stream
   * @param {string} [caption] - Optional caption for the media
   * @param {string} [type='photo'] - Type of media: 'photo' or 'document' (default photo)
   */
  async function sendTelegramMedia(
    chatId,
    mediaPathOrStream,
    caption = "",
    type = "photo"
  ) {
    try {
      if (type === "photo") {
        await bot.sendPhoto(chatId, mediaPathOrStream, {
          caption,
          parse_mode: "Markdown",
        });
      } else if (type === "document") {
        await bot.sendDocument(chatId, mediaPathOrStream, {
          caption,
          parse_mode: "Markdown",
        });
      } else {
        console.warn(
          `Unsupported media type: ${type}. Sending as text message.`
        );
        await sendTelegramMessage(chatId, caption);
      }
    } catch (error) {
      console.error("Telegram send media error:", error);
    }
  }

  /**
   * Send the main menu with inline buttons
   */
  function sendMainMenu(chatId) {
    const explanation = `👋 Welcome to Simplify MD Bot!\n\nChoose what you need:\n\n🔐 Verification – to activate your student account\n🔁 Reset Password – to make a new password\n📢 Updates – to see what's new`;
    const menu = {
      reply_markup: {
        inline_keyboard: [
          [{ text: "🔐 Verification", callback_data: "VERIFY" }],
          [{ text: "🔁 Reset Password", callback_data: "FORGOT_PASSWORD" }],
          [{ text: "📢 Updates", callback_data: "UPDATES" }],
        ],
      },
    };

    sendTelegramMessage(chatId, explanation).then(() =>
      sendTelegramMessage(chatId, "👇 Please choose an option:", menu)
    );
  }

  // === Handle Text Messages ===
  bot.on("message", async (msg) => {
    const chatId = msg.chat.id;
    const text = msg.text?.trim();
    if (!text) return;
    const lowerText = text.toLowerCase();

    try {
      // === Step: Waiting for Password After Code Verified ===
      if (sessionState[chatId]?.step === "AWAITING_NEW_PASSWORD") {
        const user = await User.findOne({ where: { telegramChatId: chatId } });
        if (!user) {
          delete sessionState[chatId];
          return sendTelegramMessage(
            chatId,
            "❌ Session expired. Please restart."
          );
        }

        if (text.length < 6) {
          return sendTelegramMessage(
            chatId,
            "⚠️ Password must be at least 6 characters."
          );
        }

        user.password = await bcrypt.hash(text, 10);
        user.verificationCode = null;
        user.verificationCodeExpiresAt = null;
        await user.save();

        delete sessionState[chatId];
        await sendTelegramMessage(chatId, "✅ Password successfully reset.");
        return sendMainMenu(chatId);
      }

      // === Step: Check Verification Code ===
      if (
        /^\d{6}$/.test(text) &&
        sessionState[chatId]?.step === "AWAITING_RESET_CODE"
      ) {
        const user = await User.findOne({ where: { telegramChatId: chatId } });
        if (!user)
          return sendTelegramMessage(
            chatId,
            `❌ Please go back to the "Forgot Password" page on the website. and start the process again.`
          );

        const now = new Date();
        if (
          user.verificationCode !== text ||
          !user.verificationCodeExpiresAt ||
          now > user.verificationCodeExpiresAt
        ) {
          return sendTelegramMessage(
            chatId,
            "❌ Invalid or expired verification code."
          );
        }

        sessionState[chatId].step = "AWAITING_NEW_PASSWORD";
        return sendTelegramMessage(
          chatId,
          "✅ Code verified. Now, please send your new password:"
        );
      }

      // === Show Menu if Start/Menu/Hi ===
      if (
        lowerText === "/start" ||
        lowerText === "hi" ||
        lowerText === "/menu"
      ) {
        return sendMainMenu(chatId);
      }

      // === Phone Number Handling ===
      if (/^\+?\d{7,15}$/.test(text)) {
        const normalizedPhone = normalizePhoneForLookup(text);
        const user = await User.findOne({
          where: db.Sequelize.or({ phone: text }, { phone: normalizedPhone }),
        });

        if (!user) {
          return sendTelegramMessage(
            chatId,
            "❌ No user found with that phone number."
          );
        }

        // Check if another user already has this telegram_chat_id
        const existingByChatId = await User.findOne({
          where: {
            telegramChatId: chatId,
            userId: { [db.Sequelize.Op.ne]: user.userId }, // not this user
          },
        });

        if (existingByChatId) {
          return sendTelegramMessage(
            chatId,
            "❌ This Telegram account is already linked to another user. Please contact support if you believe this is a mistake."
          );
        }

        // Safe to assign now
        user.telegramChatId = chatId;

        if (user.isVerified) {
          await user.save();
          return sendTelegramMessage(
            chatId,
            `✅ Your account is already verified, ${user.fullName}.`
          ).then(() => sendMainMenu(chatId));
        }

        const code = generateVerificationCode();
        const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes
        user.verificationCode = code;
        user.verificationCodeExpiresAt = expiresAt;
        await user.save();

        return sendTelegramMessage(
          chatId,
          `📨 Hello ${user.fullName}, your verification code is: ${code}\n\n It will expire in 10 minutes. Please send this code to verify your account.`
        );
      }

      // === 6-digit Verification Code Handling ===
      if (/^\d{6}$/.test(text)) {
        const user = await User.findOne({ where: { telegramChatId: chatId } });

        if (!user) {
          return sendTelegramMessage(
            chatId,
            "❗ Please send your phone number first."
          );
        }

        if (user.isVerified) {
          return sendTelegramMessage(
            chatId,
            "✅ Your account is already verified."
          ).then(() => sendMainMenu(chatId));
        }

        const now = new Date();
        if (
          user.verificationCode !== text ||
          !user.verificationCodeExpiresAt ||
          now > user.verificationCodeExpiresAt
        ) {
          return sendTelegramMessage(
            chatId,
            "❌ Invalid or expired verification code."
          );
        }

        user.isVerified = true;
        user.verificationCode = null;
        user.verificationCodeExpiresAt = null;
        await user.save();

        if (user.role !== "student") {
          return sendTelegramMessage(
            chatId,
            "⚠️ Your role is not supported for student verification."
          ).then(() => sendMainMenu(chatId));
        }

        const existingStudent = await Student.findOne({
          where: { userId: user.userId },
        });
        if (existingStudent) {
          return sendTelegramMessage(
            chatId,
            "👤 Student profile already exists for your account."
          ).then(() => sendMainMenu(chatId));
        }

        await Student.create({
          userId: user.userId,
          createdBy: process.env.ADMIN_ID,
          updatedBy: process.env.ADMIN_ID,
        });

        return sendTelegramMessage(
          chatId,
          `🎉 Congratulations ${user.fullName}, your account has been verified and student profile created successfully!`
        ).then(() => sendMainMenu(chatId));
      }

      // === Fallback for Unknown Input ===
      return sendTelegramMessage(
        chatId,
        "❓ I didn't understand that. You can type /menu to see your options."
      );
    } catch (error) {
      console.error("Bot error:", error);
    }
  });

  // === Handle Inline Button Presses ===
  bot.on("callback_query", async (callbackQuery) => {
    const chatId = callbackQuery.message.chat.id;
    const action = callbackQuery.data;

    try {
      if (action === "VERIFY") {
        return sendTelegramMessage(
          chatId,
          `📱 Please enter your phone number in international format to start verification.

Make sure to include the country code at the beginning (with a + sign).
For example, if you're from Egypt, enter your number like:
➡️ +20XXXXXXXXXX
❗ Numbers without a country code will not be accepted.`
        );
      }

      if (action === "FORGOT_PASSWORD") {
        const user = await User.findOne({ where: { telegramChatId: chatId } });
        if (!user)
          return sendTelegramMessage(
            chatId,
            "❌ No user linked to this Telegram account."
          );

        const code = generateVerificationCode();
        const expiresAt = new Date(Date.now() + 10 * 60 * 1000);
        user.verificationCode = code;
        user.verificationCodeExpiresAt = expiresAt;
        await user.save();

        sessionState[chatId] = { step: "AWAITING_RESET_CODE" };

        return sendTelegramMessage(
          chatId,
          `🔁 *Password Reset*\n\nYour reset code is: *${code}*\n\n📩 Please send this code now. After it's verified, you'll be asked to send a new password.`,
          { parse_mode: "Markdown" }
        );
      }

      if (action === "UPDATES") {
        const latestUpdate = await Update.findOne({
          order: [["createdAt", "DESC"]],
        });

        if (!latestUpdate) {
          await sendTelegramMessage(
            chatId,
            "📭 No updates available at the moment."
          );
          return sendMainMenu(chatId);
        }

        const updateMessage = `📢 *Latest Update*\n\n*${latestUpdate.title}*\n${latestUpdate.message}`;

        if (latestUpdate.media) {
          await sendTelegramMedia(
            chatId,
            latestUpdate.media,
            updateMessage,
            "photo"
          );
        } else {
          await sendTelegramMessage(chatId, updateMessage, {
            parse_mode: "Markdown",
          });
        }

        return sendMainMenu(chatId);
      }
    } catch (error) {
      console.error("Callback error:", error);
    }
  });

  module.exports = {
    bot,
    sendTelegramMessage,
    sendTelegramMedia,
  };
}

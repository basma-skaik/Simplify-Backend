// if (process.env.NODE_ENV === "production") {
//   const TelegramBot = require("node-telegram-bot-api");
//   const db = require("../../db/models");
//   const User = db.User;
//   const Student = db.Student;
//   const Update = db.Update;
//   const bcrypt = require("bcryptjs");
//   const token = process.env.TELEGRAM_BOT_TOKEN;
//   const bot = new TelegramBot(token, { polling: true });
//   const sessionState = {};

//   // === Helpers ===
//   async function sendTelegramMessage(chatId, message, options = {}) {
//     try {
//       await bot.sendMessage(chatId, message, options);
//     } catch (error) {
//       console.error("Telegram send message error:", error);
//     }
//   }

//   async function sendTelegramMedia(
//     chatId,
//     mediaPathOrStream,
//     caption = "",
//     type = "photo"
//   ) {
//     try {
//       if (type === "photo") {
//         await bot.sendPhoto(chatId, mediaPathOrStream, {
//           caption,
//           parse_mode: "Markdown",
//         });
//       } else if (type === "document") {
//         await bot.sendDocument(chatId, mediaPathOrStream, {
//           caption,
//           parse_mode: "Markdown",
//         });
//       } else {
//         await sendTelegramMessage(chatId, caption);
//       }
//     } catch (error) {
//       console.error("Telegram send media error:", error);
//     }
//   }

//   function sendMainMenu(chatId) {
//     const explanation = `👋 Welcome to Simplify MD Bot!\n\nChoose what you need:\n\n🔐 Verification – to activate your student account\n🔁 Reset Password – to make a new password\n📢 Updates – to see what's new`;
//     const menu = {
//       reply_markup: {
//         inline_keyboard: [
//           [{ text: "🔐 Verification", callback_data: "VERIFY" }],
//           [{ text: "🔁 Reset Password", callback_data: "FORGOT_PASSWORD" }],
//           [{ text: "📢 Updates", callback_data: "UPDATES" }],
//         ],
//       },
//     };

//     sendTelegramMessage(chatId, explanation).then(() =>
//       sendTelegramMessage(chatId, "👇 Please choose an option:", menu)
//     );
//   }

//   // === Handle Text Messages ===
//   bot.on("message", async (msg) => {
//     const chatId = msg.chat.id;
//     const text = msg.text?.trim();
//     if (!text) return;
//     const lowerText = text.toLowerCase();

//     try {
//       // === Step: Waiting for Password After Forgot Password ===
//       if (sessionState[chatId]?.step === "AWAITING_NEW_PASSWORD") {
//         const user = await User.findOne({ where: { telegramChatId: chatId } });
//         if (!user) {
//           delete sessionState[chatId];
//           return sendTelegramMessage(
//             chatId,
//             "❌ Session expired. Please restart."
//           );
//         }

//         if (text.length < 6) {
//           return sendTelegramMessage(
//             chatId,
//             "⚠️ Password must be at least 6 characters."
//           );
//         }

//         user.password = await bcrypt.hash(text, 10);
//         await user.save();

//         delete sessionState[chatId];
//         await sendTelegramMessage(chatId, "✅ Password successfully reset.");
//         return sendMainMenu(chatId);
//       }

//       // === Step: Waiting for Phone Number Verification ===
//       if (sessionState[chatId]?.step === "AWAITING_PHONE_NUMBER") {
//         const user = await User.findOne({ where: { phone: text } });
//         if (!user) {
//           return sendTelegramMessage(
//             chatId,
//             "❌ No account found with that phone number. Please try again."
//           );
//         }

//         user.telegramChatId = chatId;
//         user.isVerified = true;
//         await user.save();

//         delete sessionState[chatId];

//         if (user.role === "student") {
//           const existingStudent = await Student.findOne({
//             where: { userId: user.userId },
//           });
//           if (!existingStudent) {
//             await Student.create({
//               userId: user.userId,
//               createdBy: process.env.ADMIN_ID,
//               updatedBy: process.env.ADMIN_ID,
//             });
//           }
//         }

//         await sendTelegramMessage(
//           chatId,
//           `🎉 Congratulations ${user.fullName}, your account has been verified successfully!`
//         );
//         return sendMainMenu(chatId);
//       }

//       // === Handle /start, /menu, hi ===
//       if (
//         lowerText === "/start" ||
//         lowerText === "hi" ||
//         lowerText === "/menu"
//       ) {
//         let user = await User.findOne({ where: { telegramChatId: chatId } });

//         if (user) {
//           await sendTelegramMessage(
//             chatId,
//             `✅ Hi ${user.fullName}, your Telegram is already linked!`
//           );
//         } else {
//           await sendTelegramMessage(
//             chatId,
//             "👋 Welcome! Please click Verification in the menu to link your account."
//           );
//         }

//         return sendMainMenu(chatId);
//       }

//       // === Fallback for Unknown Input ===
//       return sendTelegramMessage(
//         chatId,
//         "❓ I didn't understand that. You can type /menu to see your options."
//       );
//     } catch (error) {
//       console.error("Bot error:", error);
//     }
//   });

//   // === Handle Inline Button Presses ===
//   bot.on("callback_query", async (callbackQuery) => {
//     const chatId = callbackQuery.message.chat.id;
//     const action = callbackQuery.data;

//     try {
//       // === Verification with Phone Number ===
//       if (action === "VERIFY") {
//         const user = await User.findOne({ where: { telegramChatId: chatId } });

//         if (user?.isVerified) {
//           return sendTelegramMessage(
//             chatId,
//             `✅ Your account is already verified, ${user.fullName}.`
//           ).then(() => sendMainMenu(chatId));
//         }

//         sessionState[chatId] = { step: "AWAITING_PHONE_NUMBER" };

//         return sendTelegramMessage(
//           chatId,
//           `🔐 To verify your account:\n\n` +
//             `📱 Please type the phone number you used during signup using this format +20XXXXXXXXXX.`
//         );
//       }

//       // === Forgot Password ===
//       if (action === "FORGOT_PASSWORD") {
//         const user = await User.findOne({ where: { telegramChatId: chatId } });
//         if (!user) {
//           return sendTelegramMessage(
//             chatId,
//             "❌ No user linked to this Telegram account. Please type /start again to link your account."
//           );
//         }

//         sessionState[chatId] = { step: "AWAITING_NEW_PASSWORD" };

//         return sendTelegramMessage(
//           chatId,
//           "🔁 Please send your new password now (minimum 6 characters):"
//         );
//       }

//       // === Updates ===
//       if (action === "UPDATES") {
//         const latestUpdate = await Update.findOne({
//           order: [["createdAt", "DESC"]],
//         });

//         if (!latestUpdate) {
//           await sendTelegramMessage(
//             chatId,
//             "📭 No updates available at the moment."
//           );
//           return sendMainMenu(chatId);
//         }

//         const updateMessage = `📢 *Latest Update*\n\n*${latestUpdate.title}*\n${latestUpdate.message}`;

//         if (latestUpdate.media) {
//           await sendTelegramMedia(
//             chatId,
//             latestUpdate.media,
//             updateMessage,
//             "photo"
//           );
//         } else {
//           await sendTelegramMessage(chatId, updateMessage, {
//             parse_mode: "Markdown",
//           });
//         }

//         return sendMainMenu(chatId);
//       }
//     } catch (error) {
//       console.error("Callback error:", error);
//     }
//   });

//   module.exports = {
//     sendTelegramMessage,
//     sendTelegramMedia,
//   };
// }

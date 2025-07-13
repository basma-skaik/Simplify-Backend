const db = require("../../db/models");
const User = db.User;
const Update = db.Update;
const Errors = require("../utils/customErrors");
const { processCourseContentWithGPT } = require("../utils/openai");
const { extractTextAndImagesFromFile } = require("../utils/fileProcessor");
const {
  sendTelegramMessage,
  sendTelegramMedia,
} = require("../utils/telegramBot");
const { downloadFileFromUrl, safeDelete } = require("../utils/s3Downloader");

exports.testRelationship = async (req, res) => {
  try {
    const userId = req.params.userId;
    const user = await User.findByPk(userId, {
      include: ["studentProfile"],
    });
    console.log(user.studentProfile);
    res.status(200).send("relationship is correct!");
  } catch (err) {
    const error = Errors.InternalServerError(err);
    return res
      .status(error.status)
      .send({ message: error.message, details: error.details });
  }
};

exports.generateStructuredCourse = async (req, res) => {
  try {
    const files = req.fileLocations;

    if (!files || files.length === 0) {
      return res.status(400).json({ message: "No files uploaded" });
    }

    const allText = [];

    // Process each file one by one (sequentially)
    for (const url of files) {
      const localPath = await downloadFileFromUrl(url);
      const content = await extractTextAndImagesFromFile(localPath); // Wait for each file to be processed synchronously
      allText.push(content); // Store the content for the file
      safeDelete(localPath);
    }

    const combinedContent = allText.join("\n\n");

    const structuredText = await processCourseContentWithGPT(combinedContent, {
      preserveVerbatim: true,
    });

    console.log("OpenAI response received:", structuredText);

    console.log("OpenAI utils loaded:", typeof processCourseContentWithGPT);

    // Optional: Save to DB or return only
    res.status(200).send({
      message: "Course structured successfully",
      data: structuredText.trim(),
    });
  } catch (error) {
    console.error("OpenAI error:", error);

    // Handle timeout or other issues more specifically
    if (error.code === "EPIPE") {
      return res.status(500).send({
        message: "Network or connection error with OpenAI API",
        error: error.message,
      });
    }
    res
      .status(500)
      .send({ message: "Failed to process content", error: error.message });
  }
};

exports.createUpdate = async (req, res) => {
  try {
    const adminId = req.user.userId;
    const { title, message } = req.body;

    if (!title || !message) {
      return res
        .status(400)
        .json({ message: "Title and message are required." });
    }

    if (req.file && req.file.location) {
      media = req.file.location;
    }

    // Save the update in DB including media path if any
    const newUpdate = await Update.create({
      title,
      message,
      media,
      createdBy: adminId,
      createdAt: new Date(),
    });

    // Fetch all verified users with telegramChatId
    const users = await User.findAll({
      where: {
        isVerified: true,
        telegramChatId: { [db.Sequelize.Op.ne]: null },
      },
    });

    // Telegram message text (markdown)
    const telegramMessage = `📢 *New Update*\n\n*${title}*\n${message}`;

    // Send message (with media if exists) to all verified users
    for (const user of users) {
      if (user.telegramChatId) {
        if (media) {
          // Send media with caption
          await sendTelegramMedia(
            user.telegramChatId,
            media,
            telegramMessage,
            "photo"
          );
        } else {
          // Send text message only
          await sendTelegramMessage(user.telegramChatId, telegramMessage, {
            parse_mode: "Markdown",
          });
        }
      }
    }

    res.status(201).json({
      message: "Update created and sent successfully.",
      data: {
        newUpdate,
      },
    });
  } catch (error) {
    console.error("Error creating update:", error);
    res.status(500).json({ message: "Internal server error." });
  }
};

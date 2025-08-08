const db = require("../../db/models");
const User = db.User;
const Update = db.Update;
const Errors = require("../utils/customErrors");
const {
  processCourseContentWithGPT,
  generateSummaryFromText,
} = require("../utils/openai");
const { extractTextAndImagesFromFile } = require("../utils/fileProcessor");
const {
  sendTelegramMessage,
  sendTelegramMedia,
} = require("../utils/telegramBot");
const { downloadFileFromUrl, safeDelete } = require("../utils/s3Downloader");
const os = require("os");
const path = require("path");
const fs = require("fs/promises");

async function saveBufferToTempFile(fileObj) {
  const tempPath = path.join(
    os.tmpdir(),
    `${Date.now()}-${fileObj.originalname}`
  );
  await fs.writeFile(tempPath, fileObj.buffer);
  return tempPath;
}

exports.generateStructuredCourse = async (req, res) => {
  try {
    console.log("req.files:", req.files);
    // Get slide files and all uploaded files' URLs
    const slideFiles = req.files?.slides || [];

    // Collect local paths of all files (from location URL or buffer saved locally)
    const allFilesLocalPaths = [];

    // Process each category of files
    for (const field of ["slides", "pastExamQuestions", "records"]) {
      const filesArray = req.files?.[field] || [];
      for (const fileObj of filesArray) {
        if (fileObj.location) {
          // Download from S3 URL to local temp path
          const localPath = await downloadFileFromUrl(fileObj.location);
          allFilesLocalPaths.push(localPath);
        } else if (fileObj.buffer) {
          // Save buffer to local temp file
          const localPath = await saveBufferToTempFile(fileObj);
          allFilesLocalPaths.push(localPath);
        } else {
          console.warn(
            `File in ${field} missing both location and buffer:`,
            fileObj
          );
        }
      }
    }

    if (allFilesLocalPaths.length === 0) {
      return res.status(400).json({ message: "No files uploaded" });
    }
    // Step 2: Extract text content from slide files only for summary
    const slideTexts = [];
    for (const slideFile of slideFiles) {
      let localPath;
      if (slideFile.location) {
        localPath = await downloadFileFromUrl(slideFile.location);
      } else if (slideFile.buffer) {
        localPath = await saveBufferToTempFile(slideFile);
      } else {
        console.warn(
          "Slide file missing location and buffer, skipping:",
          slideFile
        );
        continue;
      }
      const content = await extractTextAndImagesFromFile(localPath);
      slideTexts.push(content);
      safeDelete(localPath);
    }
    const combinedSlideContent = slideTexts.join("\n\n");

    // Step 3: Extract text from all files for structured course (as before)
    const allText = [];

    // Process each file one by one (sequentially)
    for (const localPath of allFilesLocalPaths) {
      const content = await extractTextAndImagesFromFile(localPath);
      allText.push(content);
      safeDelete(localPath);
    }

    const combinedContent = allText.join("\n\n");

    // Step 4: Call processCourseContentWithGPT with all content for structured text
    const structuredText = await processCourseContentWithGPT(combinedContent, {
      preserveVerbatim: true,
    });

    // Step 5: Generate summary from slides only
    const summary = await generateSummaryFromText(combinedSlideContent);

    console.log(
      "Course structured and slides summarized successfully:",
      `${structuredText} \n ${summary}`
    );

    console.log("OpenAI utils loaded:", typeof processCourseContentWithGPT);

    // Optional: Save to DB or return only
    res.status(200).send({
      message: "Course structured successfully",
      data: {
        structuredText,
        summary,
      },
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

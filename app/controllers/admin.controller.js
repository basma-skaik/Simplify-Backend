const db = require("../../db/models");
const User = db.User;
const Update = db.Update;
const Lecture = db.Lecture;
const Subject = db.Subject;
const University = db.University;
const Library = db.Library;
const Subscription = db.Subscription;
const Student = db.Student;
const Errors = require("../utils/customErrors");
const {
  processCourseContentWithGPT,
  generateSummaryFromText,
} = require("../utils/openai");
const { extractTextAndImagesFromFile } = require("../utils/fileProcessor");
// const {
//   sendTelegramMessage,
//   sendTelegramMedia,
// } = require("../utils/telegramBot");
const { downloadFileFromUrl, safeDelete } = require("../utils/s3Downloader");
const markdownToStyledHtml = require("../utils/markdownToStyledHtml");
const os = require("os");
const path = require("path");
const fs = require("fs/promises");
const puppeteer = require("puppeteer");

const { S3Client, PutObjectCommand } = require("@aws-sdk/client-s3");

const CLOUDFRONT_DOMAIN = process.env.CLOUDFRONT_DOMAIN;
const S3_BUCKET_NAME = process.env.S3_BUCKET_NAME;
const REGION = process.env.AWS_REGION;

const s3 = new S3Client({ region: REGION });

// Helper to upload a buffer to S3, returns the key
async function uploadBufferToS3(buffer, filename, contentType) {
  const key = `uploads/${Date.now()}-${filename.replace(/\s+/g, "_")}`;
  await s3.send(
    new PutObjectCommand({
      Bucket: S3_BUCKET_NAME,
      Key: key,
      Body: buffer,
      ContentType: contentType,
    })
  );
  return key;
}

// Save a file buffer to a temp local file
async function saveBufferToTempFile(buffer, originalName) {
  const tempPath = path.join(os.tmpdir(), `${Date.now()}-${originalName}`);
  await fs.writeFile(tempPath, buffer);
  return tempPath;
}

exports.generateStructuredCourse = async (req, res) => {
  try {
    const userId = req.user.userId;
    const { subjectId } = req.params;

    const subject = await Subject.findOne({
      where: { subjectId, deletedAt: null },
    });

    if (!subject) {
      const error = Errors.NotFoundError("Subject", subjectId);
      return res.status(error.status).json({ message: error.message });
    }

    console.log("req.files:", req.files);
    console.log("Uploaded S3 keys:", req.s3Keys);

    // Use s3Keys from middleware to get uploaded file keys
    const slidesKeys = req.s3Keys?.slides || [];
    const pastExamQuestionsKeys = req.s3Keys?.pastExamQuestions || [];
    const recordsKeys = req.s3Keys?.records || [];

    // Collect local paths of all files (download from S3)
    const allFilesLocalPaths = [];

    for (const key of [
      ...slidesKeys,
      ...pastExamQuestionsKeys,
      ...recordsKeys,
    ]) {
      const s3Url = `https://${CLOUDFRONT_DOMAIN}/${key}`;
      const localPath = await downloadFileFromUrl(s3Url);
      allFilesLocalPaths.push(localPath);
    }

    if (allFilesLocalPaths.length === 0) {
      return res.status(400).json({ message: "No files uploaded" });
    }

    // Extract text from all files for structured course
    const allText = [];

    for (const localPath of allFilesLocalPaths) {
      const content = await extractTextAndImagesFromFile(localPath);
      allText.push(content);
      await safeDelete(localPath);
    }

    const combinedContent = allText.join("\n\n");

    // Process with GPT
    const structuredText = await processCourseContentWithGPT(combinedContent, {
      preserveVerbatim: true,
    });

    // Convert markdown to styled HTML
    const styledHtml = markdownToStyledHtml(structuredText);

    // // Generate PDF from HTML using Puppeteer with timeout disabled and domcontentloaded event
    // const browser = await puppeteer.launch({
    //   headless: true,
    //   args: ["--no-sandbox", "--disable-setuid-sandbox"],
    // });
    // const page = await browser.newPage();

    // await page.setContent(styledHtml, {
    //   waitUntil: "domcontentloaded",
    //   timeout: 0, // disable timeout to prevent navigation timeout errors
    // });

    // // Generate PDF
    // const pdfBuffer = await page.pdf({ format: "A4" });

    // await browser.close();

    // // Use first slide file name or fallback
    // const slideFiles = req.files?.slides || [];
    // let lectureName = "Lecture";

    // if (slideFiles.length) {
    //   lectureName = path.parse(slideFiles[0].originalname).name;
    // }

    // // Upload PDF to S3 and get the key
    // const pdfKey = await uploadBufferToS3(
    //   pdfBuffer,
    //   `${lectureName} 3G Lecture Slide.pdf`,
    //   "application/pdf"
    // );

    // Create Lecture record
    const newLecture = await Lecture.create({
      name: lectureName,
      summary: null,
      // lecture3g: pdfKey,
      lecture3g: styledHtml,
      slides: slidesKeys,
      pastExamQuestions: pastExamQuestionsKeys,
      records: recordsKeys,
      subjectId,
      createdBy: userId,
      createdAt: new Date(),
    });

    // Respond immediately
    res.status(201).json({
      message: "Lecture created and course structured successfully.",
      data: {
        lecture: newLecture,
        structuredText,
      },
    });

    // Asynchronously generate summary from slides and update lecture
    (async () => {
      try {
        const slideTexts = [];
        for (const slideFile of slideFiles) {
          let localPath;
          if (slideFile.location) {
            const key =
              slideFile.key || new URL(slideFile.location).pathname.slice(1);
            const s3Url = `https://${CLOUDFRONT_DOMAIN}/${key}`;
            localPath = await downloadFileFromUrl(s3Url);
          } else if (slideFile.buffer) {
            localPath = await saveBufferToTempFile(
              slideFile.buffer,
              slideFile.originalname
            );
          } else {
            continue;
          }
          const content = await extractTextAndImagesFromFile(localPath);
          slideTexts.push(content);
          await safeDelete(localPath);
        }

        const combinedSlideContent = slideTexts.join("\n\n");
        if (combinedSlideContent.trim()) {
          const summary = await generateSummaryFromText(combinedSlideContent);
          await newLecture.update({ summary });
        }
      } catch (asyncErr) {
        console.error(
          "Error generating/updating summary asynchronously:",
          asyncErr
        );
      }
    })();
  } catch (error) {
    console.error("OpenAI error:", error);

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

// exports.createUpdate = async (req, res) => {
//   try {
//     const adminId = req.user.userId;
//     const { title, message } = req.body;

//     if (!title || !message) {
//       return res
//         .status(400)
//         .json({ message: "Title and message are required." });
//     }

//     let media = null;
//     if (req.file && req.file.location) {
//       media = req.file.location;
//     }

//     // Save the update in DB including media path if any
//     const newUpdate = await Update.create({
//       title,
//       message,
//       media,
//       createdBy: adminId,
//       createdAt: new Date(),
//     });

//     // Fetch all verified users with telegramChatId
//     const users = await User.findAll({
//       where: {
//         isVerified: true,
//         telegramChatId: { [db.Sequelize.Op.ne]: null },
//       },
//     });

//     // Telegram message text (markdown)
//     const telegramMessage = `📢 *New Update*\n\n*${title}*\n${message}`;

//     // Send message (with media if exists) to all verified users
//     for (const user of users) {
//       if (user.telegramChatId) {
//         if (media) {
//           // Send media with caption
//           await sendTelegramMedia(
//             user.telegramChatId,
//             media,
//             telegramMessage,
//             "photo"
//           );
//         } else {
//           // Send text message only
//           await sendTelegramMessage(user.telegramChatId, telegramMessage, {
//             parse_mode: "Markdown",
//           });
//         }
//       }
//     }

//     res.status(201).json({
//       message: "Update created and sent successfully.",
//       data: {
//         newUpdate,
//       },
//     });
//   } catch (error) {
//     console.error("Error creating update:", error);
//     res.status(500).json({ message: "Internal server error." });
//   }
// };

exports.getDashboardStats = async (req, res) => {
  try {
    const totalUniversities = await University.count("university_id");
    const totalLibraries = await Library.count("library_id");
    const totalSubjects = await Subject.count("subject_id");
    const totalLectures = await Lecture.count("lecture_id");
    const totalStudents = await Student.count("student_id");
    const totalSubscriptions = await Subscription.count("subscription_id");

    const now = new Date();
    const startOfThisMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const endOfThisMonth = new Date(
      now.getFullYear(),
      now.getMonth() + 1,
      0,
      23,
      59,
      59
    );

    const startOfLastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const endOfLastMonth = new Date(
      now.getFullYear(),
      now.getMonth(),
      0,
      23,
      59,
      59
    );

    const revenueThisMonth = await Subscription.sum("paymentAmount", {
      where: {
        isPaid: true,
        createdAt: {
          [db.Sequelize.Op.between]: [startOfThisMonth, endOfThisMonth],
        },
      },
    });

    const revenueLastMonth = await Subscription.sum("paymentAmount", {
      where: {
        isPaid: true,
        createdAt: {
          [db.Sequelize.Op.between]: [startOfLastMonth, endOfLastMonth],
        },
      },
    });

    const totalRevenue = await Subscription.sum("paymentAmount", {
      where: { isPaid: true },
    });

    res.status(200).json({
      success: true,
      data: {
        totalUniversities,
        totalLibraries,
        totalSubjects,
        totalLectures,
        totalStudents,
        totalSubscriptions,
        revenueThisMonth: revenueThisMonth || 0,
        revenueLastMonth: revenueLastMonth || 0,
        totalRevenue: totalRevenue || 0,
      },
    });
  } catch (err) {
    console.error(err);
    res
      .status(500)
      .json({ success: false, message: "Failed to fetch dashboard stats" });
  }
};

const db = require("../../db/models");
const Subject = db.Subject;
const Lecture = db.Lecture;
const upload = require("../middlewares/fileUpload");
const Errors = require("../utils/customErrors");
const { getSignedDownloadUrl } = require("../utils/s3Utils");

const CLOUDFRONT_DOMAIN = process.env.CLOUDFRONT_DOMAIN;

exports.getLectures = async (req, res) => {
  try {
    const { subjectId } = req.params;

    const subject = await Subject.findOne({
      where: { subjectId, deletedAt: null },
    });

    if (!subject) {
      const error = Errors.NotFoundError("Subject", subjectId);
      return res.status(error.status).json({ message: error.message });
    }

    const lectures = await Lecture.findAll({
      where: {
        subjectId,
        deletedAt: null,
      },
      raw: true,
    });

    const data = lectures.map((lecture) => ({
      lectureId: lecture.lectureId,
      name: lecture.name,
      overview: lecture.overview,
      summary: lecture.summary,
      coverImg: lecture.coverImg,
      // lecture3g: Array.isArray(lecture.lecture3g) ? lecture.lecture3g : [],
      lecture3g: lecture.lecture3g || "",
      slides: Array.isArray(lecture.slides) ? lecture.slides : [],
      pastExamQuestions: Array.isArray(lecture.pastExamQuestions)
        ? lecture.pastExamQuestions
        : [],
      records: Array.isArray(lecture.records) ? lecture.records : [],
      usmle: Array.isArray(lecture.usmle) ? lecture.usmle : [],
      videos: Array.isArray(lecture.videos) ? lecture.videos : [],
      resources: Array.isArray(lecture.resources) ? lecture.resources : [],
      clinicalSkills: lecture.clinicalSkills,
      subjectId: lecture.subjectId,
    }));

    res.status(200).json({ data });
  } catch (err) {
    const error = Errors.InternalServerError(err);
    return res.status(error.status).json({ message: error.message });
  }
};

exports.getLectureById = async (req, res) => {
  try {
    const { lectureId } = req.params;

    const lecture = await Lecture.findOne({
      where: { lectureId, deletedAt: null },
      raw: true,
    });

    if (!lecture) {
      const error = Errors.NotFoundError("Lecture", lectureId);
      return res.status(error.status).json({ message: error.message });
    }

    const data = {
      lectureId: lecture.lectureId,
      name: lecture.name,
      overview: lecture.overview,
      summary: lecture.summary,
      coverImg: lecture.coverImg,
      // lecture3g: Array.isArray(lecture.lecture3g) ? lecture.lecture3g : [],
      lecture3g: lecture.lecture3g || "",
      slides: Array.isArray(lecture.slides) ? lecture.slides : [],
      pastExamQuestions: Array.isArray(lecture.pastExamQuestions)
        ? lecture.pastExamQuestions
        : [],
      records: Array.isArray(lecture.records) ? lecture.records : [],
      usmle: Array.isArray(lecture.usmle) ? lecture.usmle : [],
      videos: Array.isArray(lecture.videos) ? lecture.videos : [],
      resources: Array.isArray(lecture.resources) ? lecture.resources : [],
      clinicalSkills: lecture.clinicalSkills,
      subjectId: lecture.subjectId,
    };

    res.status(200).json({ data });
  } catch (err) {
    const error = Errors.InternalServerError(err);
    return res.status(error.status).json({ message: error.message });
  }
};

exports.createLecture = async (req, res) => {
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

    const {
      name,
      overview,
      summary,
      clinicalSkills,
      resources = [],
      videos = [],
      lecture3g,
    } = req.body;

    if (!name)
      return res.status(400).json({ message: "Lecture name is required." });

    const coverImg = req.s3Keys?.coverImg?.[0]
      ? `https://${CLOUDFRONT_DOMAIN}/${req.s3Keys.coverImg[0]}`
      : null;

    // const lecture3g = req.s3Keys?.lecture3g || []; // all lecture3g files
    const slides = req.s3Keys?.slides || []; // all slides files
    const pastExamQuestions = req.s3Keys?.pastExamQuestions || [];
    const records = req.s3Keys?.records || [];
    const usmle = req.s3Keys?.usmle || [];

    if (!lecture3g)
      return res
        .status(400)
        .json({ message: "Lecture lecture3g is required." });

    const newLecture = await Lecture.create({
      name,
      overview,
      summary,
      coverImg,
      lecture3g,
      slides,
      pastExamQuestions,
      records,
      usmle,
      resources: Array.isArray(resources) ? resources : [resources],
      videos: Array.isArray(videos) ? videos : [videos],
      clinicalSkills,
      subjectId,
      createdBy: userId,
      createdAt: new Date(),
    });

    res.status(201).json({
      message: "Lecture added successfully.",
      data: newLecture,
    });
  } catch (err) {
    console.error("Update Lecture error:", err);
    const error = Errors.InternalServerError(err);
    return res.status(error.status).json({ message: error.message });
  }
};

exports.updateLecture = async (req, res) => {
  try {
    const userId = req.user.userId;
    const { subjectId, lectureId } = req.params;
    const updates = req.body;

    const subject = await Subject.findOne({
      where: { subjectId, deletedAt: null },
    });

    if (!subject) {
      const error = Errors.NotFoundError("Subject", subjectId);
      return res.status(error.status).json({ message: error.message });
    }

    const lecture = await Lecture.findOne({
      where: {
        lectureId,
        deletedAt: null,
      },
    });

    if (!lecture) {
      const error = Errors.NotFoundError("Lecture", lectureId);
      return res.status(error.status).json({ message: error.message });
    }

    // Ensure resources/videos are arrays
    if (typeof updates.videos === "string") {
      updates.videos = [updates.videos];
    }
    if (typeof updates.resources === "string") {
      updates.resources = [updates.resources];
    }

    if (updates.lecture3g) {
      lecture.lecture3g = updates.lecture3g; // just overwrite Markdown text
    }

    // Delete old coverImg if new one uploaded
    if (req.s3Keys?.coverImg?.[0]) {
      if (lecture.coverImg) {
        try {
          const oldKey = lecture.coverImg.split(`${CLOUDFRONT_DOMAIN}/`)[1];
          await upload.deleteFromS3(`https://${CLOUDFRONT_DOMAIN}/${oldKey}`);
        } catch (deleteErr) {
          console.error(
            "Failed to delete old coverImg from S3:",
            deleteErr.message
          );
        }
      }
      updates.coverImg = `https://${CLOUDFRONT_DOMAIN}/${req.s3Keys.coverImg[0]}`;
    }

    // Fields that can have multiple files
    const fileFields = [
      // "lecture3g",
      "slides",
      "pastExamQuestions",
      "records",
      "usmle",
    ];

    // Loop through each multi-file field
    for (const field of fileFields) {
      if (req.s3Keys?.[field]?.length) {
        // If client wants to replace old files, delete them
        if (Array.isArray(lecture[field]) && lecture[field].length) {
          for (const oldItem of lecture[field]) {
            let keyToDelete;
            if (oldItem.startsWith("http")) {
              // It's a full URL, extract the key from the path
              const url = new URL(oldItem);
              keyToDelete = url.pathname.slice(1); // remove leading slash
            } else {
              // It's already a raw key
              keyToDelete = oldItem;
            }

            try {
              await upload.deleteFromS3(keyToDelete);
            } catch (err) {
              console.error(`Failed to delete old ${field}:`, err.message);
            }
          }
        }
        // Save all new files as raw S3 keys (no CloudFront URL)
        updates[field] = req.s3Keys[field];
      }
    }

    Object.assign(lecture, updates);
    lecture.updatedBy = userId;
    lecture.updatedAt = new Date();

    await lecture.save();

    res.status(200).json({
      message: "Lecture updated successfully.",
      data: lecture,
    });
  } catch (err) {
    const error = Errors.InternalServerError(err);
    return res.status(error.status).json({ message: error.message });
  }
};

exports.deleteLecture = async (req, res) => {
  try {
    const userId = req.user.userId;
    const { subjectId, lectureId } = req.params;

    const subject = await Subject.findOne({
      where: { subjectId, deletedAt: null },
    });

    if (!subject) {
      const error = Errors.NotFoundError("Subject", subjectId);
      return res.status(error.status).json({ message: error.message });
    }

    const lecture = await Lecture.findOne({
      where: {
        lectureId,
        deletedAt: null,
      },
    });

    if (!lecture) {
      const error = Errors.NotFoundError("Lecture", lectureId);
      return res.status(error.status).json({ message: error.message });
    }

    lecture.deletedBy = userId;
    lecture.deletedAt = new Date();
    await lecture.save();

    res.status(200).json({
      message: "Lecture deleted successfully.",
      data: lecture,
    });
  } catch (err) {
    const error = Errors.InternalServerError(err);
    return res.status(error.status).json({ message: error.message });
  }
};

exports.downloadLectureFile = async (req, res) => {
  try {
    const { lectureId, field, fileIndex } = req.params;

    const lecture = await Lecture.findOne({
      where: { lectureId, deletedAt: null },
    });

    if (!lecture) {
      return res.status(404).json({ message: "Lecture not found." });
    }

    // Normalize the field value to always be an array
    const fileList = Array.isArray(lecture[field])
      ? lecture[field]
      : [lecture[field]];

    const fileKey = fileList[fileIndex];

    if (!fileKey) {
      return res.status(404).json({ message: "File not found." });
    }

    // Call your getSignedDownloadUrl function (make sure to await)
    const signedUrl = await getSignedDownloadUrl(fileKey);

    res.status(200).json({ downloadUrl: signedUrl });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

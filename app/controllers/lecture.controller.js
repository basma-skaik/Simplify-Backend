const db = require("../../db/models");
const Subject = db.Subject;
const Lecture = db.Lecture;
const upload = require("../middlewares/fileUpload");
const Errors = require("../utils/customErrors");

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
      slide: lecture.slide,
      usmle: lecture.usmle,
      videos: Array.isArray(lecture.videos) ? lecture.videos : [],
      resources: Array.isArray(lecture.resources) ? lecture.resources : [],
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
      coverImgKey: lecture.coverImg,
      slideKey: lecture.slide,
      usmleKey: lecture.usmle,
      videos: Array.isArray(lecture.videos) ? lecture.videos : [],
      resources: Array.isArray(lecture.resources) ? lecture.resources : [],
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
    } = req.body;

    if (!name)
      return res.status(400).json({ message: "Lecture name is required." });

    const coverImg = req.s3Keys?.coverImg?.[0]
      ? `https://${CLOUDFRONT_DOMAIN}/${req.s3Keys.coverImg[0]}`
      : null;

    const slide = req.s3Keys?.slide?.[0] || null;
    const usmle = req.s3Keys?.usmle?.[0] || null;

    if (!slide)
      return res.status(400).json({ message: "Lecture slide is required." });

    const newLecture = await Lecture.create({
      name,
      overview,
      summary,
      coverImg,
      slide,
      usmle,
      resources,
      videos,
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

    if (typeof updates.videos === "string") {
      updates.videos = [updates.videos];
    }
    if (typeof updates.resources === "string") {
      updates.resources = [updates.resources];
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

    // Delete old slide if new one uploaded
    if (req.s3Keys?.slide?.[0]) {
      if (lecture.slide) {
        try {
          await upload.deleteFromS3(
            `https://${CLOUDFRONT_DOMAIN}/${lecture.slide}`
          );
        } catch (err) {
          console.error("Failed to delete old slide from S3:", err.message);
        }
      }
      updates.slide = req.s3Keys.slide[0];
    }

    // Delete old usmle file if new one uploaded
    if (req.s3Keys?.usmle?.[0]) {
      if (lecture.usmle) {
        try {
          await upload.deleteFromS3(
            `https://${CLOUDFRONT_DOMAIN}/${lecture.usmle}`
          );
        } catch (err) {
          console.error(
            "Failed to delete old usmle file from S3:",
            err.message
          );
        }
      }
      updates.usmle = req.s3Keys.usmle[0];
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

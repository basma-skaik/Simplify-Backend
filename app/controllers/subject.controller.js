const db = require("../../db/models");
const Library = db.Library;
const Subject = db.Subject;
const Subscription = db.Subscription;
const upload = require("../middlewares/fileUpload");
const Errors = require("../utils/customErrors");

const CLOUDFRONT_DOMAIN = process.env.CLOUDFRONT_DOMAIN;

exports.getSubjects = async (req, res) => {
  try {
    const { libraryId } = req.params;
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const offset = (page - 1) * limit;

    const library = await Library.findOne({
      where: { libraryId, deletedAt: null },
    });

    if (!library) {
      const error = Errors.NotFoundError("library", libraryId);
      return res.status(error.status).json({ message: error.message });
    }

    let subjectFilter = {
      libraryId,
      deletedAt: null,
    };

    const { rows: subjects, count: total } = await Subject.findAndCountAll({
      where: subjectFilter,
      limit,
      offset,
      raw: true,
      attributes: ["subjectId", "name", "overview", "coverImg", "libraryId"],
    });

    const data = subjects.map((subject) => ({
      subject,
    }));

    res.status(200).json({
      data,
      pagination: {
        total,
        page,
        pages: Math.ceil(total / limit),
      },
    });
  } catch (err) {
    const error = Errors.InternalServerError(err);
    return res.status(error.status).json({ message: error.message });
  }
};

exports.getSubjectById = async (req, res) => {
  try {
    const { subjectId } = req.params;

    const subject = await Subject.findOne({
      where: { subjectId, deletedAt: null },
    });

    if (!subject) {
      const error = Errors.NotFoundError("Subject", subjectId);
      return res.status(error.status).json({ message: error.message });
    }

    return res.status(200).send({
      subjectId: subject.subjectId,
      name: subject.name,
      overview: subject.overview,
      coverImgKey: subject.coverImg,
      libraryId: subject.libraryId,
    });
  } catch (err) {
    const error = Errors.InternalServerError(err);
    return res.status(error.status).json({ message: error.message });
  }
};

exports.createSubject = async (req, res) => {
  try {
    const userId = req.user.userId;
    const { libraryId } = req.params;
    const { name, overview } = req.body;

    const library = await Library.findOne({
      where: { libraryId, deletedAt: null },
    });

    if (!library) {
      const error = Errors.NotFoundError("library", libraryId);
      return res.status(error.status).json({ message: error.message });
    }

    if (!name || !libraryId) {
      return res
        .status(400)
        .json({ message: "Name and libraryId are required." });
    }

    let coverImg = null;
    if (req.file?.key) {
      coverImg = `https://${CLOUDFRONT_DOMAIN}/${req.file.key}`;
    }

    const newSubject = await Subject.create({
      name,
      overview,
      coverImg,
      libraryId,
      createdBy: userId,
      createdAt: new Date(),
    });

    res.status(201).json({
      message: "Subject created successfully.",
      data: newSubject,
    });
  } catch (err) {
    const error = Errors.InternalServerError(err);
    return res.status(error.status).json({ message: error.message });
  }
};

exports.updateSubject = async (req, res) => {
  try {
    const userId = req.user.userId;
    const { subjectId, libraryId } = req.params;
    const updateFields = req.body;
    updateFields.libraryId = libraryId;

    const library = await Library.findOne({
      where: { libraryId, deletedAt: null },
    });

    if (!library) {
      const error = Errors.NotFoundError("library", libraryId);
      return res.status(error.status).json({ message: error.message });
    }

    // Find the subject to update
    const subject = await Subject.findOne({
      where: { subjectId, deletedAt: null },
    });
    if (!subject) {
      const error = Errors.NotFoundError("Subject", subjectId);
      return res.status(error.status).json({ message: error.message });
    }

    // Delete old image from S3 if it exists and a new one is uploaded
    if (req.file?.key) {
      // Delete old image from S3 if needed
      if (subject.coverImg) {
        const oldKey = subject.coverImg.split(`${CLOUDFRONT_DOMAIN}/`)[1];
        try {
          await upload.deleteFromS3(`https://${CLOUDFRONT_DOMAIN}/${oldKey}`);
        } catch (deleteErr) {
          console.error(
            "Failed to delete old image from S3:",
            deleteErr.message
          );
        }
      }

      subject.coverImg = `https://${CLOUDFRONT_DOMAIN}/${req.file.key}`;
    }

    Object.assign(subject, updateFields);
    subject.updatedBy = userId;
    subject.updatedAt = new Date();

    await subject.save();

    res.status(200).json({
      message: "Subject updated successfully.",
      data: subject,
    });
  } catch (err) {
    const error = Errors.InternalServerError(err);
    return res.status(error.status).json({ message: error.message });
  }
};

exports.deleteSubject = async (req, res) => {
  try {
    const userId = req.user.userId;
    const { subjectId, libraryId } = req.params;

    const library = await Library.findOne({
      where: { libraryId, deletedAt: null },
    });

    if (!library) {
      const error = Errors.NotFoundError("library", libraryId);
      return res.status(error.status).json({ message: error.message });
    }

    const subject = await Subject.findOne({
      where: { subjectId, deletedAt: null },
    });

    if (!subject) {
      const error = Errors.NotFoundError("Subject", subjectId);
      return res.status(error.status).json({ message: error.message });
    }

    subject.deletedBy = userId;
    subject.deletedAt = new Date();
    await subject.save();

    res.status(200).json({
      message: "Subject deleted successfully.",
      data: subject,
    });
  } catch (err) {
    const error = Errors.InternalServerError(err);
    return res.status(error.status).json({ message: error.message });
  }
};

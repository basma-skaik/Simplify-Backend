const db = require("../../db/models");
const University = db.University;
const Errors = require("../utils/customErrors");
const upload = require("../middlewares/fileUpload");

const CLOUDFRONT_DOMAIN = process.env.CLOUDFRONT_DOMAIN;

exports.createUniversity = async (req, res) => {
  try {
    const { name, location } = req.body;
    if (!name && !location) {
      return res
        .status(400)
        .json({ message: "University name and location are required" });
    }

    // Prevent duplicates
    const existing = await University.findOne({
      where: { name, location, deletedAt: null },
    });
    if (existing) {
      const error = Errors.DuplicateEntryError("University", name);
      return res.status(error.status).json({ message: error.message });
    }

    let coverImg = null;
    if (req.file?.key) {
      coverImg = `https://${CLOUDFRONT_DOMAIN}/${req.file.key}`;
    }

    const uni = await University.create({
      name,
      location,
      coverImg, // 🔥 save only the key
      createdBy: req.user.userId,
      createdAt: new Date(),
    });

    return res.status(201).json({
      message: "University created successfully.",
      data: uni,
    });
  } catch (err) {
    const error = Errors.InternalServerError(err);
    return res
      .status(error.status)
      .json({ message: error.message, details: error.details });
  }
};

exports.updateUniversity = async (req, res) => {
  try {
    const { universityId } = req.params;
    const { name, location } = req.body;

    const uni = await University.findOne({
      where: { universityId, deletedAt: null },
    });
    if (!uni) {
      const error = Errors.NotFoundError("University", universityId);
      return res.status(error.status).json({ message: error.message });
    }

    // Delete old image from S3 if it exists and a new one is uploaded
    if (req.file?.key) {
      // Delete old image from S3 if needed
      if (uni.coverImg) {
        const oldKey = uni.coverImg.split(`${CLOUDFRONT_DOMAIN}/`)[1];
        try {
          await upload.deleteFromS3(`https://${CLOUDFRONT_DOMAIN}/${oldKey}`);
        } catch (deleteErr) {
          console.error(
            "Failed to delete old image from S3:",
            deleteErr.message
          );
        }
      }

      uni.coverImg = `https://${CLOUDFRONT_DOMAIN}/${req.file.key}`;
    }

    uni.name = name || uni.name;
    uni.location = location || uni.location;
    uni.updatedBy = req.user.userId;
    uni.updatedAt = new Date();

    await uni.save();

    return res.status(200).json({
      message: "University updated successfully.",
      data: uni,
    });
  } catch (err) {
    const error = Errors.InternalServerError(err);
    return res
      .status(error.status)
      .json({ message: error.message, details: error.details });
  }
};

exports.deleteUniversity = async (req, res) => {
  try {
    const { universityId } = req.params;
    const uni = await University.findByPk(universityId);
    if (!uni) {
      const error = Errors.NotFoundError("University", universityId);
      return res.status(error.status).json({ message: error.message });
    }

    uni.deletedAt = new Date();
    uni.deletedBy = req.user.userId;
    await uni.save();

    return res.status(200).json({
      message: "University deleted (soft) successfully.",
      data: uni,
    });
  } catch (err) {
    const error = Errors.InternalServerError(err);
    return res.status(error.status).json({ message: error.message });
  }
};

exports.getAllUniversities = async (req, res) => {
  try {
    const universities = await University.findAll({
      where: { deletedAt: null },
    });
    return res.status(200).json({ data: universities });
  } catch (err) {
    const error = Errors.InternalServerError(err);
    return res.status(error.status).json({ message: error.message });
  }
};

exports.getUniversityById = async (req, res) => {
  try {
    const { universityId } = req.params;
    const uni = await University.findOne({
      where: { universityId, deletedAt: null },
    });
    if (!uni) {
      const error = Errors.NotFoundError("University", universityId);
      return res.status(error.status).json({ message: error.message });
    }

    return res.status(200).send({
      universityId: uni.universityId,
      name: uni.name,
      coverImgKey: uni.coverImg,
      location: uni.location,
    });
  } catch (err) {
    const error = Errors.InternalServerError(err);
    return res.status(error.status).json({ message: error.message });
  }
};

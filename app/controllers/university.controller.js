const db = require("../../db/models");
const University = db.University;
const Errors = require("../utils/customErrors");
const upload = require("../middlewares/fileUpload");

exports.createUniversity = async (req, res) => {
  try {
    const { name } = req.body;
    if (!name) {
      return res.status(400).json({ message: "University name is required" });
    }

    // Prevent duplicates
    const existing = await University.findOne({
      where: { name, deletedAt: null },
    });
    if (existing) {
      const error = Errors.DuplicateEntryError("University", name);
      return res.status(error.status).json({ message: error.message });
    }

    if (req.file && req.file.location) {
      coverImg = req.file.location;
    }

    const uni = await University.create({
      name,
      coverImg,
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
    const { name } = req.body;

    const uni = await University.findOne({
      where: { universityId, deletedAt: null },
    });
    if (!uni) {
      const error = Errors.NotFoundError("University", universityId);
      return res.status(error.status).json({ message: error.message });
    }

    // Delete old image from S3 if it exists and a new one is uploaded
    if (req.file && req.file.location) {
      if (uni.coverImg) {
        try {
          await upload.deleteFromS3(uni.coverImg); // CloudFront URL
        } catch (deleteErr) {
          console.error(
            "Failed to delete old image from S3:",
            deleteErr.message
          );
        }
      }
      uni.coverImg = req.file.location;
    }

    uni.name = name || uni.name;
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

    // // Sign CloudFront URL if available
    // if (uni.coverImg) {
    //   try {
    //     uni.coverImg = await upload.getSingleUrl(uni.coverImg);
    //   } catch (err) {
    //     console.warn("Signed URL generation failed:", err.message);
    //     // Optionally, leave the unsigned URL in the response
    //   }
    // }

    return res.status(200).json({ data: uni });
  } catch (err) {
    const error = Errors.InternalServerError(err);
    return res.status(error.status).json({ message: error.message });
  }
};

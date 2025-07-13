const db = require("../../db/models");
const University = db.University;
const Library = db.Library;
const Subscription = db.Subscription;
const Errors = require("../utils/customErrors");
// const { generateSignedUrl } = require("../utils/signedUrl");
const upload = require("../middlewares/fileUpload");
const { Op } = require("sequelize");

// function extractFileKeyFromUrl(url) {
//   if (!url) return null;
//   const urlObj = new URL(url);
//   return urlObj.pathname.substring(1); // remove leading slash
// }

exports.getLibraries = async (req, res) => {
  try {
    const userId = req.user.userId;
    const role = req.user.role;
    const universityId = req.params.universityId;
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const offset = (page - 1) * limit;

    const university = await University.findOne({
      where: { universityId, deletedAt: null },
    });

    if (!university) {
      const error = Errors.NotFoundError("university", universityId);
      return res.status(error.status).json({ message: error.message });
    }

    let libraryFilter = { universityId, deletedAt: null };

    if (role && role.toLowerCase() === "student") {
      const subscriptions = await Subscription.findAll({
        where: { userId, isPaid: 1, isActive: 1 },
        attributes: ["libraryId"],
      });

      const subscribedLibraryIds = subscriptions.map((s) => s.libraryId);

      if (subscribedLibraryIds.length === 0) {
        // No paid subscriptions -> return empty
        return res.status(200).json({
          data: [],
          pagination: { total: 0, page, pages: 0 },
        });
      }

      libraryFilter.id = { [Op.in]: subscribedLibraryIds };
    }

    const { rows: libraries, count: total } = await Library.findAndCountAll({
      where: libraryFilter,
      limit,
      offset,
      raw: true,
      attributes: [
        "libraryId",
        "name",
        "overview",
        "year",
        "price",
        "coverImg",
        "book",
        "universityId",
      ],
    });

    // const data = libraries.map((library) => {
    //   const coverKey = extractFileKeyFromUrl(library.coverImg);
    //   const bookKey = extractFileKeyFromUrl(library.book);

    //   return {
    //     ...library,
    //     // coverImg: generateSignedUrl(coverKey),
    //     // role && role.toLowerCase() === "student" && coverKey
    //     //   ? generateSignedUrl(coverKey)
    //     //   : library.coverImg,
    //     // book:
    //     // role && role.toLowerCase() === "student" && bookKey
    //     // generateSignedUrl(bookKey),
    //     // : library.book,
    //   };
    // });

    res.status(200).json({
      data: libraries,
      pagination: {
        total,
        page,
        pages: Math.ceil(total / limit),
      },
    });
  } catch (err) {
    const error = Errors.InternalServerError(err);
    return res.status(error.status).send({ message: error.message });
  }
};

exports.getLibraryById = async (req, res) => {
  try {
    const userId = req.user.userId;
    const role = req.user.role;
    const { libraryId } = req.params;

    if (role && role.toLowerCase() === "student") {
      const subscription = await Subscription.findOne({
        where: { userId, libraryId, isPaid: true, isActive: true },
      });

      if (!subscription) {
        return res.status(403).send({
          message: "Access denied: You are not subscribed to this library.",
        });
      }
    }

    const library = await Library.findOne({
      where: { libraryId, deletedAt: null },
    });

    if (!library) {
      const error = Errors.NotFoundError("Library", libraryId);
      return res.status(error.status).send({ message: error.message });
    }

    // // 🔑 SIGN the file URLs using CloudFront
    // const coverImgKey = extractFileKeyFromUrl(library.coverImg);
    // const bookKey = extractFileKeyFromUrl(library.book);

    // let signedCoverImg = null;
    // let signedBook = null;

    // try {
    //   // signedCoverImg = coverImgKey ? generateSignedUrl(coverImgKey, 600) : null;
    //   // signedBook = bookKey ? generateSignedUrl(bookKey, 600) : null;
    // } catch (signingErr) {
    //   console.error("Signed URL generation failed:", signingErr);
    //   return res.status(500).json({ message: "Error generating secure URLs" });
    // }

    res.status(200).send({
      libraryId: library.libraryId,
      name: library.name,
      overview: library.overview,
      year: library.year,
      price: library.price,
      coverImg: library.coverImg,
      book: library.book,
      universityId: library.universityId,
    });
  } catch (err) {
    const error = Errors.InternalServerError(err);
    return res.status(error.status).send({ message: error.message });
  }
};

exports.createLibrary = async (req, res) => {
  try {
    const userId = req.user.userId;
    const universityId = req.params.universityId;
    const { name, overview, year, price } = req.body;

    const university = await University.findOne({
      where: { universityId, deletedAt: null },
    });

    if (!university) {
      const error = Errors.NotFoundError("university", universityId);
      return res.status(error.status).json({ message: error.message });
    }

    if (!name || !price) {
      return res.status(400).json({ message: "Name and Price are required." });
    }

    const parsedPrice = parseFloat(price);
    if (isNaN(parsedPrice)) {
      return res.status(400).json({ message: "Price must be a valid number." });
    }

    const coverImg = req.s3Files?.coverImg?.[0] || null;
    const book = req.s3Files?.book?.[0] || null;

    const newLibrary = await Library.create({
      name,
      overview,
      year,
      price: parsedPrice,
      coverImg,
      book,
      universityId,
      createdBy: userId,
      createdAt: new Date(),
    });

    res.status(201).json({
      message: "Library created successfully.",
      data: newLibrary,
    });
  } catch (err) {
    const error = Errors.InternalServerError(err);
    return res.status(error.status).json({ message: error.message });
  }
};

exports.updateLibrary = async (req, res) => {
  try {
    const userId = req.user.userId;
    const { libraryId, universityId } = req.params;
    let updateFields = req.body;
    updateFields.universityId = req.params.universityId;

    const university = await University.findOne({
      where: { universityId, deletedAt: null },
    });

    if (!university) {
      const error = Errors.NotFoundError("university", universityId);
      return res.status(error.status).json({ message: error.message });
    }

    if (updateFields.price) {
      const parsedPrice = parseFloat(updateFields.price);
      if (isNaN(parsedPrice)) {
        return res
          .status(400)
          .json({ message: "Price must be a valid number." });
      }
      updateFields.price = parsedPrice;
    }

    // if (req.s3Files?.coverImg?.[0]) {
    //   updateFields.coverImg = req.s3Files.coverImg[0];
    // }
    // if (req.s3Files?.book?.[0]) {
    //   updateFields.book = req.s3Files.book[0];
    // }

    const library = await Library.findOne({
      where: { libraryId, deletedAt: null },
    });
    if (!library) {
      const error = Errors.NotFoundError("Library", libraryId);
      return res.status(error.status).send({ message: error.message });
    }

    // Delete old image and update coverImg
    if (req.s3Files?.coverImg?.[0]) {
      if (library.coverImg) {
        try {
          await upload.deleteFromS3(library.coverImg);
        } catch (deleteErr) {
          console.error(
            "Failed to delete old coverImg from S3:",
            deleteErr.message
          );
        }
      }
      updateFields.coverImg = req.s3Files.coverImg[0];
    }

    // Delete old book and update book file
    if (req.s3Files?.book?.[0]) {
      if (library.book) {
        try {
          await upload.deleteFromS3(library.book);
        } catch (deleteErr) {
          console.error(
            "Failed to delete old book file from S3:",
            deleteErr.message
          );
        }
      }
      updateFields.book = req.s3Files.book[0];
    }

    Object.assign(library, updateFields);
    library.updatedBy = userId;
    library.updatedAt = new Date();

    await library.save();

    res.status(200).json({
      message: "Library updated successfully.",
      data: library,
    });
  } catch (err) {
    const error = Errors.InternalServerError(err);
    return res.status(error.status).send({ message: error.message });
  }
};

exports.deleteLibrary = async (req, res) => {
  try {
    const userId = req.user.userId;
    const { libraryId, universityId } = req.params;

    const university = await University.findOne({
      where: { universityId, deletedAt: null },
    });

    if (!university) {
      const error = Errors.NotFoundError("university", universityId);
      return res.status(error.status).json({ message: error.message });
    }

    const library = await Library.findOne({
      where: { libraryId, deletedAt: null },
    });

    if (!library) {
      const error = Errors.NotFoundError("Library", libraryId);
      return res.status(error.status).send({ message: error.message });
    }

    // Check if already deleted
    if (library.deletedAt || library.deletedBy) {
      return res.status(400).send({
        message: "Library is already deleted.",
      });
    }

    library.deletedBy = userId;
    library.deletedAt = new Date();
    await library.save();

    res.status(200).json({
      message: "Library deleted successfully.",
      data: library,
    });
  } catch (err) {
    const error = Errors.InternalServerError(err);
    return res.status(error.status).send({ message: error.message });
  }
};

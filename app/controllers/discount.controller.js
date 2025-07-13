const db = require("../../db/models");
const Discount = db.Discount;
const Library = db.Library;
const Errors = require("../utils/customErrors");

exports.createDiscount = async (req, res) => {
  try {
    const { code, libraryIds, percentage, usageLimit, startDate, endDate } =
      req.body;

    if (
      !code ||
      !percentage ||
      !Array.isArray(libraryIds) ||
      libraryIds.length === 0
    ) {
      return res.status(400).json({ message: "Required fields are missing." });
    }

    const existing = await Discount.findOne({ where: { code } });
    if (existing) {
      const error = Errors.DuplicateEntryError("Discount", code);
      return res.status(error.status).json({ message: error.message });
    }

    const discount = await Discount.create({
      code,
      percentage,
      usageLimit: usageLimit || null,
      usageCount: 0,
      isActive: true,
      startDate: startDate || null,
      endDate: endDate || null,
    });

    const libraries = await Library.findAll({
      where: { libraryId: libraryIds },
    });

    if (!libraries.length) {
      return res.status(404).json({ message: "No valid libraries found." });
    }

    await discount.addLibraries(libraries); // Sequelize will insert into join table

    return res.status(201).json({
      message: "Discount created and assigned to library",
      data: discount,
    });
  } catch (err) {
    const error = Errors.InternalServerError(err);
    return res.status(error.status).json({ message: error.message });
  }
};

exports.validateDiscount = async (req, res) => {
  try {
    const { code } = req.body;

    if (!code) {
      return res.status(400).json({ message: "Discount code is required." });
    }

    const discount = await Discount.findOne({
      where: {
        code,
        isActive: true,
      },
      include: [
        {
          model: Library,
          through: { attributes: [] },
        },
      ],
    });

    if (!discount) {
      return res
        .status(404)
        .json({ message: "Invalid or inactive discount code." });
    }

    const now = new Date();

    if (
      (discount.startDate && now < discount.startDate) ||
      (discount.endDate && now > discount.endDate)
    ) {
      return res
        .status(400)
        .json({ message: "Discount not valid at this time." });
    }

    if (
      discount.usageLimit !== null &&
      discount.usageCount >= discount.usageLimit
    ) {
      return res.status(400).json({ message: "Discount usage limit reached." });
    }

    res.status(200).json({
      message: "Discount is valid",
      data: {
        discount,
        libraries: discount.Libraries, // array of linked libraries
      },
    });
  } catch (err) {
    const error = Errors.InternalServerError(err);
    res.status(error.status).json({ message: error.message });
  }
};

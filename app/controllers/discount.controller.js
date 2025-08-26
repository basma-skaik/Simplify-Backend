const db = require("../../db/models");
const Discount = db.Discount;
const Library = db.Library;
const Errors = require("../utils/customErrors");

// Create discount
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

    await discount.addLibraries(libraries);

    return res.status(201).json({
      message: "Discount created and assigned to library",
      data: discount,
    });
  } catch (err) {
    const error = Errors.InternalServerError(err);
    return res.status(error.status).json({ message: error.message });
  }
};

// Validate discount
exports.validateDiscount = async (req, res) => {
  try {
    const { code } = req.body;
    if (!code)
      return res.status(400).json({ message: "Discount code is required." });

    const discount = await Discount.findOne({
      where: { code, isActive: true },
      include: [{ model: Library, through: { attributes: [] } }],
    });

    if (!discount)
      return res
        .status(404)
        .json({ message: "Invalid or inactive discount code." });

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

    res.status(200).json({ message: "Discount is valid", data: discount });
  } catch (err) {
    const error = Errors.InternalServerError(err);
    res.status(error.status).json({ message: error.message });
  }
};

// Get all discounts with pagination
exports.getAllDiscounts = async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const offset = (page - 1) * limit;

    const { rows: discounts, count: total } = await Discount.findAndCountAll({
      where: { deletedAt: null },
      order: [["createdAt", "DESC"]],
      limit,
      offset,
      include: [{ model: Library, through: { attributes: [] } }],
    });

    res.status(200).json({
      data: discounts,
      pagination: { total, page, pages: Math.ceil(total / limit) },
    });
  } catch (err) {
    const error = Errors.InternalServerError(err);
    res.status(error.status).json({ message: error.message });
  }
};

// Update discount
exports.updateDiscount = async (req, res) => {
  try {
    const userId = req.user.userId;
    const { discountId } = req.params;
    const { code, percentage, usageLimit, startDate, endDate, libraryIds } =
      req.body;

    const discount = await Discount.findOne({
      where: { discountId, deletedAt: null },
    });
    if (!discount) {
      const error = Errors.NotFoundError("Discount", discountId);
      return res.status(error.status).json({ message: error.message });
    }

    if (code) discount.code = code;
    if (percentage !== undefined) discount.percentage = percentage;
    if (usageLimit !== undefined) discount.usageLimit = usageLimit;
    if (startDate !== undefined) discount.startDate = startDate;
    if (endDate !== undefined) discount.endDate = endDate;

    discount.updatedBy = userId;
    await discount.save();

    if (Array.isArray(libraryIds)) {
      const libraries = await Library.findAll({
        where: { libraryId: libraryIds },
      });
      await discount.setLibraries(libraries);
    }

    res
      .status(200)
      .json({ message: "Discount updated successfully", data: discount });
  } catch (err) {
    const error = Errors.InternalServerError(err);
    res.status(error.status).json({ message: error.message });
  }
};

// Soft delete discount
exports.deleteDiscount = async (req, res) => {
  try {
    const { discountId } = req.params;
    const userId = req.user.userId;
    const discount = await Discount.findOne({
      where: { discountId, deletedAt: null },
    });
    if (!discount) {
      const error = Errors.NotFoundError("Discount", discountId);
      return res.status(error.status).json({ message: error.message });
    }

    discount.deletedAt = new Date();
    discount.deletedBy = userId;
    await discount.save();

    res
      .status(200)
      .json({ message: "Discount deleted successfully.", data: discount });
  } catch (err) {
    const error = Errors.InternalServerError(err);
    res.status(error.status).json({ message: error.message });
  }
};

// Inactivate discount
exports.inactivateDiscount = async (req, res) => {
  try {
    const { discountId } = req.params;
    const discount = await Discount.findOne({
      where: { discountId, deletedAt: null },
    });
    if (!discount) {
      const error = Errors.NotFoundError("Discount", discountId);
      return res.status(error.status).json({ message: error.message });
    }

    discount.isActive = false;
    await discount.save();

    res
      .status(200)
      .json({ message: "Discount inactivated successfully.", data: discount });
  } catch (err) {
    const error = Errors.InternalServerError(err);
    res.status(error.status).json({ message: error.message });
  }
};

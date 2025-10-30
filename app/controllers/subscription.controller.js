const axios = require("axios");
const db = require("../../db/models");
const Subscription = db.Subscription;
const Discount = db.Discount;
const Library = db.Library;
const User = db.User;
const SubscriptionSettings = db.SubscriptionSettings;
const upload = require("../middlewares/fileUpload");
const Errors = require("../utils/customErrors");
const { sequelize } = db;

// =============================
// 1. Create Paymob Payment Intent (no DB insert yet)
// =============================
exports.startPayment = async (req, res) => {
  try {
    const userId = req.user.userId;
    const { libraryId } = req.params;
    const { code } = req.body;

    // Fetch user for billing data
    const user = await User.findByPk(userId);
    if (!user) return res.status(404).json({ message: "User not found" });

    // Fetch library
    const library = await Library.findByPk(libraryId);
    if (!library) return res.status(404).json({ message: "Library not found" });

    let finalPrice = library.price;

    // Apply discount (if valid)
    if (code) {
      const discount = await Discount.findOne({
        where: { code, isActive: true },
        include: [
          { model: Library, where: { libraryId }, through: { attributes: [] } },
        ],
      });

      if (!discount)
        return res.status(400).json({ message: "Invalid discount code" });

      const now = new Date();
      if (
        (discount.startDate && now < discount.startDate) ||
        (discount.endDate && now > discount.endDate)
      ) {
        return res.status(400).json({ message: "Discount expired" });
      }

      if (
        discount.usageLimit !== null &&
        discount.usageCount >= discount.usageLimit
      ) {
        return res.status(400).json({ message: "Discount limit reached" });
      }

      finalPrice -= (library.price * discount.percentage) / 100;

      discount.usageCount += 1;
      await discount.save();
    }
    // Prepare billing data from user table
    const [firstName, ...lastNameParts] = user.fullName.split(" ");
    const billingData = {
      apartment: "NA",
      email: user.email,
      floor: "NA",
      first_name: firstName,
      street: "NA",
      building: "NA",
      phone_number: user.phone, // format: +201XXXXXXXXX
      shipping_method: "NA",
      postal_code: "00000",
      city: "Cairo",
      country: "EG",
      last_name: lastNameParts.join(" ") || "User",
      state: "NA",
    };

    // Mobile Wallet Integration ID & Payment Method Code
    const MOBILE_WALLET_INTEGRATION_ID = 5271603; // Replace with your dashboard ID
    const MOBILE_WALLET_METHOD_CODE = 5271603; // Paymob Mobile Wallet code

    // Create Paymob payment session
    // const paymobRes = await axios.post(
    //   "https://accept.paymob.com/v1/intention/",
    //   {
    //     amount: Math.round(finalPrice * 100), // in cents
    //     currency: "EGP",
    //     merchant_order_id: `${userId}-${Date.now()}`,
    //     integration_id: MOBILE_WALLET_INTEGRATION_ID,
    //     payment_methods: [MOBILE_WALLET_METHOD_CODE],
    //     billing_data: billingData,
    //   },
    //   {
    //     headers: {
    //       Authorization: `Token ${process.env.PAYMOB_SECRET_KEY}`,
    //       "Content-Type": "application/json",
    //     },
    //   }
    // );
    const paymobRes = await axios.post(
      "https://accept.paymob.com/v1/intention/",
      {
        amount: Math.round(finalPrice * 100),
        currency: "EGP",
        merchant_order_id: `${userId}-${Date.now()}`,
        integration_id: 5271703, // your Online Card integration ID
        payment_methods: [5271703], // use integration ID here, not [1]
        billing_data: {
          apartment: "NA",
          email: "student@example.com",
          floor: "NA",
          first_name: "Student",
          street: "NA",
          building: "NA",
          phone_number: "+201000000000",
          shipping_method: "NA",
          postal_code: "00000",
          city: "Cairo",
          country: "EG",
          last_name: "User",
          state: "NA",
        },
      },
      {
        headers: {
          Authorization: `Token ${process.env.PAYMOB_SECRET_KEY}`,
          "Content-Type": "application/json",
        },
      }
    );

    const checkoutUrl = `https://accept.paymob.com/unifiedcheckout/?publicKey=${process.env.PAYMOB_PUBLIC_KEY}&clientSecret=${paymobRes.data.client_secret}`;

    return res.status(201).json({
      message: "Redirect user to Paymob to complete payment",
      pay_url: checkoutUrl,
    });
  } catch (err) {
    console.error("Paymob full error:", {
      status: err.response?.status,
      headers: err.response?.headers,
      data: err.response?.data,
    });
    return res.status(500).json({
      message: "Payment initiation failed",
      error: err.response?.data || err.message,
    });
  }
};

// =============================
// 2. Paymob Webhook → Create Subscription in DB
// =============================
exports.handleWebhook = async (req, res) => {
  const t = await sequelize.transaction();
  try {
    const { obj } = req.body;

    if (!obj || !obj.success) return res.sendStatus(400);

    const [userId, ts] = obj.merchant_order_id.split("-"); // we encoded userId in merchant_order_id
    const libraryId = obj.order.items?.[0]?.library_id || null; // depends on your Paymob setup

    if (!userId || !libraryId) {
      await t.rollback();
      return res.status(400).json({ message: "Missing data in webhook" });
    }

    // Fetch subscription duration settings
    const setting = await SubscriptionSettings.findOne();
    if (!setting) {
      await t.rollback();
      return res.status(500).json({ message: "Subscription settings missing" });
    }

    const startDate = new Date();
    let endDate = new Date(startDate);
    if (setting.durationUnit === "days") {
      endDate.setDate(endDate.getDate() + setting.durationValue);
    } else if (setting.durationUnit === "months") {
      endDate.setMonth(endDate.getMonth() + setting.durationValue);
    }

    // Insert subscription only after successful payment
    await Subscription.create(
      {
        userId,
        libraryId,
        startDate,
        endDate,
        isActive: true,
        isPaid: true,
        paymentStatus: "paid",
        paymentAmount: obj.amount_cents / 100,
        transactionId: obj.id,
        paymentMethod: obj.payment_method || "card",
        createdBy: userId,
      },
      { transaction: t }
    );

    await t.commit();
    res.sendStatus(200);
  } catch (err) {
    await t.rollback();
    console.error("Webhook error:", err);
    res.sendStatus(500);
  }
};

// Create subscription (starts unpaid and payment info empty)
exports.createSubscription = async (req, res) => {
  try {
    const userId = req.user.userId;
    const { libraryId } = req.params;
    const { code } = req.body;

    if (!libraryId) {
      return res.status(400).json({ message: "Library ID is required" });
    }

    // Check if user already has an active subscription to this library
    const existing = await Subscription.findOne({
      where: { userId, libraryId, isActive: true },
    });

    if (existing) {
      const error = Errors.DuplicateUserError(userId);
      return res.status(error.status).json({
        message: `User ${userId} is already subscribed to library ${libraryId} and subscriptionId: ${existing.subscriptionId}`,
      });
    }

    // === Fetch subscription duration setting ===
    const setting = await SubscriptionSettings.findOne();
    if (!setting) {
      return res
        .status(500)
        .json({ message: "Subscription duration setting not configured." });
    }

    const startDate = new Date();
    let endDate = new Date(startDate);

    if (setting.durationUnit === "days") {
      endDate.setDate(endDate.getDate() + setting.durationValue);
    } else if (setting.durationUnit === "months") {
      endDate.setMonth(endDate.getMonth() + setting.durationValue);
    }

    let discount = null;
    let finalPrice = null;
    let originalPrice = null;

    // Fetch library to get the base price
    const library = await Library.findByPk(libraryId);
    if (!library) {
      return res.status(404).json({ message: "Library not found" });
    }

    originalPrice = library.price;
    finalPrice = originalPrice;

    if (code) {
      discount = await Discount.findOne({
        where: { code, isActive: true },
        include: [
          {
            model: Library,
            where: { libraryId },
            through: { attributes: [] },
          },
        ],
      });

      if (!discount) {
        return res.status(400).json({
          message: "Invalid or inactive discount code for this library.",
        });
      }

      const now = new Date();
      if (
        (discount.startDate && now < discount.startDate) ||
        (discount.endDate && now > discount.endDate)
      ) {
        return res
          .status(400)
          .json({ message: "Discount is not valid at this time." });
      }

      if (
        discount.usageLimit !== null &&
        discount.usageCount >= discount.usageLimit
      ) {
        return res
          .status(400)
          .json({ message: "Discount usage limit reached." });
      }

      // Apply discount
      finalPrice = originalPrice - (originalPrice * discount.percentage) / 100;
    }

    const subscription = await Subscription.create({
      userId,
      libraryId,
      startDate,
      endDate,
      isActive: true,
      isPaid: false,
      paymentStatus: "pending",
      paymentAmount: finalPrice,
      paymentTo: null,
      transactionDate: null,
      transactionId: null,
      paymentProofImage: null,
      discountId: discount ? discount.discountId : null,
      createdBy: userId,
      createdAt: new Date(),
    });

    // Increase discount usage
    if (discount) {
      discount.usageCount += 1;
      await discount.save();
    }

    return res.status(201).json({
      message:
        "Subscription created successfully. Please complete payment using one of these three numbers then submit payment proof.",
      data: {
        subscriptionId: subscription.subscriptionId,
        library: {
          libraryId: library.libraryId,
          name: library.name,
          originalPrice: originalPrice,
        },
        discount: discount
          ? {
              code: discount.code,
              percentage: discount.percentage,
            }
          : null,
        finalPrice: finalPrice,
      },
    });
  } catch (err) {
    const error = Errors.InternalServerError(err);
    return res
      .status(error.status)
      .json({ message: error.message, details: error.details });
  }
};

// Student submits payment proof with photo upload
exports.submitPaymentProof = async (req, res) => {
  try {
    const userId = req.user.userId;
    const { subscriptionId } = req.params;
    const {
      paymentAmount,
      paymentTo,
      transactionDate,
      transactionId,
      paymentMethod,
    } = req.body;

    const subscription = await Subscription.findOne({
      where: { subscriptionId, userId, isActive: true },
    });

    if (!subscription) {
      return res
        .status(404)
        .json({ message: "Subscription not found or inactive." });
    }

    // ✅ Delete old image if exists and new file is uploaded
    if (req.file && req.file.location) {
      if (subscription.paymentProofImage) {
        try {
          await upload.deleteFromS3(subscription.paymentProofImage);
        } catch (err) {
          console.error(
            "Failed to delete old payment proof image:",
            err.message
          );
        }
      }
      subscription.paymentProofImage = req.file.location;
    }

    subscription.isPaid = false;
    subscription.paymentAmount = paymentAmount;
    subscription.paymentTo = paymentTo;
    subscription.transactionDate = transactionDate
      ? new Date(transactionDate)
      : null;
    subscription.transactionId = transactionId;
    subscription.paymentMethod = paymentMethod || null;
    subscription.paymentStatus = "pending"; // waiting admin approval

    await subscription.save();

    res.status(200).json({
      message: "Payment proof submitted successfully.",
      data: {
        ...subscription.toJSON(),
      },
    });
  } catch (err) {
    const error = Errors.InternalServerError(err);
    res.status(error.status).json({ message: error.message });
  }
};

// Admin fetches all payments for review
exports.getAllPayments = async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1; // default page 1
    const limit = parseInt(req.query.limit) || 10; // default 10 per page
    const offset = (page - 1) * limit;

    const { rows: payments, count: total } = await Subscription.findAndCountAll(
      {
        include: [
          {
            model: User,
            attributes: ["fullName", "phone"],
          },
        ],
        limit,
        offset,
        order: [["createdAt", "DESC"]],
      }
    );

    res.status(200).json({
      data: payments.map((p) => ({
        subscriptionId: p.subscriptionId,
        userId: p.userId,
        libraryId: p.libraryId,
        discountId: p.discountId,
        startDate: p.startDate,
        endDate: p.endDate,
        isActive: p.isActive,
        isPaid: p.isPaid,
        paymentMethod: p.paymentMethod,
        paymentAmount: p.paymentAmount,
        paymentTo: p.paymentTo,
        paymentStatus: p.paymentStatus,
        transactionId: p.transactionId,
        transactionDate: p.transactionDate,
        paymentProofImage: p.paymentProofImage,
        user: {
          fullName: p.User?.fullName,
          phone: p.User?.phone,
        },
      })),
      pagination: {
        total,
        page,
        pages: Math.ceil(total / limit),
      },
    });
  } catch (err) {
    const error = Errors.InternalServerError(err);
    res.status(error.status).json({ message: error.message });
  }
};

// Admin approves payment
exports.approvePayment = async (req, res) => {
  try {
    const { subscriptionId } = req.params;
    const adminId = req.user.userId;

    const subscription = await Subscription.findOne({
      where: { subscriptionId, isActive: true },
    });

    if (!subscription) {
      return res.status(404).json({ message: "Subscription not found." });
    }

    subscription.paymentStatus = "approved";
    subscription.isPaid = true;
    subscription.updatedBy = adminId;
    subscription.updatedAt = new Date();

    await subscription.save();

    res.status(200).json({
      message: "Subscription payment approved.",
      data: subscription,
    });
  } catch (err) {
    const error = Errors.InternalServerError(err);
    res.status(error.status).json({ message: error.message });
  }
};

// Admin rejects payment
exports.rejectPayment = async (req, res) => {
  try {
    const { subscriptionId } = req.params;
    const adminId = req.user.userId;

    const subscription = await Subscription.findOne({
      where: { subscriptionId, isActive: true },
    });

    if (!subscription) {
      return res.status(404).json({ message: "Subscription not found." });
    }

    subscription.paymentStatus = "rejected";
    subscription.isPaid = false;
    subscription.updatedBy = adminId;
    subscription.updatedAt = new Date();

    await subscription.save();

    res.status(200).json({
      message: "Subscription payment rejected.",
      data: subscription,
    });
  } catch (err) {
    const error = Errors.InternalServerError(err);
    res.status(error.status).json({ message: error.message });
  }
};

// Get all paid and active subscriptions for the logged-in user
exports.getUserSubscriptions = async (req, res) => {
  try {
    const userId = req.user.userId;

    const subscriptions = await Subscription.findAll({
      where: {
        userId,
        isActive: true,
        isPaid: true, // Only paid subscriptions
      },
    });

    return res.status(200).json({ data: subscriptions });
  } catch (err) {
    const error = Errors.InternalServerError(err);
    return res
      .status(error.status)
      .json({ message: error.message, details: error.details });
  }
};

// Cancel (soft delete) an active subscription
exports.cancelSubscription = async (req, res) => {
  try {
    const userId = req.user.userId;
    const { subscriptionId } = req.params;

    const whereCondition = { subscriptionId, isActive: true };

    if (req.user.role === "student") {
      // Student can cancel only their own subscriptions
      whereCondition.userId = userId;
    }

    // Admin can cancel any subscription, so no userId filter
    const subscription = await Subscription.findOne({ where: whereCondition });

    if (!subscription) {
      const error = Errors.NotFoundError("Active subscription", subscriptionId);
      return res.status(error.status).json({ message: error.message });
    }

    subscription.isActive = false;
    subscription.endDate = new Date();
    subscription.updatedBy = userId;
    subscription.updatedAt = new Date();

    await subscription.save();

    return res
      .status(200)
      .json({ message: "Subscription cancelled successfully" });
  } catch (err) {
    const error = Errors.InternalServerError(err);
    return res
      .status(error.status)
      .json({ message: error.message, details: error.details });
  }
};

exports.setSubscriptionDuration = async (req, res) => {
  try {
    const { durationValue, durationUnit } = req.body;

    if (!durationValue || !durationUnit) {
      return res
        .status(400)
        .json({ message: "durationValue and durationUnit are required." });
    }

    if (!["days", "months"].includes(durationUnit)) {
      return res
        .status(400)
        .json({ message: "durationUnit must be 'days' or 'months'." });
    }

    // Only one setting is active at a time (replace/update)
    let setting = await SubscriptionSettings.findOne();
    if (setting) {
      setting.durationValue = durationValue;
      setting.durationUnit = durationUnit;
      await setting.save();
    } else {
      setting = await SubscriptionSettings.create({
        durationValue,
        durationUnit,
      });
    }

    return res.status(200).json({
      message: "Subscription duration setting updated successfully.",
      data: setting,
    });
  } catch (err) {
    const error = Errors.InternalServerError(err);
    return res.status(error.status).json({ message: error.message });
  }
};

"use strict";

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable("Subscriptions", {
      subscriptionId: {
        allowNull: false,
        autoIncrement: true,
        primaryKey: true,
        type: Sequelize.INTEGER,
        field: "subscription_id",
      },
      userId: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: {
          model: "Users",
          key: "user_id",
        },
        field: "user_id",
      },
      libraryId: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: {
          model: "Libraries",
          key: "library_id",
        },
        field: "library_id",
      },
      discountId: {
        type: Sequelize.INTEGER,
        allowNull: true,
        references: {
          model: "Discounts",
          key: "discount_id",
        },
        field: "discount_id",
      },
      startDate: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.NOW,
        field: "start_date",
      },
      endDate: {
        type: Sequelize.DATE,
        allowNull: true,
        field: "end_date",
      },
      isActive: {
        type: Sequelize.BOOLEAN,
        allowNull: false,
        defaultValue: true,
        field: "is_active",
      },
      isPaid: {
        type: Sequelize.BOOLEAN,
        allowNull: false,
        defaultValue: false,
        field: "is_paid",
      },
      paymentMethod: {
        type: Sequelize.STRING,
        allowNull: true,
        field: "payment_method",
      },
      paymentAmount: {
        type: Sequelize.FLOAT,
        allowNull: true,
        field: "payment_amount",
      },
      paymentTo: {
        type: Sequelize.STRING,
        allowNull: true,
        field: "payment_to",
      },
      transactionDate: {
        type: Sequelize.DATE,
        allowNull: true,
        field: "transaction_date",
      },
      transactionId: {
        type: Sequelize.STRING,
        allowNull: true,
        field: "transaction_id",
      },
      paymentProofImage: {
        type: Sequelize.STRING,
        allowNull: true,
        field: "payment_proof_image",
      },
      paymentStatus: {
        type: Sequelize.ENUM("pending", "approved", "rejected"),
        allowNull: false,
        defaultValue: "pending",
        field: "payment_status",
      },
      createdAt: {
        type: Sequelize.DATE,
        defaultValue: Sequelize.NOW,
        field: "created_at",
      },
      updatedAt: {
        type: Sequelize.DATE,
        defaultValue: Sequelize.NOW,
        field: "updated_at",
      },
      deletedAt: {
        type: Sequelize.DATE,
        allowNull: true,
        field: "deleted_at",
      },
      createdBy: {
        type: Sequelize.INTEGER,
        allowNull: true,
        field: "created_by",
      },
      updatedBy: {
        type: Sequelize.INTEGER,
        allowNull: true,
        field: "updated_by",
      },
      deletedBy: {
        type: Sequelize.INTEGER,
        allowNull: true,
        field: "deleted_by",
      },
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.dropTable("Subscriptions");
  },
};

"use strict";
/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable("Discounts", {
      discountId: {
        allowNull: false,
        autoIncrement: true,
        primaryKey: true,
        type: Sequelize.INTEGER,
        field: "discount_id",
      },
      code: {
        type: Sequelize.STRING,
        allowNull: false,
        unique: true,
      },
      percentage: {
        type: Sequelize.FLOAT,
        allowNull: false,
      },
      usageLimit: {
        type: Sequelize.INTEGER,
        allowNull: true,
        field: "usage_limit",
      },
      usageCount: {
        type: Sequelize.INTEGER,
        defaultValue: 0,
        field: "usage_count",
      },
      isActive: {
        type: Sequelize.BOOLEAN,
        defaultValue: true,
        field: "is_active",
      },
      startDate: {
        type: Sequelize.DATE,
        allowNull: true,
        field: "start_date",
      },
      endDate: {
        type: Sequelize.DATE,
        allowNull: true,
        field: "end_date",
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
    await queryInterface.dropTable("Discounts");
  },
};

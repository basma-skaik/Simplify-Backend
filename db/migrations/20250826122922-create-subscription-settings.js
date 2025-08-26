"use strict";
/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable("Subscription_settings", {
      subscriptionSettingsId: {
        allowNull: false,
        autoIncrement: true,
        primaryKey: true,
        type: Sequelize.INTEGER,
        field: "subscription_settings_id",
      },
      durationValue: {
        type: Sequelize.INTEGER,
        allowNull: false,
        field: "duration_value",
      },
      durationUnit: {
        type: Sequelize.ENUM("days", "months"),
        allowNull: false,
        field: "duration_unit",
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
    });
  },
  async down(queryInterface, Sequelize) {
    await queryInterface.dropTable("Subscription_settings");
  },
};

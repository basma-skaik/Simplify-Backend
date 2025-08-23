"use strict";
/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable("Discount_Libraries", {
      discountId: {
        type: Sequelize.INTEGER,
        allowNull: false,
        primaryKey: true,
        references: {
          model: "Discounts",
          key: "discount_id",
        },
        field: "discount_id",
        onDelete: "CASCADE",
      },
      libraryId: {
        type: Sequelize.INTEGER,
        allowNull: false,
        primaryKey: true,
        references: {
          model: "Libraries",
          key: "library_id",
        },
        field: "library_id",
        onDelete: "CASCADE",
      },
    });
  },
  async down(queryInterface, Sequelize) {
    await queryInterface.dropTable("Discount_Libraries");
  },
};

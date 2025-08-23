"use strict";
/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable("Libraries", {
      libraryId: {
        allowNull: false,
        autoIncrement: true,
        primaryKey: true,
        type: Sequelize.INTEGER,
        field: "library_id",
      },
      name: {
        type: Sequelize.STRING,
        allowNull: false,
        field: "name",
      },
      overview: {
        type: Sequelize.STRING,
        allowNull: true,
        field: "overview",
      },
      year: {
        type: Sequelize.INTEGER,
        allowNull: true,
        field: "year",
      },
      price: {
        type: Sequelize.FLOAT,
        allowNull: false,
        field: "price",
      },
      coverImg: {
        type: Sequelize.STRING,
        allowNull: true,
        field: "cover_img",
      },
      book: {
        type: Sequelize.STRING,
        allowNull: true,
        field: "book",
      },
      universityId: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: {
          model: "Universities",
          key: "university_id",
        },
        field: "university_id",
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
    await queryInterface.dropTable("Libraries");
  },
};

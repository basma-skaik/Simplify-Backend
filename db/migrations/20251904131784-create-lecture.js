"use strict";
/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable("Lectures", {
      lectureId: {
        allowNull: false,
        autoIncrement: true,
        primaryKey: true,
        type: Sequelize.INTEGER,
        field: "lecture_id",
      },
      name: {
        type: Sequelize.STRING,
        allowNull: false,
        field: "name",
      },
      overview: {
        type: Sequelize.TEXT,
        allowNull: true,
        field: "overview",
      },
      coverImg: {
        type: Sequelize.STRING,
        allowNull: true,
        field: "cover_img",
      },
      lecture3g: {
        type: Sequelize.TEXT("long"),
        allowNull: false,
        field: "lecture3g",
      },
      slides: {
        type: Sequelize.JSON,
        allowNull: true,
        field: "slides",
      },
      pastExamQuestions: {
        type: Sequelize.JSON,
        allowNull: true,
        field: "past_exam_questions",
      },
      records: {
        type: Sequelize.JSON,
        allowNull: true,
        field: "records",
      },
      summary: {
        type: Sequelize.TEXT,
        allowNull: true,
        field: "summary",
      },
      resources: {
        type: Sequelize.JSON,
        allowNull: true,
        field: "resources",
      },
      usmle: {
        type: Sequelize.JSON,
        allowNull: true,
        field: "usmle",
      },
      videos: {
        type: Sequelize.JSON,
        allowNull: true,
        field: "videos",
      },
      clinicalSkills: {
        type: Sequelize.STRING,
        allowNull: true,
        field: "clinical_skills",
      },
      subjectId: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: {
          model: "Subjects",
          key: "subject_id",
        },
        field: "subject_id",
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
    await queryInterface.dropTable("Lectures");
  },
};

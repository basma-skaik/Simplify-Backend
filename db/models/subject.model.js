"use strict";
module.exports = (sequelize, Sequelize) => {
  const Subject = sequelize.define(
    "Subject",
    {
      subjectId: {
        type: Sequelize.INTEGER,
        primaryKey: true,
        autoIncrement: true,
        field: "subject_id",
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
      coverImg: {
        type: Sequelize.STRING,
        allowNull: true,
        field: "coverImg",
      },
      libraryId: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: {
          model: "libraries",
          key: "library_id",
        },
        field: "library_id",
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
    },
    {
      tableName: "Subjects",
    }
  );

  return Subject;
};

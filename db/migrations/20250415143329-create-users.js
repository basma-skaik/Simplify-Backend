"use strict";
/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable("Users", {
      userId: {
        allowNull: false,
        autoIncrement: true,
        primaryKey: true,
        type: Sequelize.INTEGER,
        field: "user_id",
      },
      fullName: {
        type: Sequelize.STRING,
        allowNull: false,
        field: "full_name",
      },
      email: {
        type: Sequelize.STRING,
        allowNull: false,
        unique: true,
        field: "email",
      },
      password: {
        type: Sequelize.STRING,
        allowNull: false,
        field: "password",
      },
      phone: {
        type: Sequelize.STRING,
        allowNull: false,
        field: "phone",
      },
      role: {
        type: Sequelize.STRING,
        allowNull: false,
        defaultValue: "student",
        field: "role",
      },
      isVerified: {
        type: Sequelize.BOOLEAN,
        allowNull: false,
        defaultValue: false,
        field: "is_verified",
      },
      verificationCode: {
        type: Sequelize.STRING,
        allowNull: true,
        field: "verification_code",
      },
      verificationCodeExpiresAt: {
        type: Sequelize.DATE,
        allowNull: true,
        field: "verification_code_expires_at",
      },
      resetPasswordToken: {
        type: Sequelize.STRING,
        allowNull: true,
        field: "reset_password_token",
      },
      resetPasswordExpiresAt: {
        type: Sequelize.DATE,
        allowNull: true,
        field: "reset_password_expires_at",
      },
      rememberMeToken: {
        type: Sequelize.STRING,
        allowNull: true,
        field: "remember_me_token",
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
    await queryInterface.dropTable("Users");
  },
};

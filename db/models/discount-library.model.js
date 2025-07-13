"use strict";

module.exports = (sequelize, Sequelize) => {
  const DiscountLibrary = sequelize.define(
    "DiscountLibrary",
    {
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
    },
    {
      tableName: "Discount_Libraries",
      timestamps: false,
    }
  );

  return DiscountLibrary;
};

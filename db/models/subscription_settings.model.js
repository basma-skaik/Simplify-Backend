("use strict");
module.exports = (sequelize, Sequelize) => {
  const SubscriptionSettings = sequelize.define(
    "Subscription_settings",
    {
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
    },
    {
      tableName: "Subscription_settings",
    }
  );

  return SubscriptionSettings;
};

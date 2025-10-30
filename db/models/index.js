const config = require("../../config/db.config");
const Sequelize = require("sequelize");
require("dotenv").config();

const sequelize = new Sequelize(config.DB, config.USER, config.PASSWORD, {
  host: config.HOST,
  dialect: config.dialect || "mysql",
  port: config.PORT,
  pool: {
    max: config.pool.max,
    min: config.pool.min,
    acquire: config.pool.acquire,
    idle: config.pool.idle,
  },
});

const db = {};

db.Sequelize = Sequelize;
db.sequelize = sequelize;

db.User = require("./user.model")(sequelize, Sequelize);
db.Student = require("./student.model")(sequelize, Sequelize);
db.Loginlog = require("./login-log.model")(sequelize, Sequelize);
db.Subscription = require("./subscriptions.model")(sequelize, Sequelize);
db.Update = require("./update.model")(sequelize, Sequelize);
db.University = require("./university.model")(sequelize, Sequelize);
db.Library = require("./library.model")(sequelize, Sequelize);
db.Subject = require("./subject.model")(sequelize, Sequelize);
db.Lecture = require("./lecture.model")(sequelize, Sequelize);
db.Discount = require("./discount.model")(sequelize, Sequelize);
db.DiscountLibrary = require("./discount-library.model")(sequelize, Sequelize);
db.SubscriptionSettings = require("./subscription_settings.model")(
  sequelize,
  Sequelize
);
db.Flashcard = require("./flashcard.model")(sequelize, Sequelize);

// Establish relationships
// User
// User ↔ Student (1:1)
db.User.hasOne(db.Student, { foreignKey: "userId" });
db.Student.belongsTo(db.User, { foreignKey: "userId" });

// User ↔ Subscription (1:M)
db.User.hasMany(db.Subscription, { foreignKey: "userId" });
db.Subscription.belongsTo(db.User, { foreignKey: "userId" });

// User ↔ Loginlog (1:M)
db.User.hasMany(db.Loginlog, { foreignKey: "userId" });
db.Loginlog.belongsTo(db.User, { foreignKey: "userId" });

// University
// University ↔ Student (1:M)
db.University.hasMany(db.Student, { foreignKey: "universityId" });
db.Student.belongsTo(db.University, { foreignKey: "universityId" });

// Library
// Library ↔ Subject (1:M)
db.Library.hasMany(db.Subject, { foreignKey: "libraryId" });
db.Subject.belongsTo(db.Library, { foreignKey: "libraryId" });

// Library ↔ Subscription (1:M)
db.Library.hasMany(db.Subscription, { foreignKey: "libraryId" });
db.Subscription.belongsTo(db.Library, { foreignKey: "libraryId" });

// Subject
// Subject ↔ Lecture (1:M)
db.Subject.hasMany(db.Lecture, { foreignKey: "subjectId" });
db.Lecture.belongsTo(db.Subject, { foreignKey: "subjectId" });

// Library ↔ Discount (M:M)
db.Discount.belongsToMany(db.Library, {
  through: db.DiscountLibrary,
  foreignKey: "discountId",
});
db.Library.belongsToMany(db.Discount, {
  through: db.DiscountLibrary,
  foreignKey: "libraryId",
});

// Optional: Subscription ↔ Discount (1:M) if you want to track applied discount
db.Discount.hasMany(db.Subscription, { foreignKey: "discountId" });
db.Subscription.belongsTo(db.Discount, { foreignKey: "discountId" });

// Lecture
// Lecture ↔ Flashcard (1:M)
db.Lecture.hasMany(db.Flashcard, { foreignKey: "lectureId" });
db.Flashcard.belongsTo(db.Lecture, { foreignKey: "lectureId" });

module.exports = db;

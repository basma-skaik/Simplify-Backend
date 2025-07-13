const express = require("express");
const cors = require("cors");
require("dotenv").config();
// Start the Telegram bot listener
require("./app/utils/telegramBot");
const session = require("express-session");
const cookieParser = require("cookie-parser");
const path = require("path");

const authRoutes = require("./app/routes/auth.routes");
const adminRoutes = require("./app/routes/admin.routes");
const studentRoutes = require("./app/routes/student.routes");
const libraryRoutes = require("./app/routes/library.routes");
const lectureRoutes = require("./app/routes/lecture.routes");
const subscriptionRoutes = require("./app/routes/subscription.routes");
const universityRoutes = require("./app/routes/university.routes");
const subjectRoutes = require("./app/routes/subject.routes");
const discountRoutes = require("./app/routes/discount.routes");
const filesRoutes = require("./app/routes/files.routes");

const app = express();

// Middleware
app.use(cookieParser());

app.use(
  session({
    secret: process.env.SESSION_SECRET_kEY,
    resave: false,
    saveUninitialized: true,
  })
);

app.set("trust proxy", true);

app.use(
  cors({
    origin: "https://simplify", // Replace with your frontend URL
    credentials: true, // Allow cookies to be sent with requests
  })
);
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// This is the key line to serve static uploads
app.use("/uploads", express.static(path.join(__dirname, "uploads")));

const db = require("./db/models");
db.sequelize.sync({ force: false });
// if (process.env.NODE_ENV === "development") {
//   db.sequelize.sync({ force: false, alter: true });
// } else {
//   db.sequelize.sync({ force: false });
// }

app.use("/api/auth", authRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/student", studentRoutes);
app.use("/api/library", libraryRoutes);
app.use("/api/lecture", lectureRoutes);
app.use("/api/subscription", subscriptionRoutes);
app.use("/api/university", universityRoutes);
app.use("/api/subject", subjectRoutes);
app.use("/api/discount", discountRoutes);
app.use("/api/files", filesRoutes);

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}.`);
});

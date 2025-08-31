const express = require("express");
const cors = require("cors");
const session = require("express-session");
const cookieParser = require("cookie-parser");
const path = require("path");
const os = require("os");
require("dotenv").config();

if (process.env.NODE_ENV === "production") {
  require("./app/utils/telegramBot");
}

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
    secret: process.env.SESSION_SECRET_kEY || "session-secret-key",
    resave: false,
    saveUninitialized: true,
    cookie: {
      secure: process.env.NODE_ENV === "production", // only send cookie over HTTPS in production
      httpOnly: true,
      sameSite: "lax",
    },
  })
);

app.set("trust proxy", true);

app.use(
  cors({
    origin: process.env.FRONTEND_URL || "https://simplify-md.vercel.app",
    credentials: true,
  })
);

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Static files
app.use("/uploads", express.static(path.join(__dirname, "uploads")));

// Database
const db = require("./db/models");
// db.sequelize.sync({ force: false });

(async () => {
  try {
    if (process.env.NODE_ENV === "development") {
      await db.sequelize.sync({ alter: true });
    } else {
      await db.sequelize.sync({ force: false });
    }
    console.log("Database synced successfully.");
  } catch (err) {
    console.error("Database sync failed:", err);
  }
})();

// Routes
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

app.get("/api/files/test-decrypt", (req, res) => {
  res.sendFile(path.join(__dirname, "test-decrypt.html"));
});

// Get local IP address
function getLocalExternalIP() {
  const interfaces = os.networkInterfaces();
  for (const name of Object.keys(interfaces)) {
    for (const iface of interfaces[name]) {
      if (iface.family === "IPv4" && !iface.internal) {
        return iface.address;
      }
    }
  }
  return "localhost";
}

// Server
const PORT = process.env.PORT || 3000;
app.listen(PORT, "0.0.0.0", () => {
  const localIP = getLocalExternalIP();
  console.log(`🚀 Server is running in ${process.env.NODE_ENV} mode`);
  console.log(`🔗 Local:    http://localhost:${PORT}`);
  console.log(`🌐 Network:  http://${localIP}:${PORT}`);
});

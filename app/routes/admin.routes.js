const express = require("express");
const router = express.Router();
const { authJwt } = require("../middlewares");
const upload = require("../middlewares/fileUpload");
const adminController = require("../controllers/admin.controller");

// router.post(
//   "/structure-course",
//   [authJwt.verifyToken, authJwt.checkAdmin, upload.arrayToS3("files", 5)],
//   adminController.generateStructuredCourse
// );

router.post(
  "/structure-course/subjects/:subjectId",
  [
    authJwt.verifyToken,
    authJwt.checkAdmin,
    upload.fieldsToS3([
      { name: "slides", maxCount: 5 },
      { name: "pastExamQuestions", maxCount: 5 },
      { name: "records", maxCount: 5 },
    ]),
  ],
  adminController.generateStructuredCourse
);

// router.post(
//   "/create-update",
//   [authJwt.verifyToken, authJwt.checkAdmin, upload.singleToS3("media")],
//   adminController.createUpdate
// );

router.get(
  "/dashboard-stats",
  [authJwt.verifyToken, authJwt.checkAdmin],
  adminController.getDashboardStats
);

module.exports = router;

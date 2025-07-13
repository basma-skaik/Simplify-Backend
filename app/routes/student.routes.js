const express = require("express");
const router = express.Router();
const { authJwt } = require("../middlewares");
const upload = require("../middlewares/fileUpload");
const studentController = require("../controllers/student.controller");

router.put(
  "/complete-profile/:universityId",
  [
    authJwt.verifyToken,
    authJwt.checkStudent,
    upload.singleToS3("profilePicture"),
  ],
  studentController.completeStudentProfile
);

router.get(
  "/profile",
  [authJwt.verifyToken, authJwt.checkStudent || authJwt.checkAdmin],
  studentController.getStudentProfile
);

module.exports = router;

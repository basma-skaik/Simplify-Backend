const express = require("express");
const router = express.Router();
const { authJwt } = require("../middlewares");
const upload = require("../middlewares/fileUpload");
const setInlineHeader = require("../middlewares/setInlineHeader");
const LectureController = require("../controllers/lecture.controller");

router.get(
  "/subjects/:subjectId",
  [authJwt.verifyToken, authJwt.checkAdminOrStudent, setInlineHeader],
  LectureController.getLectures
);

router.get(
  "/:lectureId",
  [authJwt.verifyToken, authJwt.checkAdminOrStudent, setInlineHeader],
  LectureController.getLectureById
);

router.post(
  "/subjects/:subjectId",
  [
    authJwt.verifyToken,
    authJwt.checkAdmin,
    upload.fieldsToS3([
      { name: "coverImg", maxCount: 1 },
      { name: "lecture3g", maxCount: 5 },
      { name: "slides", maxCount: 5 },
      { name: "pastExamQuestions", maxCount: 5 },
      { name: "records", maxCount: 5 },
      { name: "usmle", maxCount: 1 },
      { name: "videos", maxCount: 1 },
    ]),
  ],
  LectureController.createLecture
);

router.put(
  "/:lectureId/subjects/:subjectId",
  [
    authJwt.verifyToken,
    authJwt.checkAdmin,
    upload.fieldsToS3([
      { name: "coverImg", maxCount: 1 },
      { name: "lecture3g", maxCount: 5 },
      { name: "slides", maxCount: 5 },
      { name: "pastExamQuestions", maxCount: 5 },
      { name: "records", maxCount: 5 },
      { name: "usmle", maxCount: 1 },
      { name: "videos", maxCount: 1 },
    ]),
  ],
  LectureController.updateLecture
);

router.delete(
  "/:lectureId/subjects/:subjectId",
  [authJwt.verifyToken, authJwt.checkAdmin],
  LectureController.deleteLecture
);

// Download a specific lecture file by field name and index
// GET /lectures/123/files/slides/0
router.get(
  "/:lectureId/files/:field/:fileIndex",
  [authJwt.verifyToken, authJwt.checkAdmin],
  LectureController.downloadLectureFile
);

module.exports = router;

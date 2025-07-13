const express = require("express");
const router = express.Router();
const { authJwt } = require("../middlewares");
const upload = require("../middlewares/fileUpload");
const setInlineHeader = require("../middlewares/setInlineHeader");
const SubjectController = require("../controllers/subject.controller");

router.get(
  "/library/:libraryId",
  [authJwt.verifyToken, authJwt.checkAdminOrStudent, setInlineHeader],
  SubjectController.getSubjects
);

router.get(
  "/:subjectId",
  [authJwt.verifyToken, authJwt.checkAdminOrStudent, setInlineHeader],
  SubjectController.getSubjectById
);

router.post(
  "/library/:libraryId",
  [
    authJwt.verifyToken,
    authJwt.checkAdmin,
    upload.fieldsToS3([{ name: "coverImg", maxCount: 1 }]),
  ],
  SubjectController.createSubject
);

router.put(
  "/:subjectId/library/:libraryId",
  [
    authJwt.verifyToken,
    authJwt.checkAdmin,
    upload.fieldsToS3([{ name: "coverImg", maxCount: 1 }]),
  ],
  SubjectController.updateSubject
);

router.delete(
  "/:subjectId/library/:libraryId",
  [authJwt.verifyToken, authJwt.checkAdmin],
  SubjectController.deleteSubject
);

module.exports = router;

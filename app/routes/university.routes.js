const express = require("express");
const router = express.Router();
const { authJwt } = require("../middlewares");
const upload = require("../middlewares/fileUpload");
const setInlineHeader = require("../middlewares/setInlineHeader");
const universityController = require("../controllers/university.controller");

router.post(
  "/",
  [authJwt.verifyToken, authJwt.checkAdmin, upload.singleToS3("coverImg")],
  universityController.createUniversity
);

router.put(
  "/:universityId",
  [authJwt.verifyToken, authJwt.checkAdmin, upload.singleToS3("coverImg")],
  universityController.updateUniversity
);

router.delete(
  "/:universityId",
  [authJwt.verifyToken, authJwt.checkAdmin],
  universityController.deleteUniversity
);

router.get(
  "/",
  [authJwt.verifyToken, authJwt.checkAdminOrStudent, setInlineHeader],
  universityController.getAllUniversities
);

router.get(
  "/:universityId",
  [authJwt.verifyToken, authJwt.checkAdminOrStudent, setInlineHeader],
  universityController.getUniversityById
);

module.exports = router;

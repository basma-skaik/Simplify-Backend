const express = require("express");
const router = express.Router();
const { authJwt } = require("../middlewares");
const upload = require("../middlewares/fileUpload");
const adminController = require("../controllers/admin.controller");

router.get(
  "/test-relationship/:userId",
  [authJwt.verifyToken, authJwt.checkAdmin],
  adminController.testRelationship
);

router.post(
  "/structure-course",
  [authJwt.verifyToken, authJwt.checkAdmin, upload.arrayToS3("files", 5)],
  adminController.generateStructuredCourse
);

router.post(
  "/create-update",
  [authJwt.verifyToken, authJwt.checkAdmin, upload.singleToS3("media")],
  adminController.createUpdate
);

module.exports = router;

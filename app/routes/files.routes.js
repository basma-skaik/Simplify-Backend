const express = require("express");
const router = express.Router();
const { authJwt } = require("../middlewares");
const fileController = require("../controllers/file.controller");

router.get(
  "/", // e.g. GET /api/files/uploads/myfile.pdf
  [authJwt.verifyToken, authJwt.checkAdminOrStudent],
  fileController.streamFileFromS3
);

module.exports = router;

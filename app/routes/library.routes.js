const express = require("express");
const router = express.Router();
const { authJwt } = require("../middlewares");
const upload = require("../middlewares/fileUpload");
const setInlineHeader = require("../middlewares/setInlineHeader");
const LibraryController = require("../controllers/library.controller");

router.get(
  "/university/:universityId",
  [authJwt.verifyToken, authJwt.checkAdminOrStudent, setInlineHeader],
  LibraryController.getLibraries
);

router.get(
  "/:libraryId",
  [authJwt.verifyToken, authJwt.checkAdminOrStudent, setInlineHeader],
  LibraryController.getLibraryById
);

router.post(
  "/university/:universityId",
  [
    authJwt.verifyToken,
    authJwt.checkAdmin,
    upload.fieldsToS3([
      { name: "coverImg", maxCount: 1 },
      { name: "book", maxCount: 1 },
    ]),
  ],
  LibraryController.createLibrary
);

router.put(
  "/:libraryId/university/:universityId",
  [
    authJwt.verifyToken,
    authJwt.checkAdmin,
    upload.fieldsToS3([
      { name: "coverImg", maxCount: 1 },
      { name: "book", maxCount: 1 },
    ]),
  ],
  LibraryController.updateLibrary
);

router.delete(
  "/:libraryId/university/:universityId",
  [authJwt.verifyToken, authJwt.checkAdmin],
  LibraryController.deleteLibrary
);

module.exports = router;

const fs = require("fs");
const path = require("path");
const https = require("https");

const TEMP_DIR = path.resolve(__dirname, "../../temp_files");

// Ensure temp directory exists
if (!fs.existsSync(TEMP_DIR)) {
  fs.mkdirSync(TEMP_DIR, { recursive: true });
}

/**
 * Download a file from a public S3 URL to a temp folder.
 * @param {string} url - The S3 file URL.
 * @returns {Promise<string>} - Local file path.
 */
function downloadFileFromUrl(url) {
  return new Promise((resolve, reject) => {
    const fileName = `${Date.now()}-${path.basename(url.split("?")[0])}`;
    const tempPath = path.join(TEMP_DIR, fileName);

    const fileStream = fs.createWriteStream(tempPath);
    https
      .get(url, (response) => {
        if (response.statusCode !== 200) {
          return reject(
            new Error(`Failed to download file: ${response.statusCode}`)
          );
        }

        response.pipe(fileStream);
        fileStream.on("finish", () => {
          fileStream.close(() => resolve(tempPath));
        });
      })
      .on("error", (err) => {
        fs.unlink(tempPath, () => reject(err));
      });
  });
}

/**
 * Deletes a file if it exists
 * @param {string} filePath - Full file path to delete
 */
function safeDelete(filePath) {
  try {
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
      console.log(`Deleted: ${filePath}`);
    }
  } catch (err) {
    console.error(`Failed to delete file ${filePath}`, err);
  }
}

module.exports = { downloadFileFromUrl, safeDelete };

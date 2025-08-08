const {
  S3Client,
  PutObjectCommand,
  DeleteObjectCommand,
} = require("@aws-sdk/client-s3");
const multer = require("multer");
const { randomUUID } = require("crypto");

// Setup memory storage for multer
const storage = multer.memoryStorage();
const upload = multer({ storage });

// Environment variables
const CLOUDFRONT_DOMAIN = process.env.CLOUDFRONT_DOMAIN;
const S3_BUCKET_NAME = process.env.S3_BUCKET_NAME;
const REGION = process.env.AWS_REGION;

// Initialize S3 client
const s3 = new S3Client({
  region: REGION,
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
  },
});

// Helper: Extract the object key from a CloudFront or S3 URL
function extractS3Key(urlOrKey) {
  try {
    // Try to parse as URL
    return new URL(urlOrKey).pathname.slice(1); // Remove leading slash from pathname
  } catch {
    // If not a valid URL, assume input is already the S3 key
    return urlOrKey;
  }
}

// 🟢 Upload a single file to S3 and store only the key
upload.singleToS3 = (fieldName) => [
  upload.single(fieldName),
  async (req, res, next) => {
    if (!req.file) return next();

    const file = req.file;
    const filename = `${Date.now()}-${randomUUID()}-${file.originalname.replace(
      /\s+/g,
      "_"
    )}`;
    const key = `uploads/${filename}`;

    try {
      await s3.send(
        new PutObjectCommand({
          Bucket: S3_BUCKET_NAME,
          Key: key,
          Body: file.buffer,
          ContentType: file.mimetype,
        })
      );
      req.file.key = key; // 🔥 Store only the key
      req.file.location = `https://${CLOUDFRONT_DOMAIN}/${key}`;
      next();
    } catch (err) {
      console.error("S3 upload failed:", err.message);
      res.status(500).json({ message: "S3 upload failed", error: err.message });
    }
  },
];

// 🟢 Upload multiple files (array)
upload.arrayToS3 = (fieldName, maxCount) => [
  upload.array(fieldName, maxCount),
  async (req, res, next) => {
    if (!req.files || req.files.length === 0) return next();

    req.fileKeys = [];
    req.fileLocations = [];

    try {
      for (const file of req.files) {
        const filename = `${Date.now()}-${randomUUID()}-${file.originalname.replace(
          /\s+/g,
          "_"
        )}`;
        const key = `uploads/${filename}`;
        const location = `https://${CLOUDFRONT_DOMAIN}/${key}`;

        await s3.send(
          new PutObjectCommand({
            Bucket: S3_BUCKET_NAME,
            Key: key,
            Body: file.buffer,
            ContentType: file.mimetype,
          })
        );

        req.fileKeys.push(key);
        req.fileLocations.push(location);
      }
      next();
    } catch (err) {
      console.error("S3 upload failed:", err.message);
      res.status(500).json({ message: "S3 upload failed", error: err.message });
    }
  },
];

// 🟢 Upload files by fields (multi-part with multiple fields)
upload.fieldsToS3 = (fields) => [
  upload.fields(fields),
  async (req, res, next) => {
    if (!req.files || Object.keys(req.files).length === 0) return next();

    req.s3Keys = {};

    try {
      for (const fieldName in req.files) {
        req.s3Keys[fieldName] = [];

        for (const file of req.files[fieldName]) {
          const filename = `${Date.now()}-${randomUUID()}-${file.originalname.replace(
            /\s+/g,
            "_"
          )}`;
          const key = `uploads/${filename}`;

          await s3.send(
            new PutObjectCommand({
              Bucket: S3_BUCKET_NAME,
              Key: key,
              Body: file.buffer,
              ContentType: file.mimetype,
            })
          );

          req.s3Keys[fieldName].push(key);
        }
      }

      next();
    } catch (err) {
      console.error("S3 upload failed:", err.message);
      res.status(500).json({ message: "S3 upload failed", error: err.message });
    }
  },
];

// 🟢 Delete a file from S3 using full CloudFront or S3 URL
upload.deleteFromS3 = async function (cloudfrontOrS3Url) {
  if (!cloudfrontOrS3Url) {
    throw new Error("URL is required for deletion");
  }

  const key = extractS3Key(cloudfrontOrS3Url);

  try {
    await s3.send(
      new DeleteObjectCommand({
        Bucket: S3_BUCKET_NAME,
        Key: key,
      })
    );
  } catch (err) {
    throw new Error(`Failed to delete object from S3: ${err.message}`);
  }
};

module.exports = upload;

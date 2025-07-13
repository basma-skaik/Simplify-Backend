const {
  S3Client,
  PutObjectCommand,
  DeleteObjectCommand,
} = require("@aws-sdk/client-s3");
// const {
//   getSignedUrl: getCloudFrontSignedUrl,
// } = require("@aws-sdk/cloudfront-signer");
const multer = require("multer");
const fs = require("fs");
const path = require("path");
const { randomUUID } = require("crypto");

const storage = multer.memoryStorage();
const upload = multer({ storage });

const CLOUDFRONT_DOMAIN = process.env.CLOUDFRONT_DOMAIN;
const S3_BUCKET_NAME = process.env.S3_BUCKET_NAME;

const s3 = new S3Client({
  region: process.env.AWS_REGION,
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
  },
});

// // Read private key content once
// const privateKeyPath = path.resolve(process.env.CF_PRIVATE_KEY_PATH);
// const privateKey = fs.readFileSync(privateKeyPath, "utf8");
// const keyPairId = process.env.CF_KEY_PAIR_ID;

// Extract S3 key from CloudFront URL
function extractS3Key(url) {
  try {
    return new URL(url).pathname.slice(1);
  } catch {
    throw new Error("Invalid CloudFront URL format");
  }
}

// Middleware for uploading single file to S3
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
      req.file.location = `https://${CLOUDFRONT_DOMAIN}/${key}`;
      next();
    } catch (err) {
      res.status(500).json({ message: "S3 upload failed", error: err.message });
    }
  },
];

// Upload array of files to S3
upload.arrayToS3 = (fieldName, maxCount) => [
  upload.array(fieldName, maxCount),
  async (req, res, next) => {
    if (!req.files || req.files.length === 0) return next();

    req.fileLocations = [];

    try {
      for (const file of req.files) {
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

        req.fileLocations.push(`https://${CLOUDFRONT_DOMAIN}/${key}`);
      }
      next();
    } catch (err) {
      res.status(500).json({ message: "S3 upload failed", error: err.message });
    }
  },
];

// Upload multiple fields
upload.fieldsToS3 = (fields) => [
  upload.fields(fields),
  async (req, res, next) => {
    if (!req.files || Object.keys(req.files).length === 0) return next();

    req.s3Files = {};

    try {
      for (const fieldName in req.files) {
        req.s3Files[fieldName] = [];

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

          req.s3Files[fieldName].push(`https://${CLOUDFRONT_DOMAIN}/${key}`);
        }
      }
      next();
    } catch (err) {
      res.status(500).json({ message: "S3 upload failed", error: err.message });
    }
  },
];

// Generate signed CloudFront URL for public access
// upload.getSingleUrl = async function (cloudfrontUrl, expiresIn = 60 * 60 * 24) {
//   if (!cloudfrontUrl) throw new Error("CloudFront URL is required");

//   const expiryTimestamp = Math.floor(Date.now() / 1000) + expiresIn;
//   console.log(
//     "Signed URL Expires at:",
//     new Date(expiryTimestamp * 1000).toISOString()
//   );

//   try {
//     return getCloudFrontSignedUrl({
//       url: cloudfrontUrl,
//       keyPairId,
//       privateKey,
//       dateLessThan: expiryTimestamp,
//     });
//   } catch (error) {
//     throw new Error(
//       `Failed to generate signed CloudFront URL: ${error.message}`
//     );
//   }
// };

// Delete from S3 by CloudFront URL
upload.deleteFromS3 = async function (cloudfrontUrl) {
  if (!cloudfrontUrl)
    throw new Error("CloudFront URL is required for deletion");

  const key = extractS3Key(cloudfrontUrl);

  try {
    await s3.send(
      new DeleteObjectCommand({
        Bucket: S3_BUCKET_NAME,
        Key: key,
      })
    );
  } catch (error) {
    throw new Error(`Failed to delete object from S3: ${error.message}`);
  }
};

module.exports = upload;

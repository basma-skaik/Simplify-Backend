const { S3Client, GetObjectCommand } = require("@aws-sdk/client-s3");
const crypto = require("crypto");
const { InternalServerError } = require("../utils/customErrors");
const { S3_BUCKET_NAME, AWS_REGION } = process.env;
require("dotenv").config();

// AES-256 key (32 bytes). In production, generate per-session and share securely.
const AES_SECRET_KEY = Buffer.from(
  "3d9f4e7c8a1b0f6e5d4c3b2a99887766554433221100ffeeddccbbaa99887766",
  "hex"
); // store securely per session/user

const s3 = new S3Client({
  region: AWS_REGION,
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
  },
});

exports.streamFileFromS3 = async (req, res) => {
  const key = req.query.key;

  if (!key) {
    return res.status(400).json({ message: "Missing file key in query." });
  }

  try {
    const command = new GetObjectCommand({
      Bucket: S3_BUCKET_NAME,
      Key: key,
    });

    const { Body, ContentType } = await s3.send(command);

    /**Send the IV (initialization vector) and a session key alongside the response
     * (the key would normally be shared securely, e.g., via HTTPS + user session). */
    // Generate random IV for this stream
    const iv = crypto.randomBytes(16);

    // Create cipher stream
    const cipher = crypto.createCipheriv("aes-256-ctr", AES_SECRET_KEY, iv);

    // Send IV in headers so client knows how to decrypt
    res.setHeader("X-IV", iv.toString("hex"));
    res.setHeader("X-Content-Type", ContentType || "application/octet-stream");
    res.setHeader("Content-Type", "application/octet-stream");

    // Pipe S3 stream -> encrypt -> response
    Body.pipe(cipher).pipe(res);
  } catch (err) {
    const error = InternalServerError(err);
    return res.status(error.status).json({ message: error.message });
  }
};

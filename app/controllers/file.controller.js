const { S3Client, GetObjectCommand } = require("@aws-sdk/client-s3");
const { getSignedUrl } = require("@aws-sdk/s3-request-presigner");
const { InternalServerError } = require("../utils/customErrors");
const { S3_BUCKET_NAME, AWS_REGION } = process.env;

const s3 = new S3Client({
  region: AWS_REGION,
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
  },
});

exports.streamFileFromS3 = async (req, res) => {
  const key = req.query.key; // NOT req.params.key

  if (!key) {
    return res.status(400).json({ message: "Missing file key in query." });
  }

  const userRole = req.user.role;

  if (userRole !== "admin") {
    return res.status(403).json({ message: "Access denied" });
  }

  try {
    const command = new GetObjectCommand({
      Bucket: S3_BUCKET_NAME,
      Key: key,
    });

    const { Body, ContentType } = await s3.send(command);

    res.setHeader("Content-Type", ContentType || "application/octet-stream");
    Body.pipe(res);
  } catch (err) {
    const error = InternalServerError(err);
    return res.status(error.status).json({ message: error.message });
  }
};

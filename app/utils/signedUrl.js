// const fs = require("fs");
// const path = require("path");
// const { getSignedUrl } = require("@aws-sdk/cloudfront-signer");

// const CLOUDFRONT_DOMAIN = process.env.CLOUDFRONT_DOMAIN;
// const KEY_PAIR_ID = process.env.CF_KEY_PAIR_ID;
// const PRIVATE_KEY_PATH = process.env.CF_PRIVATE_KEY_PATH;

// console.log("PRIVATE_KEY is loaded?", PRIVATE_KEY_PATH);
// console.log("KEY_PAIR_ID:", KEY_PAIR_ID);
// console.log("CLOUDFRONT_DOMAIN:", CLOUDFRONT_DOMAIN);
// // Load the private key content
// const PRIVATE_KEY = fs.readFileSync(path.resolve(PRIVATE_KEY_PATH), "utf8");

// /**
//  * Generate a signed URL to restrict download access
//  * @param {string} fileKey - the file path in your S3 (e.g. "uploads/file.pdf")
//  * @param {number} expiresInSeconds - e.g. 600 (10 minutes)
//  */
// function generateSignedUrl(fileKey, expiresInSeconds = 600) {
//   const url = `https://${CLOUDFRONT_DOMAIN}/${fileKey}`;
//   console.log("Generating signed URL for:", url);
//   return getSignedUrl({
//     url,
//     keyPairId: KEY_PAIR_ID,
//     privateKey: PRIVATE_KEY,
//     expires: Math.floor(Date.now() / 1000) + expiresInSeconds,
//   });
// }

// module.exports = { generateSignedUrl };

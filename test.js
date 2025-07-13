// const { getSignedUrl } = require("@aws-sdk/cloudfront-signer");
// const { getSignedCookies } = require("@aws-sdk/cloudfront-signer");
// const fs = require("fs");
// const path = require("path");

// const privateKey = fs.readFileSync(path.resolve("./private_key.pem"), "utf8");

// // const signedUrl = getSignedUrl({
// //   url: "https://d3uy9co2fccd3a.cloudfront.net/uploads/1751307639064-19200772-2268-4e85-b3ab-6846f87c11eb-Broken_Arm.pdf",
// //   keyPairId: "K1V41CQ6BFF0SN", // Replace with actual ID
// //   privateKey,
// //   expires: Math.floor(Date.now() / 1000) + 600,
// // });

// const policy = {
//   Version: "2008-10-17",
//   Id: "PolicyForCloudFrontPrivateContent",
//   Statement: [
//     {
//       Sid: "AllowCloudFrontServicePrincipal",
//       Effect: "Allow",
//       Principal: {
//         Service: "cloudfront.amazonaws.com",
//       },
//       Action: "s3:GetObject",
//       Resource: "arn:aws:s3:::simplify-app-files/*",
//       Condition: {
//         StringEquals: {
//           "AWS:SourceArn":
//             "arn:aws:cloudfront::879602786082:distribution/E38GKTJVCID91U",
//         },
//       },
//     },
//   ],
// };

// const stringPoly = JSON.stringify(policy);
// const signedCookie = getSignedCookies({
//   // url: url,
//   keyPairId: "K1V41CQ6BFF0SN", // Replace with actual ID
//   privateKey,
//   expires: Math.floor(Date.now() / 1000) + 600,
//   // dateLessThan: expiry,
//   policy: stringPoly,
// });

// console.log("Signed URL:", signedCookie);

const { getSignedCookies } = require("@aws-sdk/cloudfront-signer");
const fs = require("fs");

const privateKey = fs.readFileSync("./private_key.pem", "utf8");

const signedCookies = getSignedCookies({
  keyPairId: "K1V41CQ6BFF0SN", // this is the CloudFront public key ID
  privateKey,
  policy: JSON.stringify({
    Statement: [
      {
        Resource: "https://d3uy9co2fccd3a.cloudfront.net/uploads/*",
        Condition: {
          DateLessThan: {
            "AWS:EpochTime": Math.floor(Date.now() / 1000) + 600, // expires in 10 mins
          },
        },
      },
    ],
  }),
});

console.log("Signed Cookies:", signedCookies);

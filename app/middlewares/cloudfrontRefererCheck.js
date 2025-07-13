// middlewares/cloudfrontRefererCheck.js
module.exports = function checkCloudFrontReferer(req, res, next) {
  const referer = req.headers.referer || "";
  const host = req.headers.host || "";
  const allowedDomain = process.env.CLOUDFRONT_DOMAIN;

  if (
    referer.startsWith(`https://${allowedDomain}`) ||
    host === allowedDomain
  ) {
    return next();
  }

  return res
    .status(403)
    .json({ message: "Access denied. Request must come from CloudFront." });
};

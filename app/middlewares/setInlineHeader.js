module.exports = function setInlineHeader(req, res, next) {
  res.setHeader("Content-Disposition", "inline");
  next();
};

exports.normalizePath = (req, filePath) => {
  if (!filePath) return null;
  const baseUrl = `${req.protocol}://${req.get("host")}`;
  return `${baseUrl}/${filePath.replace(/\\/g, "/")}`;
};

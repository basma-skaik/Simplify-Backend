function maskEmail(email) {
  const [name, domain] = email.split("@");
  if (name.length <= 3) {
    return name[0] + "***@" + domain;
  }
  return name.slice(0, 3) + "****@" + domain;
}

module.exports = maskEmail;

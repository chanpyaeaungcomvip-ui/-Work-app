function publicEmailDomain() {
  return String(process.env.PUBLIC_EMAIL_DOMAIN || 'airexpm.com')
    .trim()
    .replace(/^@/, '')
    .toLowerCase() || 'airexpm.com';
}

function syntheticEmail(localPart) {
  const local = String(localPart || 'user')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '')
    .slice(0, 40) || 'user';
  return `${local}@${publicEmailDomain()}`;
}

module.exports = { publicEmailDomain, syntheticEmail };

const DEVELOPER_EMAIL = String(process.env.DEVELOPER_EMAIL || 'developer@taskshop.com').toLowerCase();
const DEVELOPER_USERNAME = String(process.env.DEVELOPER_USERNAME || 'developer').toLowerCase();

function isDeveloper(user) {
  if (!user) return false;
  if (user.is_developer === true || user.is_developer === 't' || user.is_developer === 1) return true;
  const email = String(user.email || '').toLowerCase();
  const username = String(user.username || '').toLowerCase();
  return email === DEVELOPER_EMAIL || username === DEVELOPER_USERNAME;
}

module.exports = { isDeveloper, DEVELOPER_EMAIL, DEVELOPER_USERNAME };

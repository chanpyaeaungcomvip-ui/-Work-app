const { getMaintenancePayload } = require('../services/platformSettingsService');

function sendMaintenance(res, payload) {
  return res.status(503).json({
    code: 'MAINTENANCE',
    kind: payload.kind,
    message: payload.message,
  });
}

async function blockCustomerIfMaintenance(req, res, next) {
  try {
    const m = await getMaintenancePayload();
    if (!m.enabled) return next();
    return sendMaintenance(res, m);
  } catch (err) {
    next(err);
  }
}

module.exports = { blockCustomerIfMaintenance, sendMaintenance };

const memberService = require('../services/member.service');
const { sendSuccess } = require('../utils/response');

async function getDashboard(req, res, next) {
  try {
    const dashboard = await memberService.getMemberDashboard(req.user.id);
    return sendSuccess(res, {
      locale: req.locale,
      data: dashboard,
    });
  } catch (err) {
    next(err);
  }
}

async function updateProfile(req, res, next) {
  try {
    const updated = await memberService.updateProfile(req.user.id, req.body);
    return sendSuccess(res, {
      locale: req.locale,
      message: {
        am: 'የመለያ መረጃዎ ተዘምኗል።',
        en: 'Profile preferences updated successfully.',
      },
      data: { user: updated },
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getDashboard,
  updateProfile,
};

const referenceRepo = require('../repositories/reference.repo');
const { sendSuccess } = require('../utils/response');
const { toEthiopianDate, getCurrentBillingPeriod } = require('../utils/ethiopianCalendar');
const { ORG_NAME_AM, ORG_NAME_EN } = require('../config/constants');

async function getBootstrap(req, res, next) {
  try {
    const [regions, banks, settings, stats] = await Promise.all([
      referenceRepo.getActiveRegions(),
      referenceRepo.getPartnerBanks(false),
      referenceRepo.getAllSettings(),
      referenceRepo.getPublicStats(),
    ]);

    return sendSuccess(res, {
      locale: req.locale,
      data: {
        organization: {
          nameEn: settings.map.org_name_en || ORG_NAME_EN,
          nameAm: settings.map.org_name_am || ORG_NAME_AM,
          supportPhone: settings.map.support_phone || '+251-11-667-8900',
          supportEmail: settings.map.support_email || 'support@mudaysacco.et',
          telegramChannelUrl: settings.map.telegram_channel_url || 'https://t.me/MudaySaccoOfficial',
        },
        financialParameters: {
          shareUnitPriceEtb: Number(settings.map.share_unit_price_etb || 500),
          minInitialShares: Number(settings.map.min_initial_shares || 10),
          defaultMonthlySavingEtb: Number(settings.map.default_monthly_saving_etb || 1000),
          monthlyDueDay: Number(settings.map.monthly_due_day || 10),
        },
        calendar: {
          currentBillingPeriod: getCurrentBillingPeriod(),
          todayEthiopian: toEthiopianDate(new Date()),
        },
        regionalCategories: regions,
        partnerBanks: banks,
        publicStats: stats,
      },
    });
  } catch (err) {
    next(err);
  }
}

async function submitContactInquiry(req, res, next) {
  try {
    const inquiryId = await referenceRepo.createContactInquiry(req.body);
    return sendSuccess(res, {
      statusCode: 201,
      locale: req.locale,
      message: {
        am: 'መልዕክትዎ በተሳካ ሁኔታ ተልኳል። የድጋፍ ቡድናችን በቅርቡ ያገኝዎታል።',
        en: 'Your inquiry has been submitted successfully. Our support team will contact you shortly.',
      },
      data: { inquiryId },
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getBootstrap,
  submitContactInquiry,
};

const PAYMENT_TYPE_LABELS = {
  INITIAL_SHARE: { en: 'Initial Share Purchase', am: 'የመጀመሪያ አክሲዮን ግዥ' },
  ADDITIONAL_SHARE: { en: 'Additional Share Purchase', am: 'ተጨማሪ አክሲዮን ግዥ' },
  MONTHLY_SAVING: { en: 'Monthly Compulsory Savings', am: 'ወርሃዊ መደበኛ ቁጠባ' },
  COMBINED_SHARE_AND_SAVING: {
    en: 'Combined Share & Monthly Savings',
    am: 'የአክሲዮን እና ወርሃዊ ቁጠባ ጥምር ክፍያ',
  },
};

/**
 * Normalizes Ethiopian & international phone numbers to E.164 format (+251...).
 */
function normalizePhoneNumber(rawPhone) {
  if (!rawPhone) return '';
  let cleaned = String(rawPhone).trim().replace(/[\s\-()]/g, '');
  if (cleaned.startsWith('00')) {
    cleaned = `+${cleaned.slice(2)}`;
  } else if (cleaned.startsWith('09') || cleaned.startsWith('07')) {
    cleaned = `+251${cleaned.slice(1)}`;
  } else if (/^9\d{8}$/.test(cleaned) || /^7\d{8}$/.test(cleaned)) {
    cleaned = `+251${cleaned}`;
  } else if (!cleaned.startsWith('+')) {
    cleaned = `+${cleaned}`;
  }
  return cleaned;
}

/**
 * Interpolates {{variable}} placeholders safely inside bilingual notification templates.
 */
function interpolateTemplate(templateText, variables = {}) {
  if (!templateText) return '';
  return String(templateText).replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_, key) => {
    const val = variables[key];
    return val !== undefined && val !== null ? String(val) : '';
  });
}

function buildCsvWithBom(headers, rows) {
  const escapeCell = (val) => {
    if (val === null || val === undefined) return '""';
    const str = String(val).replace(/"/g, '""');
    return `"${str}"`;
  };
  const headerLine = headers.map(escapeCell).join(',');
  const dataLines = rows.map((row) => row.map(escapeCell).join(','));
  // UTF-8 BOM (\uFEFF) guarantees Amharic Ethiopic text opens cleanly in Microsoft Excel
  return `\uFEFF${[headerLine, ...dataLines].join('\r\n')}`;
}

module.exports = {
  PAYMENT_TYPE_LABELS,
  normalizePhoneNumber,
  interpolateTemplate,
  buildCsvWithBom,
};

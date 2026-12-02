const ETHIOPIAN_MONTHS = [
  { index: 1, am: 'መስከረም', en: 'Meskerem' },
  { index: 2, am: 'ጥቅምት', en: 'Tikimt' },
  { index: 3, am: 'ኅዳር', en: 'Hidar' },
  { index: 4, am: 'ታኅሣሥ', en: 'Tahsas' },
  { index: 5, am: 'ጥር', en: 'Tir' },
  { index: 6, am: 'የካቲት', en: 'Yekatit' },
  { index: 7, am: 'መጋቢት', en: 'Megabit' },
  { index: 8, am: 'ሚያዝያ', en: 'Miazia' },
  { index: 9, am: 'ግንቦት', en: 'Ginbot' },
  { index: 10, am: 'ሰኔ', en: 'Sene' },
  { index: 11, am: 'ሐምሌ', en: 'Hamle' },
  { index: 12, am: 'ነሐሴ', en: 'Nehase' },
  { index: 13, am: 'ጳጉሜን', en: 'Pagumen' },
];

const JD_EPOCH_OFFSET_AMETE_MIHRET = 1723856;

function gregorianToJdn(year, month, day) {
  const a = Math.floor((14 - month) / 12);
  const y = year + 4800 - a;
  const m = month + 12 * a - 3;
  return (
    day +
    Math.floor((153 * m + 2) / 5) +
    365 * y +
    Math.floor(y / 4) -
    Math.floor(y / 100) +
    Math.floor(y / 400) -
    32045
  );
}

/**
 * Converts a Gregorian date (Date or ISO string) into Ethiopian Calendar (ዓ.ም).
 */
function toEthiopianDate(input) {
  const date = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(date.getTime())) return null;

  // Use East Africa Time (UTC+3) calendar components
  const eatDate = new Date(date.getTime() + 3 * 60 * 60 * 1000);
  const gYear = eatDate.getUTCFullYear();
  const gMonth = eatDate.getUTCMonth() + 1;
  const gDay = eatDate.getUTCDate();

  const jdn = gregorianToJdn(gYear, gMonth, gDay);
  const r = (jdn - JD_EPOCH_OFFSET_AMETE_MIHRET) % 1461;
  const n = (r % 365) + 365 * Math.floor(r / 1460);

  const ethYear =
    4 * Math.floor((jdn - JD_EPOCH_OFFSET_AMETE_MIHRET) / 1461) +
    Math.floor(r / 365) -
    Math.floor(r / 1460);
  const ethMonth = Math.floor(n / 30) + 1;
  const ethDay = (n % 30) + 1;

  const monthObj = ETHIOPIAN_MONTHS[ethMonth - 1] || ETHIOPIAN_MONTHS[0];

  return {
    year: ethYear,
    month: ethMonth,
    day: ethDay,
    monthNameAm: monthObj.am,
    monthNameEn: monthObj.en,
    formattedAm: `${monthObj.am} ${ethDay}, ${ethYear} ዓ.ም`,
    formattedEn: `${monthObj.en} ${ethDay}, ${ethYear} E.C.`,
    gregorianIso: `${gYear}-${String(gMonth).padStart(2, '0')}-${String(gDay).padStart(2, '0')}`,
  };
}

function getCurrentBillingPeriod() {
  const nowEat = new Date(Date.now() + 3 * 60 * 60 * 1000);
  const y = nowEat.getUTCFullYear();
  const m = String(nowEat.getUTCMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

module.exports = {
  ETHIOPIAN_MONTHS,
  toEthiopianDate,
  getCurrentBillingPeriod,
};

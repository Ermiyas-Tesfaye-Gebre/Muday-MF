const fs = require('fs');
const PDFDocument = require('pdfkit');
const { toEthiopianDate } = require('../utils/ethiopianCalendar');
const { PAYMENT_TYPE_LABELS } = require('../utils/templates');
const { ORG_NAME_EN, ORG_NAME_AM } = require('../config/constants');

const ETHIOPIC_FONT_REGULAR = 'C:\\Windows\\Fonts\\ebrima.ttf';
const ETHIOPIC_FONT_BOLD = 'C:\\Windows\\Fonts\\ebrimabd.ttf';

/**
 * Generates an official bilingual Muday SACCO Cooperative Receipt Voucher PDF buffer.
 */
function generatePaymentVoucherPdf(payment) {
  return new Promise((resolve, reject) => {
    try {
      const doc = new PDFDocument({ size: 'A4', margin: 44 });
      const chunks = [];
      doc.on('data', (c) => chunks.push(c));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);

      const hasEthiopicFont = fs.existsSync(ETHIOPIC_FONT_REGULAR);
      if (hasEthiopicFont) {
        doc.registerFont('Ethiopic', ETHIOPIC_FONT_REGULAR);
        if (fs.existsSync(ETHIOPIC_FONT_BOLD)) {
          doc.registerFont('EthiopicBold', ETHIOPIC_FONT_BOLD);
        } else {
          doc.registerFont('EthiopicBold', ETHIOPIC_FONT_REGULAR);
        }
      }

      const regularFont = hasEthiopicFont ? 'Ethiopic' : 'Helvetica';
      const boldFont = hasEthiopicFont ? 'EthiopicBold' : 'Helvetica-Bold';

      // Outer border
      doc.rect(24, 24, doc.page.width - 48, doc.page.height - 48).lineWidth(1.5).stroke('#0F3D2E');
      doc.rect(28, 28, doc.page.width - 56, 86).fill('#0F3D2E');

      doc.font(boldFont).fontSize(15).fillColor('#FFFFFF');
      if (hasEthiopicFont) {
        doc.text(ORG_NAME_AM, 44, 42, { align: 'center', width: doc.page.width - 88 });
      }
      doc.fontSize(13).fillColor('#E8C56E').text(ORG_NAME_EN, 44, hasEthiopicFont ? 66 : 48, {
        align: 'center',
        width: doc.page.width - 88,
      });
      doc
        .font(regularFont)
        .fontSize(9.5)
        .fillColor('#DCE6E1')
        .text(
          hasEthiopicFont
            ? 'ኦፊሴላዊ የክፍያ ማረጋገጫ ደረሰኝ / OFFICIAL COOPERATIVE PAYMENT VOUCHER'
            : 'OFFICIAL COOPERATIVE PAYMENT VOUCHER',
          44,
          88,
          { align: 'center', width: doc.page.width - 88 }
        );

      let y = 136;
      const ethDate = toEthiopianDate(payment.payment_date);
      const verifiedEthDate = payment.verified_at ? toEthiopianDate(payment.verified_at) : null;
      const typeLabels = PAYMENT_TYPE_LABELS[payment.payment_type] || {
        en: payment.payment_type,
        am: payment.payment_type,
      };

      // Status Stamp Box
      doc.roundedRect(44, y, doc.page.width - 88, 48, 4).fillAndStroke('#F4F8F6', '#B7CFC5');
      doc.font(boldFont).fontSize(11).fillColor('#0F3D2E');
      doc.text(`Tracking No: ${payment.payment_tracking_no}`, 58, y + 10);
      doc.text(`Status: APPROVED ${hasEthiopicFont ? '/ ጸድቋል' : ''}`, doc.page.width - 230, y + 10, {
        width: 170,
        align: 'right',
      });
      doc.font(regularFont).fontSize(9).fillColor('#334E44');
      doc.text(
        `Member ID: ${payment.member_code}   |   Billing Period: ${payment.billing_period}`,
        58,
        y + 28
      );

      y += 68;

      const drawRow = (label, value) => {
        doc.font(boldFont).fontSize(9.5).fillColor('#3F544C').text(label, 52, y, { width: 195 });
        doc.font(regularFont).fontSize(10).fillColor('#14231D').text(String(value || '-'), 252, y, {
          width: doc.page.width - 300,
        });
        y += 24;
        doc.moveTo(52, y - 6).lineTo(doc.page.width - 52, y - 6).lineWidth(0.4).stroke('#E2DFD7');
      };

      drawRow(
        hasEthiopicFont ? 'Member Name / የአባል ስም' : 'Member Name',
        hasEthiopicFont ? `${payment.full_name_en} (${payment.full_name_am})` : payment.full_name_en
      );
      drawRow(
        hasEthiopicFont ? 'Registered Region / የክልል ምድብ' : 'Registered Region Category',
        hasEthiopicFont
          ? `${payment.region_code} - ${payment.region_name_en} (${payment.region_name_am})`
          : `${payment.region_code} - ${payment.region_name_en}`
      );
      drawRow(
        hasEthiopicFont ? 'Payment Purpose / የክፍያ ዓይነት' : 'Payment Purpose',
        hasEthiopicFont ? `${typeLabels.en} / ${typeLabels.am}` : typeLabels.en
      );
      drawRow(
        hasEthiopicFont ? 'Total Amount Paid / የተከፈለው መጠን' : 'Total Amount Paid',
        `${Number(payment.amount_paid_etb).toLocaleString('en-US', { minimumFractionDigits: 2 })} ETB`
      );
      if (Number(payment.share_component_etb) > 0 || Number(payment.saving_component_etb) > 0) {
        drawRow(
          'Allocation Breakdown',
          `Shares: ${Number(payment.share_component_etb).toFixed(2)} ETB  |  Monthly Savings: ${Number(
            payment.saving_component_etb
          ).toFixed(2)} ETB`
        );
      }
      drawRow(
        hasEthiopicFont ? 'Payment Date / የተከፈለበት ቀን' : 'Payment Date',
        ethDate ? `${ethDate.gregorianIso} (${ethDate.formattedAm})` : String(payment.payment_date)
      );
      drawRow(
        hasEthiopicFont ? 'Payment Location / የተከፈለበት ቦታ' : 'Payment Location',
        payment.payment_location_city
      );
      drawRow(
        hasEthiopicFont ? 'Bank & Branch / ባንክ እና ቅርንጫፍ' : 'Bank & Branch',
        `${payment.bank_name_en} — ${payment.bank_branch_name}`
      );
      drawRow(
        hasEthiopicFont ? 'Bank Reference No. / የባንክ ማጣቀሻ' : 'Bank Reference No.',
        payment.bank_reference_no
      );
      drawRow(
        hasEthiopicFont ? 'Verified At / የጸደቀበት ቀን' : 'Verified At',
        verifiedEthDate
          ? `${verifiedEthDate.gregorianIso} (${verifiedEthDate.formattedAm})`
          : String(payment.verified_at || '-')
      );
      if (payment.admin_review_note) {
        drawRow('Verification Note', payment.admin_review_note);
      }

      y += 18;
      doc
        .font(regularFont)
        .fontSize(8.5)
        .fillColor('#56655E')
        .text(
          'This digital cooperative voucher is system-generated by MUDAY SAVING AND CREDIT COOPERATIVE upon administrative verification of the corresponding bank deposit receipt.',
          52,
          y,
          { width: doc.page.width - 104, align: 'center' }
        );

      doc.end();
    } catch (err) {
      reject(err);
    }
  });
}

module.exports = { generatePaymentVoucherPdf };

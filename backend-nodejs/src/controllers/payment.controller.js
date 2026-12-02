const paymentService = require('../services/payment.service');
const { sendSuccess } = require('../utils/response');

async function submitPayment(req, res, next) {
  try {
    const payment = await paymentService.submitPayment({
      user: req.user,
      body: req.body,
      file: req.file,
      ipAddress: req.ip,
    });

    return sendSuccess(res, {
      statusCode: 201,
      locale: req.locale,
      message: {
        am: 'የክፍያ ደረሰኝዎ በተሳካ ሁኔታ ተልኳል። በአስተዳዳሪ ከተረጋገጠ በኋላ ማሳወቂያ ይደርስዎታል።',
        en: 'Your payment receipt has been submitted successfully. You will be notified once verified by an administrator.',
      },
      data: payment,
    });
  } catch (err) {
    next(err);
  }
}

async function getMyHistory(req, res, next) {
  try {
    const result = await paymentService.getMyHistory(req.user.id, {
      page: Number(req.query.page || 1),
      limit: Number(req.query.limit || 20),
      paymentType: req.query.type || req.query.paymentType || 'ALL',
      status: req.query.status || 'ALL',
    });

    return sendSuccess(res, {
      locale: req.locale,
      data: result.items,
      meta: {
        total: result.total,
        page: Number(req.query.page || 1),
        limit: Number(req.query.limit || 20),
        summary: result.summary,
      },
    });
  } catch (err) {
    next(err);
  }
}

async function getPaymentDetail(req, res, next) {
  try {
    const payment = await paymentService.getAuthorizedPayment(req.params.id, req.user);
    return sendSuccess(res, {
      locale: req.locale,
      data: paymentService.formatPaymentResponse(payment),
    });
  } catch (err) {
    next(err);
  }
}

async function downloadReceiptFile(req, res, next) {
  try {
    const fileInfo = await paymentService.getReceiptFileInfo(req.params.id, req.user);
    res.setHeader('Content-Type', fileInfo.mimeType);
    res.setHeader('Content-Disposition', `inline; filename="${encodeURIComponent(fileInfo.originalName)}"`);
    return res.sendFile(fileInfo.absolutePath);
  } catch (err) {
    next(err);
  }
}

async function downloadOfficialVoucher(req, res, next) {
  try {
    const { pdfBuffer, filename } = await paymentService.getApprovedVoucherPdf(req.params.id, req.user);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    return res.send(pdfBuffer);
  } catch (err) {
    next(err);
  }
}

module.exports = {
  submitPayment,
  getMyHistory,
  getPaymentDetail,
  downloadReceiptFile,
  downloadOfficialVoucher,
};

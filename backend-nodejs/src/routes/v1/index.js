const express = require('express');
const publicRoutes = require('./public.routes');
const authRoutes = require('./auth.routes');
const memberRoutes = require('./member.routes');
const paymentRoutes = require('./payment.routes');
const adminRoutes = require('./admin.routes');
const telegramRoutes = require('./telegram.routes');

const router = express.Router();

router.use('/public', publicRoutes);
router.use('/auth', authRoutes);
router.use('/member', memberRoutes);
router.use('/payments', paymentRoutes);
router.use('/admin', adminRoutes);
router.use('/telegram', telegramRoutes);

module.exports = router;

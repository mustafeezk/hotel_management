const express = require('express');
// The payment routes are mounted under /api/bookings/:bookingId/payments.
// Inherit bookingId from that mount path so the controller can query the
// correct booking and payment records.
const router = express.Router({ mergeParams: true });

const {
    getBookingPayments,
    addBookingPayment,
} = require('../controller/paymentController');

router.get('/', getBookingPayments);
router.post('/', addBookingPayment);

module.exports = router;

const pool = require('../config/db');

const paymentMethods = ['cash', 'upi', 'card', 'bank_transfer'];
const toCents = (amount) => Math.round(Number(amount) * 100);

const getBookingPayments = async (req, res) => {
    const bookingId = Number(req.params.bookingId);
    if (!Number.isInteger(bookingId) || bookingId <= 0) {
        return res.status(400).json({ message: 'Invalid booking ID' });
    }

    try {
        const [bookingRows] = await pool.query(
            `SELECT booking_id, total_amount
             FROM bookings
             WHERE booking_id = ?`,
            [bookingId]
        );

        if (bookingRows.length === 0) {
            return res.status(404).json({ message: 'Booking not found' });
        }

        const [paymentRows] = await pool.query(
            `SELECT payment_id, amount_paid, payment_method, transaction_reference,
                    DATE_FORMAT(payment_date, '%Y-%m-%d %H:%i:%s') AS payment_date
             FROM payments
             WHERE booking_id = ?
             ORDER BY payment_date DESC, payment_id DESC`,
            [bookingId]
        );

        const totalAmountCents = toCents(bookingRows[0].total_amount);
        const amountPaidCents = paymentRows.reduce((total, payment) => total + toCents(payment.amount_paid), 0);

        return res.status(200).json({
            bookingId,
            totalAmount: totalAmountCents / 100,
            amountPaid: amountPaidCents / 100,
            remainingBalance: Math.max(0, totalAmountCents - amountPaidCents) / 100,
            payments: paymentRows,
        });
    } catch (error) {
        console.error('Payment history error:', error);
        return res.status(500).json({ message: 'Failed to load payment history' });
    }
};

const addBookingPayment = async (req, res) => {
    const bookingId = Number(req.params.bookingId);
    const { amount, paymentMethod, transactionReference = '' } = req.body;
    const paymentAmount = Number(amount);
    const reference = typeof transactionReference === 'string' ? transactionReference.trim() : null;
    const amountText = String(amount ?? '');

    if (!Number.isInteger(bookingId) || bookingId <= 0) {
        return res.status(400).json({ message: 'Invalid booking ID' });
    }
    if (!/^\d+(\.\d{1,2})?$/.test(amountText) || !Number.isFinite(paymentAmount) || paymentAmount <= 0) {
        return res.status(400).json({ message: 'Payment amount must be greater than zero and use no more than two decimal places' });
    }
    if (!paymentMethods.includes(paymentMethod)) {
        return res.status(400).json({ message: 'Select a valid payment method' });
    }
    if (reference === null || reference.length > 100) {
        return res.status(400).json({ message: 'Transaction reference must be 100 characters or fewer' });
    }

    let connection;
    try {
        connection = await pool.getConnection();
        await connection.beginTransaction();

        const [bookingRows] = await connection.query(
            `SELECT booking_id, total_amount
             FROM bookings
             WHERE booking_id = ?
             FOR UPDATE`,
            [bookingId]
        );

        if (bookingRows.length === 0) {
            await connection.rollback();
            return res.status(404).json({ message: 'Booking not found' });
        }

        const [paymentTotals] = await connection.query(
            `SELECT COALESCE(SUM(amount_paid), 0) AS amount_paid
             FROM payments
             WHERE booking_id = ?`,
            [bookingId]
        );

        const totalAmountCents = toCents(bookingRows[0].total_amount);
        const alreadyPaidCents = toCents(paymentTotals[0].amount_paid);
        const remainingBalanceCents = totalAmountCents - alreadyPaidCents;
        const paymentAmountCents = toCents(paymentAmount);

        if (paymentAmountCents > remainingBalanceCents) {
            await connection.rollback();
            return res.status(400).json({
                message: `Payment exceeds the remaining balance of ${Math.max(0, remainingBalanceCents / 100).toFixed(2)}`,
                remainingBalance: Math.max(0, remainingBalanceCents) / 100,
            });
        }

        const [insertResult] = await connection.query(
            `INSERT INTO payments (booking_id, amount_paid, payment_method, transaction_reference)
             VALUES (?, ?, ?, ?)`,
            [bookingId, paymentAmountCents / 100, paymentMethod, reference || null]
        );

        const [payments] = await connection.query(
            `SELECT payment_id, amount_paid, payment_method, transaction_reference,
                    DATE_FORMAT(payment_date, '%Y-%m-%d %H:%i:%s') AS payment_date
             FROM payments
             WHERE booking_id = ?
             ORDER BY payment_date DESC, payment_id DESC`,
            [bookingId]
        );

        await connection.commit();

        const amountPaidCents = payments.reduce((total, payment) => total + toCents(payment.amount_paid), 0);
        return res.status(201).json({
            message: 'Payment recorded successfully',
            bookingId,
            paymentId: insertResult.insertId,
            totalAmount: totalAmountCents / 100,
            amountPaid: amountPaidCents / 100,
            remainingBalance: Math.max(0, totalAmountCents - amountPaidCents) / 100,
            payments,
        });
    } catch (error) {
        if (connection) await connection.rollback();
        console.error('Add payment error:', error);
        return res.status(500).json({ message: 'Failed to record payment' });
    } finally {
        if (connection) connection.release();
    }
};

module.exports = { getBookingPayments, addBookingPayment };

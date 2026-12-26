const db = require('../config/db');

const getDashboardSummary = async (_req, res) => {
    try {
        const [availableRoomRows] = await db.query(
            `SELECT COUNT(*) AS availableRoomCount
             FROM rooms r
             WHERE r.maintenance_status = ?
               AND NOT EXISTS (
                   SELECT 1
                   FROM bookings b
                   WHERE b.room_id = r.room_id
                     AND b.booking_status IN (?, ?)
                     AND TIMESTAMP(b.check_in_date, b.check_in_time) <= CURRENT_TIMESTAMP
                     AND TIMESTAMP(b.check_out_date, b.check_out_time) > CURRENT_TIMESTAMP
               )`,
            ['active', 'confirmed', 'checked_in']
        );

        const [pendingPaymentRows] = await db.query(
            `SELECT COUNT(*) AS pendingPaymentCount,
                    COALESCE(SUM(pending_bookings.pending_amount), 0) AS totalPendingAmount
             FROM (
                 SELECT b.booking_id,
                        GREATEST(b.total_amount - COALESCE(SUM(p.amount_paid), 0), 0) AS pending_amount
                 FROM bookings b
                 LEFT JOIN payments p ON p.booking_id = b.booking_id
                 WHERE COALESCE(b.booking_status, '') <> ?
                 GROUP BY b.booking_id, b.total_amount
                 HAVING b.total_amount > COALESCE(SUM(p.amount_paid), 0)
             ) AS pending_bookings`,
            ['cancelled']
        );

        return res.status(200).json({
            availableRoomCount: Number(availableRoomRows[0]?.availableRoomCount ?? 0),
            pendingPaymentCount: Number(pendingPaymentRows[0]?.pendingPaymentCount ?? 0),
            totalPendingAmount: Number(pendingPaymentRows[0]?.totalPendingAmount ?? 0),
        });
    } catch (error) {
        console.error('Dashboard summary error:', error);
        return res.status(500).json({ message: 'Failed to load dashboard summary' });
    }
};

module.exports = { getDashboardSummary };

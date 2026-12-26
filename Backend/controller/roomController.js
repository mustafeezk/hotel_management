const db = require('../config/db');

const getRooms = async (_req, res) => {
    try {
        const [roomRows] = await db.query(
            `SELECT room_id, room_number, floor_number, maintenance_status
             FROM rooms
             ORDER BY floor_number, room_number`
        );

        const [bookingRows] = await db.query(
            `SELECT b.booking_id, b.room_id,
                    c.name AS guest_name,
                    c.phone_number,
                    DATE_FORMAT(check_in_date, '%Y-%m-%d') AS check_in_date,
                    TIME_FORMAT(check_in_time, '%H:%i:%s') AS check_in_time,
                    DATE_FORMAT(check_out_date, '%Y-%m-%d') AS check_out_date,
                    TIME_FORMAT(check_out_time, '%H:%i:%s') AS check_out_time,
                    number_of_guests,
                    b.total_amount,
                    COALESCE(p.amount_paid, 0) AS amount_paid,
                    b.total_amount - COALESCE(p.amount_paid, 0) AS remaining_balance,
                    b.booking_status,
                    proof.proof_id AS customer_document_id
             FROM bookings b
             JOIN customers c ON c.customer_id = b.customer_id
             LEFT JOIN (
                 SELECT booking_id, SUM(amount_paid) AS amount_paid
                 FROM payments
                 GROUP BY booking_id
             ) p ON p.booking_id = b.booking_id
             LEFT JOIN (
                 SELECT booking_id, MAX(proof_id) AS proof_id
                 FROM customer_id_proofs
                 WHERE booking_id IS NOT NULL
                 GROUP BY booking_id
             ) proof ON proof.booking_id = b.booking_id
             WHERE booking_status IN ('confirmed', 'checked_in')
             ORDER BY b.room_id, check_in_date, check_in_time`
        );

        const bookingsByRoom = new Map();
        for (const booking of bookingRows) {
            const roomBookings = bookingsByRoom.get(booking.room_id) || [];
            roomBookings.push(booking);
            bookingsByRoom.set(booking.room_id, roomBookings);
        }

        const rooms = roomRows.map((room) => ({
            ...room,
            bookings: bookingsByRoom.get(room.room_id) || []
        }));

        res.status(200).json(rooms);

    } catch (error) {
        console.error('Room availability error:', error);
        res.status(500).json({
            message: 'Failed to load room availability'
        });
    }
};

module.exports = { getRooms };

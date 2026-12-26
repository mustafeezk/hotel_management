
const pool = require('../config/db');
const fs = require('fs');
const path = require('path');
const { Readable } = require('stream');
const {
    uploadCustomerDocument: uploadToCloudinary,
    deleteCloudinaryDocument,
    getPrivateDownloadUrl,
} = require('../services/customerDocumentStorage');
const customerDocumentDirectory = path.resolve(__dirname, '../private_uploads/customer-documents');

let cleanupWorkerRunning = false;

const resolvePrivateDocumentPath = (storedPath) => {
    if (typeof storedPath !== 'string' || !storedPath.startsWith('customer-documents/')) {
        throw new Error('Stored document path is outside the customer document directory');
    }
    const filename = storedPath.slice('customer-documents/'.length);
    if (!/^[a-f0-9-]+\.(jpg|png)$/.test(filename)) {
        throw new Error('Stored document filename is invalid');
    }
    const resolved = path.resolve(customerDocumentDirectory, filename);
    if (path.dirname(resolved) !== customerDocumentDirectory) {
        throw new Error('Stored document path escaped its private directory');
    }
    return resolved;
};

const processDocumentCleanupQueue = async () => {
    if (cleanupWorkerRunning) return;
    cleanupWorkerRunning = true;
    try {
        const [jobs] = await pool.query(
            `SELECT cleanup_id, document_path, cloudinary_public_id
             FROM booking_document_cleanup_queue
             ORDER BY cleanup_id
             LIMIT 50`
        );
        for (const job of jobs) {
            try {
                const [stillReferenced] = job.cloudinary_public_id
                    ? await pool.query('SELECT proof_id FROM customer_id_proofs WHERE cloudinary_public_id = ? LIMIT 1', [job.cloudinary_public_id])
                    : job.document_path
                        ? await pool.query('SELECT proof_id FROM customer_id_proofs WHERE document_path = ? LIMIT 1', [job.document_path])
                        : [[]];
                if (stillReferenced.length) {
                    await pool.query('DELETE FROM booking_document_cleanup_queue WHERE cleanup_id = ?', [job.cleanup_id]);
                    continue;
                }
                if (job.cloudinary_public_id) {
                    await deleteCloudinaryDocument(job.cloudinary_public_id);
                }
                if (job.document_path) {
                    const filePath = resolvePrivateDocumentPath(job.document_path);
                    try {
                        await fs.promises.unlink(filePath);
                    } catch (error) {
                        if (error.code !== 'ENOENT') throw error;
                    }
                }
                await pool.query('DELETE FROM booking_document_cleanup_queue WHERE cleanup_id = ?', [job.cleanup_id]);
            } catch (error) {
                const message = String(error.code || 'DOCUMENT_CLEANUP_FAILED').slice(0, 100);
                console.error('Customer document cleanup pending for retry', { cleanupId: job.cleanup_id, code: error.code || 'CLEANUP_FAILED' });
                await pool.query(
                    `UPDATE booking_document_cleanup_queue
                     SET attempts = attempts + 1, last_error = ?
                     WHERE cleanup_id = ?`,
                    [message, job.cleanup_id]
                );
            }
        }
    } catch (error) {
        console.error('Unable to process customer document cleanup queue', { code: error.code });
    } finally {
        cleanupWorkerRunning = false;
    }
};

const enqueueFailedCloudinaryCleanup = async (assets, bookingId = null) => {
    for (const asset of assets) {
        try {
            await pool.query(
                `INSERT INTO booking_document_cleanup_queue (booking_id, document_path, cloudinary_public_id)
                 VALUES (?, NULL, ?)`,
                [bookingId, asset.publicId]
            );
        } catch (error) {
            // Keep the identifier in logs so an operator can reconcile the orphan manually.
            console.error('Unable to queue Cloudinary cleanup', { code: error.code || 'QUEUE_FAILED', publicId: asset.publicId });
        }
    }
};

const deleteBooking = async (req, res) => {
    const bookingIdText = String(req.params.bookingId ?? '');
    const bookingId = Number(bookingIdText);
    if (!/^\d+$/.test(bookingIdText) || !Number.isSafeInteger(bookingId) || bookingId <= 0) {
        return res.status(400).json({ message: 'Invalid booking ID' });
    }

    let connection;
    let transactionCommitted = false;
    const cleanupIds = [];
    try {
        connection = await pool.getConnection();
        await connection.beginTransaction();
        const [bookings] = await connection.query(
            'SELECT booking_id FROM bookings WHERE booking_id = ? FOR UPDATE',
            [bookingId]
        );
        if (!bookings.length) {
            await connection.rollback();
            return res.status(404).json({ message: 'Booking not found' });
        }

        const [payments] = await connection.query(
            'SELECT payment_id FROM payments WHERE booking_id = ? LIMIT 1 FOR UPDATE',
            [bookingId]
        );
        if (payments.length) {
            await connection.rollback();
            return res.status(409).json({
                message: 'This booking has payment history and cannot be permanently deleted. Cancel it to preserve its history.',
            });
        }

        const [documents] = await connection.query(
            `SELECT document_path, cloudinary_public_id
             FROM customer_id_proofs
             WHERE booking_id = ?
             FOR UPDATE`,
            [bookingId]
        );
        for (const document of documents) {
            const [queueResult] = await connection.query(
                `INSERT INTO booking_document_cleanup_queue
                    (booking_id, document_path, cloudinary_public_id)
                 VALUES (?, ?, ?)`,
                [bookingId, document.document_path, document.cloudinary_public_id]
            );
            cleanupIds.push(queueResult.insertId);
        }
        await connection.query('DELETE FROM customer_id_proofs WHERE booking_id = ?', [bookingId]);
        const [deleteResult] = await connection.query('DELETE FROM bookings WHERE booking_id = ?', [bookingId]);
        if (deleteResult.affectedRows !== 1) throw new Error('Booking was not deleted');
        await connection.commit();
        transactionCommitted = true;

        await processDocumentCleanupQueue();
        let pendingCleanupCount = 0;
        if (cleanupIds.length) {
            const [[countRow]] = await pool.query(
                'SELECT COUNT(*) AS pendingCleanupCount FROM booking_document_cleanup_queue WHERE cleanup_id IN (?)',
                [cleanupIds]
            );
            pendingCleanupCount = Number(countRow.pendingCleanupCount);
        }
        return res.status(200).json({
            message: pendingCleanupCount
                ? 'Booking deleted. Some document files are queued for cleanup retry.'
                : 'Booking and its customer documents were deleted successfully.',
            bookingId,
            cleanupPending: Number(pendingCleanupCount) > 0,
        });
    } catch (error) {
        if (connection && !transactionCommitted) await connection.rollback();
        console.error('Booking deletion error:', { bookingId, code: error.code || 'BOOKING_DELETE_FAILED' });
        if (transactionCommitted) {
            return res.status(200).json({
                message: 'Booking deleted. Document file cleanup remains queued for retry.',
                bookingId,
                cleanupPending: true,
            });
        }
        return res.status(500).json({ message: 'Failed to delete booking. No document files were removed.' });
    } finally {
        if (connection) connection.release();
    }
};

const createBooking = async (req, res) => {
    const uploadedFiles = req.files || [];
    if (!uploadedFiles.length) {
        return res.status(400).json({ message: 'A valid customer document image is required.' });
    }
    const {
        roomNumber,
        guestName,
        phoneNumber,
        checkIn,
        checkInTime,
        checkOut,
        checkOutTime,
        numberOfGuests,
        amountToPay,
        initialAmountPaid = 0,
        initialPaymentMethod,
        purpose
    } = req.body;

    if (
        !roomNumber ||
        !guestName?.trim() ||
        !phoneNumber?.trim() ||
        !checkIn ||
        !checkInTime ||
        !checkOut ||
        !checkOutTime ||
        !numberOfGuests ||
        !purpose?.trim() ||
        amountToPay === undefined ||
        amountToPay === ''
    ) {
        return res.status(400).json({
            message: 'Please provide all booking details'
        });
    }

    const timePattern = /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/;
    if (!timePattern.test(checkInTime) || !timePattern.test(checkOutTime)) {
        return res.status(400).json({
            message: 'Check-in and check-out times must use 24-hour HH:MM format'
        });
    }

    if (
        !Number.isInteger(Number(roomNumber)) ||
        !Number.isInteger(Number(numberOfGuests)) ||
        Number(numberOfGuests) <= 0 ||
        !Number.isFinite(Number(amountToPay)) ||
        Number(amountToPay) < 0 ||
        !Number.isFinite(Number(initialAmountPaid)) ||
        Number(initialAmountPaid) < 0 ||
        Number(initialAmountPaid) > Number(amountToPay)
    ) {
        return res.status(400).json({
            message: 'Invalid room, guest count, or amount'
        });
    }

    const paymentMethods = ['cash', 'upi', 'card', 'bank_transfer', 'other'];
    if (Number(initialAmountPaid) > 0 && !paymentMethods.includes(initialPaymentMethod)) {
        return res.status(400).json({
            message: 'Select a valid payment method for the initial payment'
        });
    }

    if (`${checkOut} ${checkOutTime}` <= `${checkIn} ${checkInTime}`) {
        return res.status(400).json({
            message: 'Check-out must be after check-in'
        });
    }

    let connection;
    const cloudinaryAssets = [];
    let cloudinaryUploadFailed = false;

    try {
        connection = await pool.getConnection();
        await connection.beginTransaction();

        // Find and lock the room
        const [rooms] = await connection.query(
            `SELECT room_id, maintenance_status
             FROM rooms
             WHERE room_number = ?
             FOR UPDATE`,
            [roomNumber]
        );

        if (rooms.length === 0) {
            await connection.rollback();
            return res.status(404).json({
                message: 'Room not found'
            });
        }

        const room = rooms[0];

        if (room.maintenance_status !== 'active') {
            await connection.rollback();
            return res.status(400).json({
                message: 'This room is under maintenance'
            });
        }

        // Check overlapping bookings
        const [existingBookings] = await connection.query(
            `SELECT booking_id
             FROM bookings
             WHERE room_id = ?
             AND booking_status IN ('confirmed', 'checked_in')
             AND TIMESTAMP(check_in_date, check_in_time) < TIMESTAMP(?, ?)
             AND TIMESTAMP(check_out_date, check_out_time) > TIMESTAMP(?, ?)`,
            [room.room_id, checkOut, checkOutTime, checkIn, checkInTime]
        );

        if (existingBookings.length > 0) {
            await connection.rollback();
            return res.status(409).json({
                message: 'Room is already booked for these dates'
            });
        }

        // Find existing customer by phone number
        const [customers] = await connection.query(
            `SELECT customer_id
             FROM customers
             WHERE phone_number = ?
             LIMIT 1`,
            [phoneNumber]
        );

        let customerId;

        if (customers.length > 0) {
            customerId = customers[0].customer_id;
        } else {
            const [customerResult] = await connection.query(
                `INSERT INTO customers (name, phone_number)
                 VALUES (?, ?)`,
                [guestName.trim(), phoneNumber.trim()]
            );

            customerId = customerResult.insertId;
        }

        // Insert booking
        const [bookingResult] = await connection.query(
            `INSERT INTO bookings (
                customer_id,
                room_id,
                check_in_date,
                check_in_time,
                check_out_date,
                check_out_time,
                number_of_guests,
                total_amount,
                purpose_of_stay,
                booking_status
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'confirmed')`,
            [
                customerId,
                room.room_id,
                checkIn,
                checkInTime,
                checkOut,
                checkOutTime,
                Number(numberOfGuests),
                Number(amountToPay),
                purpose.trim()
            ]
        );

        if (Number(initialAmountPaid) > 0) {
            await connection.query(
                `INSERT INTO payments (booking_id, amount_paid, payment_method)
                 VALUES (?, ?, ?)`,
                [bookingResult.insertId, Number(initialAmountPaid), initialPaymentMethod]
            );
        }

        const documentIds = [];
        for (const file of uploadedFiles) {
            let asset;
            try {
                asset = await uploadToCloudinary(file);
                cloudinaryAssets.push(asset);
            } catch (error) {
                cloudinaryUploadFailed = true;
                throw error;
            }
            const [documentResult] = await connection.query(
                `INSERT INTO customer_id_proofs
                    (customer_id, booking_id, proof_type, document_path,
                     storage_provider, cloudinary_public_id, cloudinary_secure_url, cloudinary_format)
                 VALUES (?, ?, 'customer_document', NULL, 'cloudinary', ?, ?, ?)`,
                [customerId, bookingResult.insertId, asset.publicId, asset.secureUrl, asset.format]
            );
            documentIds.push(documentResult.insertId);
        }

        await connection.commit();

        return res.status(201).json({
            message: 'Booking created successfully',
            bookingId: bookingResult.insertId,
            customerId,
            documentIds,
            roomNumber
        });

    } catch (error) {
        if (connection) {
            await connection.rollback().catch((rollbackError) => {
                console.error('Booking rollback failed', { code: rollbackError.code || 'ROLLBACK_FAILED' });
            });
        }
        const failedCleanupAssets = [];
        for (const asset of cloudinaryAssets) {
            try {
                await deleteCloudinaryDocument(asset.publicId);
            } catch (cleanupError) {
                failedCleanupAssets.push(asset);
                console.error('Cloudinary cleanup after failed booking is pending', {
                    code: cleanupError.code || 'CLEANUP_FAILED',
                    publicId: asset.publicId,
                });
            }
        }
        if (failedCleanupAssets.length) await enqueueFailedCloudinaryCleanup(failedCleanupAssets);

        console.error('Booking creation failed', { code: error.code || 'BOOKING_FAILED' });

        return res.status(cloudinaryUploadFailed ? 502 : 500).json({
            message: cloudinaryUploadFailed
                ? 'Unable to upload one or more customer documents. No booking was created.'
                : 'Failed to create booking. Please try again.'
        });

    } finally {
        if (connection) {
            connection.release();
        }
    }
};

const listCustomerDocuments = async (req, res) => {
    const bookingId = Number(req.params.bookingId);
    if (!Number.isSafeInteger(bookingId) || bookingId <= 0) {
        return res.status(400).json({ message: 'Invalid booking ID' });
    }
    try {
        const [rows] = await pool.query(
            `SELECT proof_id AS documentId
             FROM customer_id_proofs
             WHERE booking_id = ? AND proof_type = 'customer_document'
             ORDER BY proof_id`,
            [bookingId]
        );
        return res.status(200).json({ documents: rows });
    } catch (error) {
        console.error('Customer documents lookup failed', { bookingId, code: error.code });
        return res.status(500).json({ message: 'Unable to look up customer documents' });
    }
};

const getCustomerDocument = async (req, res) => {
    const bookingId = Number(req.params.bookingId);
    const documentId = Number(req.params.documentId);
    if (!Number.isSafeInteger(bookingId) || bookingId <= 0 || !Number.isSafeInteger(documentId) || documentId <= 0) {
        return res.status(400).json({ message: 'Invalid booking or document ID' });
    }

    let rows;
    try {
        [rows] = await pool.query(
            `SELECT document_path, cloudinary_public_id, cloudinary_format
             FROM customer_id_proofs
             WHERE proof_id = ? AND booking_id = ? LIMIT 1`,
            [documentId, bookingId]
        );
    } catch (error) {
        console.error('Customer document database lookup failed', { bookingId, documentId, code: error.code });
        return res.status(500).json({ message: 'Unable to look up this customer document' });
    }
    if (!rows.length) return res.status(404).json({ message: 'No customer document is recorded for this booking' });

    if (rows[0].cloudinary_public_id) {
        try {
            const signedUrl = getPrivateDownloadUrl(
                rows[0].cloudinary_public_id,
                rows[0].cloudinary_format,
                Math.floor(Date.now() / 1000) + 60
            );
            const cloudinaryResponse = await fetch(signedUrl);
            const contentType = cloudinaryResponse.headers.get('content-type') || '';
            if (!cloudinaryResponse.ok || !cloudinaryResponse.body || !['image/jpeg', 'image/png'].includes(contentType.split(';')[0])) {
                return res.status(cloudinaryResponse.status === 404 ? 404 : 502)
                    .json({ message: 'Unable to retrieve this customer document right now.' });
            }
            res.set({
                'Content-Type': contentType,
                'X-Content-Type-Options': 'nosniff',
                'Cache-Control': 'private, no-store',
            });
            const imageStream = Readable.fromWeb(cloudinaryResponse.body);
            imageStream.on('error', (error) => {
                console.error('Cloudinary document stream failed', {
                    bookingId,
                    documentId,
                    code: error.code || 'CLOUDINARY_STREAM_FAILED',
                });
                if (res.headersSent) res.destroy(error);
                else res.status(502).end();
            });
            return imageStream.pipe(res);
        } catch (error) {
            console.error('Cloudinary customer document retrieval failed', {
                bookingId,
                documentId,
                code: error.code || 'CLOUDINARY_READ_FAILED',
            });
            return res.status(502).json({ message: 'Unable to retrieve this customer document right now.' });
        }
    }

    const storedPath = rows[0].document_path;
    if (typeof storedPath !== 'string' || !storedPath.startsWith('customer-documents/')) {
        console.error('Customer document path is invalid', { bookingId, documentId });
        return res.status(500).json({ message: 'The stored customer document path is invalid' });
    }
    const filename = path.basename(storedPath);
    if (!/^[a-f0-9-]+(?:\.upload)?\.(jpg|png)$/.test(filename)) {
        console.error('Customer document filename is invalid', { bookingId, documentId });
        return res.status(500).json({ message: 'The stored customer document filename is invalid' });
    }
    const filePath = path.resolve(customerDocumentDirectory, filename);
    if (path.dirname(filePath) !== customerDocumentDirectory) {
        console.error('Customer document path escaped its private directory', { bookingId, documentId });
        return res.status(500).json({ message: 'The stored customer document path is invalid' });
    }

    try {
        await fs.promises.access(filePath, fs.constants.R_OK);
    } catch (error) {
        if (error.code === 'ENOENT') {
            console.warn('Customer document file is missing', { bookingId, documentId });
            return res.status(404).json({ message: 'The document record exists, but its image file is missing from the server' });
        }
        console.error('Customer document file access failed', { bookingId, documentId, code: error.code });
        return res.status(500).json({ message: 'Unable to read the customer document file' });
    }

    const contentType = filename.endsWith('.png') ? 'image/png' : 'image/jpeg';
    res.set({ 'Content-Type': contentType, 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'private, no-store' });
    return res.sendFile(filePath, (error) => {
        if (!error) return;
        console.error('Customer document response failed', { bookingId, documentId, code: error.code });
        if (res.headersSent) return;
        if (error.code === 'ENOENT') {
            return res.status(404).json({ message: 'The document record exists, but its image file is missing from the server' });
        }
        return res.status(500).json({ message: 'Unable to send the customer document' });
    });
};

const cancelBooking = async (req, res) => {
    const bookingIdText = String(req.params.bookingId ?? '');
    const bookingId = Number(bookingIdText);

    if (!/^\d+$/.test(bookingIdText) || !Number.isSafeInteger(bookingId) || bookingId <= 0) {
        return res.status(400).json({ message: 'Invalid booking ID' });
    }

    let connection;
    try {
        connection = await pool.getConnection();
        await connection.beginTransaction();

        const [bookingRows] = await connection.query(
            `SELECT booking_id, booking_status
             FROM bookings
             WHERE booking_id = ?
             FOR UPDATE`,
            [bookingId]
        );

        if (bookingRows.length === 0) {
            await connection.rollback();
            return res.status(404).json({ message: 'Booking not found' });
        }

        const booking = bookingRows[0];
        if (booking.booking_status === 'cancelled') {
            await connection.rollback();
            return res.status(409).json({ message: 'This booking has already been cancelled' });
        }
        if (booking.booking_status === 'checked_out') {
            await connection.rollback();
            return res.status(409).json({ message: 'A checked-out booking cannot be cancelled' });
        }
        if (!['confirmed', 'checked_in'].includes(booking.booking_status)) {
            await connection.rollback();
            return res.status(409).json({ message: 'This booking cannot be cancelled' });
        }

        const [updateResult] = await connection.query(
            `UPDATE bookings
             SET booking_status = 'cancelled'
             WHERE booking_id = ?
               AND booking_status IN ('confirmed', 'checked_in')`,
            [bookingId]
        );

        if (updateResult.affectedRows !== 1) {
            await connection.rollback();
            return res.status(409).json({ message: 'This booking can no longer be cancelled' });
        }

        await connection.commit();
        return res.status(200).json({
            message: 'Booking cancelled successfully',
            bookingId,
            bookingStatus: 'cancelled',
        });
    } catch (error) {
        if (connection) await connection.rollback();
        console.error('Booking cancellation error:', error);
        return res.status(500).json({ message: 'Failed to cancel booking' });
    } finally {
        if (connection) connection.release();
    }
};

module.exports = { createBooking, cancelBooking, deleteBooking, getCustomerDocument, listCustomerDocuments, processDocumentCleanupQueue };

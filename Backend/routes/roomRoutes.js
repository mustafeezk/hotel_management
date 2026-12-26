const express = require('express');
const router = express.Router();
const { uploadCustomerDocument } = require('../middleware/customerDocumentUpload');

const {
    createBooking,
    cancelBooking,
    deleteBooking,
    getCustomerDocument,
    listCustomerDocuments,
} = require('../controller/bookingController');

router.post('/', uploadCustomerDocument, createBooking);
router.get('/:bookingId/documents', listCustomerDocuments);
router.get('/:bookingId/documents/:documentId', getCustomerDocument);
router.patch('/:bookingId/cancel', cancelBooking);
router.delete('/:bookingId', deleteBooking);

module.exports = router;

const multer = require('multer');

const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 8 * 1024 * 1024, files: 10 },
    fileFilter: (_req, file, callback) => {
        if (!['image/jpeg', 'image/png'].includes(file.mimetype)) {
            const error = new Error('Upload a JPG, JPEG, or PNG image.');
            error.code = 'UNSUPPORTED_IMAGE';
            return callback(error);
        }
        callback(null, true);
    },
}).array('customerDocuments', 10);

const uploadCustomerDocument = (req, res, next) => {
    upload(req, res, (error) => {
        if (error) {
            if (error.code === 'LIMIT_FILE_SIZE') {
                return res.status(413).json({ message: 'The compressed customer document must be 8 MB or smaller.' });
            }
            if (error.code === 'UNSUPPORTED_IMAGE') {
                return res.status(400).json({ message: error.message });
            }
            return res.status(400).json({ message: error.code === 'LIMIT_FILE_COUNT' ? 'A booking can have up to 10 documents.' : 'Unable to receive the customer documents.' });
        }

        if (!req.files?.length) return next();
        const validate = async () => {
            try {
                const { fileTypeFromBuffer } = await import('file-type');
                for (const file of req.files) {
                    const detected = await fileTypeFromBuffer(file.buffer);
                    if (!detected || !['image/jpeg', 'image/png'].includes(detected.mime) || detected.mime !== file.mimetype) {
                        return res.status(400).json({ message: 'One uploaded file is not a valid JPG or PNG image.' });
                    }
                    file.detectedMime = detected.mime;
                    file.detectedExtension = detected.ext;
                }
                return next();
            } catch {
                return res.status(400).json({ message: 'Unable to validate the uploaded image.' });
            }
        };
        void validate();
    });
};

module.exports = { uploadCustomerDocument };

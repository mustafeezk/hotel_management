const { randomUUID } = require('crypto');
const { getCloudinary } = require('../config/cloudinary');

const uploadCustomerDocument = (file) => new Promise((resolve, reject) => {
    let cloudinary;
    try {
        cloudinary = getCloudinary();
    } catch (error) {
        reject(error);
        return;
    }

    const publicId = randomUUID();
    const uploadStream = cloudinary.uploader.upload_stream({
        public_id: publicId,
        folder: 'hotel-management/customer-documents',
        overwrite: false,
        resource_type: 'image',
        type: 'authenticated',
        format: file.detectedExtension,
        context: { document_type: 'customer_identity' },
    }, (error, result) => {
        if (error) return reject(error);
        if (!result?.public_id || !result?.secure_url || !result?.format) {
            return reject(new Error('Cloudinary returned an incomplete upload result.'));
        }
        return resolve({
            publicId: result.public_id,
            secureUrl: result.secure_url,
            format: result.format,
            assetId: result.asset_id,
        });
    });

    uploadStream.on('error', reject);
    uploadStream.end(file.buffer);
});

const deleteCloudinaryDocument = async (publicId) => {
    const cloudinary = getCloudinary();
    const result = await cloudinary.uploader.destroy(publicId, {
        resource_type: 'image',
        type: 'authenticated',
        invalidate: true,
    });
    if (!['ok', 'not found'].includes(result?.result)) {
        throw new Error(`Cloudinary deletion was not confirmed (${result?.result || 'unknown result'}).`);
    }
    return result.result;
};

const getPrivateDownloadUrl = (publicId, format, expiresAt) => {
    const cloudinary = getCloudinary();
    return cloudinary.utils.private_download_url(publicId, format, {
        type: 'authenticated',
        resource_type: 'image',
        expires_at: expiresAt,
    });
};

module.exports = { uploadCustomerDocument, deleteCloudinaryDocument, getPrivateDownloadUrl };

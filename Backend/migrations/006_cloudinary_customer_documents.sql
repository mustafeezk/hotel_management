-- Apply manually after taking a database backup. Existing document_path values
-- remain intact and storage_provider defaults to local for legacy documents.
ALTER TABLE customer_id_proofs
    ADD COLUMN storage_provider ENUM('local', 'cloudinary') NOT NULL DEFAULT 'local',
    ADD COLUMN cloudinary_public_id VARCHAR(255) NULL,
    ADD COLUMN cloudinary_secure_url VARCHAR(2048) NULL,
    ADD COLUMN cloudinary_format VARCHAR(10) NULL,
    ADD INDEX idx_customer_id_proofs_cloudinary_public_id (cloudinary_public_id);

-- The existing cleanup queue also tracks Cloudinary deletion retries and
-- failed booking uploads that have no committed booking row.
ALTER TABLE booking_document_cleanup_queue
    MODIFY COLUMN booking_id INT NULL,
    MODIFY COLUMN document_path VARCHAR(255) NULL,
    ADD COLUMN cloudinary_public_id VARCHAR(255) NULL,
    ADD INDEX idx_booking_document_cleanup_cloudinary_id (cloudinary_public_id);

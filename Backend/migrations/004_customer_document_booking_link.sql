-- Links newly uploaded customer documents to both the existing customer and booking.
-- Existing customer_id_proofs rows remain valid with a NULL booking_id.
ALTER TABLE customer_id_proofs
    ADD COLUMN booking_id INT NULL AFTER customer_id,
    ADD COLUMN uploaded_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    ADD INDEX idx_customer_id_proofs_booking_id (booking_id),
    ADD CONSTRAINT customer_id_proofs_booking_fk
        FOREIGN KEY (booking_id) REFERENCES bookings (booking_id)
        ON DELETE CASCADE;

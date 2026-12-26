-- Durable retry queue for private document files whose booking has been deleted.
CREATE TABLE booking_document_cleanup_queue (
    cleanup_id BIGINT NOT NULL AUTO_INCREMENT,
    booking_id INT NOT NULL,
    document_path VARCHAR(255) NOT NULL,
    attempts INT NOT NULL DEFAULT 0,
    last_error VARCHAR(500) DEFAULT NULL,
    queued_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (cleanup_id),
    KEY idx_booking_document_cleanup_queued_at (queued_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

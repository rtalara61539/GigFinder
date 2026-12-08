-- GigFinder Research Objective 1 upgrade
-- Safe migration for XAMPP/MySQL. Run once after backing up the database.
USE `gigfinder`;

ALTER TABLE `bookings`
  ADD COLUMN IF NOT EXISTS `cancelled_reason` TEXT DEFAULT NULL AFTER `musician_response_at`,
  ADD COLUMN IF NOT EXISTS `cancelled_at` DATETIME DEFAULT NULL AFTER `cancelled_reason`,
  ADD COLUMN IF NOT EXISTS `cancelled_by` BIGINT(20) UNSIGNED DEFAULT NULL AFTER `cancelled_at`,
  ADD INDEX IF NOT EXISTS `idx_bookings_status_musician` (`musician_id`, `status`),
  ADD INDEX IF NOT EXISTS `idx_bookings_status_client` (`client_id`, `status`);

ALTER TABLE `events`
  ADD COLUMN IF NOT EXISTS `end_time` TIME DEFAULT NULL AFTER `start_time`,
  ADD INDEX IF NOT EXISTS `idx_events_musician_schedule` (`event_date`, `start_time`, `end_time`);

ALTER TABLE `payments`
  ADD COLUMN IF NOT EXISTS `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP AFTER `created_at`;

ALTER TABLE `notifications`
  MODIFY COLUMN `notification_type` ENUM(
    'booking_request','booking_accepted','booking_declined','booking_cancelled',
    'reschedule_requested','reschedule_accepted','reschedule_rejected',
    'schedule_update','message','system'
  ) NOT NULL;

CREATE TABLE IF NOT EXISTS `booking_reschedules` (
  `reschedule_id` BIGINT(20) UNSIGNED NOT NULL AUTO_INCREMENT,
  `booking_id` BIGINT(20) UNSIGNED NOT NULL,
  `requested_by` BIGINT(20) UNSIGNED NOT NULL,
  `original_date` DATE NOT NULL,
  `original_start_time` TIME NOT NULL,
  `original_end_time` TIME NOT NULL,
  `proposed_date` DATE NOT NULL,
  `proposed_start_time` TIME NOT NULL,
  `proposed_end_time` TIME NOT NULL,
  `reason` VARCHAR(1000) NOT NULL,
  `status` ENUM('pending','accepted','rejected') NOT NULL DEFAULT 'pending',
  `responded_by` BIGINT(20) UNSIGNED DEFAULT NULL,
  `responded_at` DATETIME DEFAULT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`reschedule_id`),
  KEY `idx_reschedule_booking` (`booking_id`, `status`),
  KEY `idx_reschedule_requested_by` (`requested_by`),
  CONSTRAINT `fk_reschedule_booking`
    FOREIGN KEY (`booking_id`) REFERENCES `bookings` (`booking_id`)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_reschedule_requester`
    FOREIGN KEY (`requested_by`) REFERENCES `users` (`user_id`)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_reschedule_responder`
    FOREIGN KEY (`responded_by`) REFERENCES `users` (`user_id`)
    ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

ALTER TABLE `booking_reschedules`
  ADD COLUMN IF NOT EXISTS `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP AFTER `responded_at`,
  ADD INDEX IF NOT EXISTS `idx_reschedule_status_date` (`status`, `created_at`);

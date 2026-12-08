-- Run once on an existing GigFinder database before starting the Node.js API.
USE `gigfinder`;

ALTER TABLE `users`
  ADD COLUMN `password_hash` VARCHAR(255) DEFAULT NULL AFTER `email`,
  ADD COLUMN `location` VARCHAR(255) DEFAULT NULL AFTER `phone`,
  ADD COLUMN `bio` TEXT DEFAULT NULL AFTER `location`,
  ADD COLUMN `genre` VARCHAR(100) DEFAULT NULL AFTER `bio`,
  ADD COLUMN `hourly_rate` DECIMAL(10,2) DEFAULT NULL AFTER `genre`;

CREATE TABLE IF NOT EXISTS `auth_sessions` (
  `token_hash` CHAR(64) PRIMARY KEY,
  `user_id` INT NOT NULL,
  `expires_at` DATETIME NOT NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX `idx_auth_sessions_expiry` (`expires_at`),
  CONSTRAINT `fk_auth_sessions_user` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `payments` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `booking_id` VARCHAR(36) NOT NULL,
  `method` VARCHAR(50) NOT NULL,
  `amount` DECIMAL(10,2) NOT NULL,
  `status` ENUM('pending','paid','failed') DEFAULT 'pending',
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT `fk_payments_booking` FOREIGN KEY (`booking_id`) REFERENCES `bookings`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `contracts` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `booking_id` VARCHAR(36) NOT NULL,
  `signed_by` VARCHAR(255) NOT NULL,
  `signed_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  `terms` TEXT,
  CONSTRAINT `fk_contracts_booking` FOREIGN KEY (`booking_id`) REFERENCES `bookings`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- GigFinder schema for XAMPP / phpMyAdmin
-- Creates database, users and bookings tables with sample data

CREATE DATABASE IF NOT EXISTS `gigfinder` DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE `gigfinder`;

-- Users (clients and musicians)
CREATE TABLE IF NOT EXISTS `users` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `name` VARCHAR(200) NOT NULL,
  `email` VARCHAR(255) NOT NULL UNIQUE,
  `password_hash` VARCHAR(255) DEFAULT NULL,
  `role` ENUM('client','musician','admin') NOT NULL DEFAULT 'client',
  `phone` VARCHAR(50) DEFAULT NULL,
  `location` VARCHAR(255) DEFAULT NULL,
  `bio` TEXT DEFAULT NULL,
  `genre` VARCHAR(100) DEFAULT NULL,
  `hourly_rate` DECIMAL(10,2) DEFAULT NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Login sessions store only a hash of the browser's random session token
CREATE TABLE IF NOT EXISTS `auth_sessions` (
  `token_hash` CHAR(64) PRIMARY KEY,
  `user_id` INT NOT NULL,
  `expires_at` DATETIME NOT NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX `idx_auth_sessions_expiry` (`expires_at`),
  CONSTRAINT `fk_auth_sessions_user` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Bookings
CREATE TABLE IF NOT EXISTS `bookings` (
  `id` VARCHAR(36) PRIMARY KEY,
  `title` VARCHAR(255) NOT NULL,
  `client_id` INT NOT NULL,
  `musician_id` INT DEFAULT NULL,
  `date` DATE NOT NULL,
  `time` TIME DEFAULT NULL,
  `location` VARCHAR(255) DEFAULT NULL,
  `amount` DECIMAL(10,2) DEFAULT NULL,
  `details` TEXT,
  `status` ENUM('pending','accepted','declined','completed') DEFAULT 'pending',
  `viewed` TINYINT(1) DEFAULT 0,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT `fk_bookings_client` FOREIGN KEY (`client_id`) REFERENCES `users`(`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_bookings_musician` FOREIGN KEY (`musician_id`) REFERENCES `users`(`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Contract signature and pending payment records created with each booking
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

-- Sample users
INSERT INTO `users` (`id`,`name`,`email`,`role`,`phone`) VALUES
(1,'Nova & The Echoes','nova@example.com','musician','+639171234567'),
(2,'Ava Chen','ava@example.com','client','+639181234567'),
(3,'Noah Rivera','noah@example.com','client','+639191234567')
ON DUPLICATE KEY UPDATE name=VALUES(name);

-- Sample bookings
INSERT INTO `bookings` (`id`,`title`,`client_id`,`musician_id`,`date`,`time`,`location`,`amount`,`details`,`status`,`viewed`) VALUES
('b1','Private rooftop set',2,1,'2026-07-24','18:30:00','Makati, Manila',4500,'2 x 45min sets, acoustic duo, provide PA','pending',0),
('b2','Wedding ceremony',3,1,'2026-07-30','16:00:00','Davao City',3800,'Solo acoustic during ceremony, 30 minutes','pending',0)
ON DUPLICATE KEY UPDATE title=VALUES(title);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_bookings_status ON `bookings` (`status`);
CREATE INDEX IF NOT EXISTS idx_bookings_date ON `bookings` (`date`);

-- Done
SELECT 'Schema created';

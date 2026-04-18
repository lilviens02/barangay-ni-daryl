-- Barangay E-Docs minimal patch for XAMPP / phpMyAdmin
-- Safe to run after the base schema you already have.

START TRANSACTION;

CREATE TABLE IF NOT EXISTS `resident_settings` (
  `SettingID` int(11) NOT NULL AUTO_INCREMENT,
  `ResidentID` int(11) NOT NULL,
  `EmailNotifications` tinyint(1) NOT NULL DEFAULT 1,
  `SmsAlerts` tinyint(1) NOT NULL DEFAULT 0,
  `DocumentReadyAlert` tinyint(1) NOT NULL DEFAULT 1,
  `PublicProfile` tinyint(1) NOT NULL DEFAULT 0,
  `CreatedAt` datetime NOT NULL DEFAULT current_timestamp(),
  `UpdatedAt` datetime DEFAULT NULL,
  PRIMARY KEY (`SettingID`),
  UNIQUE KEY `uq_resident_settings_resident` (`ResidentID`),
  CONSTRAINT `fk_resident_settings_resident`
    FOREIGN KEY (`ResidentID`) REFERENCES `residents` (`ResidentID`)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE IF NOT EXISTS `feedbacks` (
  `FeedbackID` int(11) NOT NULL AUTO_INCREMENT,
  `ResidentID` int(11) DEFAULT NULL,
  `Name` varchar(150) DEFAULT NULL,
  `Email` varchar(150) DEFAULT NULL,
  `Rating` tinyint(4) NOT NULL DEFAULT 5,
  `Comment` text DEFAULT NULL,
  `Anonymous` tinyint(1) NOT NULL DEFAULT 0,
  `CreatedAt` datetime NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`FeedbackID`),
  KEY `idx_feedback_resident` (`ResidentID`),
  CONSTRAINT `fk_feedbacks_resident`
    FOREIGN KEY (`ResidentID`) REFERENCES `residents` (`ResidentID`)
    ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE IF NOT EXISTS `announcements` (
  `AnnouncementID` int(11) NOT NULL AUTO_INCREMENT,
  `Title` varchar(255) NOT NULL,
  `Content` text NOT NULL,
  `CreatedBy` int(11) DEFAULT NULL,
  `IsActive` tinyint(1) NOT NULL DEFAULT 1,
  `CreatedAt` datetime NOT NULL DEFAULT current_timestamp(),
  `UpdatedAt` datetime DEFAULT NULL,
  PRIMARY KEY (`AnnouncementID`),
  KEY `idx_announcements_createdby` (`CreatedBy`),
  CONSTRAINT `fk_announcements_staff`
    FOREIGN KEY (`CreatedBy`) REFERENCES `barangay_staff` (`StaffID`)
    ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE IF NOT EXISTS `system_settings` (
  `SettingKey` varchar(100) NOT NULL,
  `SettingValue` text DEFAULT NULL,
  `UpdatedAt` datetime NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`SettingKey`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE IF NOT EXISTS `audit_logs` (
  `AuditID` int(11) NOT NULL AUTO_INCREMENT,
  `ActorID` int(11) DEFAULT NULL,
  `ActorRole` varchar(50) DEFAULT NULL,
  `ActionType` varchar(100) NOT NULL,
  `EntityType` varchar(100) DEFAULT NULL,
  `EntityID` varchar(100) DEFAULT NULL,
  `ReferenceNo` varchar(50) DEFAULT NULL,
  `Details` text DEFAULT NULL,
  `CreatedAt` datetime NOT NULL DEFAULT current_timestamp(),
  `IPAddress` varchar(45) DEFAULT NULL,
  `UserAgent` text DEFAULT NULL,
  PRIMARY KEY (`AuditID`),
  KEY `idx_audit_actor` (`ActorID`),
  KEY `idx_audit_created` (`CreatedAt`),
  KEY `idx_audit_reference` (`ReferenceNo`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

INSERT IGNORE INTO `system_settings` (`SettingKey`, `SettingValue`) VALUES
('barangayName', 'Barangay Portal'),
('cityMunicipality', 'Manila'),
('province', 'NCR'),
('captain', 'Barangay Captain'),
('secretary', 'Barangay Secretary'),
('officeAddress', ''),
('emailNotifications', '1'),
('smsNotifications', '0'),
('autoApproveSimpleRequests', '0');

COMMIT;

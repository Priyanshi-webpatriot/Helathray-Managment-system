ALTER TABLE `Appointment`
ADD COLUMN `bookingSource` VARCHAR(191) NOT NULL DEFAULT 'DIRECT';

CREATE INDEX `Appointment_patientId_date_bookingSource_idx`
ON `Appointment`(`patientId`, `date`, `bookingSource`);

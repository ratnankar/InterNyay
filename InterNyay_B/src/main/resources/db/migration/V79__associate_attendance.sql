CREATE TABLE associate_attendance (
  id              BIGINT       NOT NULL AUTO_INCREMENT,
  advocate_id     BIGINT       NOT NULL,
  associate_id    BIGINT       NOT NULL,
  attendance_date DATE         NOT NULL,
  status          VARCHAR(20)  NOT NULL,
  note            VARCHAR(255) NULL,
  marked_by_id    BIGINT       NULL,
  created_at      DATETIME(6)  NOT NULL,
  updated_at      DATETIME(6)  NULL,
  PRIMARY KEY (id),
  CONSTRAINT uk_attendance_associate_date UNIQUE (associate_id, attendance_date),
  KEY idx_attendance_advocate_date (advocate_id, attendance_date),
  CONSTRAINT fk_attendance_advocate  FOREIGN KEY (advocate_id)  REFERENCES users (id) ON DELETE CASCADE,
  CONSTRAINT fk_attendance_associate FOREIGN KEY (associate_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

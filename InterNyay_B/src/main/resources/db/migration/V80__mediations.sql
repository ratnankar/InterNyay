CREATE TABLE mediations (
  id               BIGINT       NOT NULL AUTO_INCREMENT,
  user_id          BIGINT       NOT NULL,
  case_id          BIGINT       NULL,
  title            VARCHAR(255) NOT NULL,
  hearing_date     DATE         NULL,
  hearing_time     TIME         NULL,
  status           VARCHAR(30)  NOT NULL DEFAULT 'Pending',
  disposal_outcome VARCHAR(20)  NULL,
  disposed_on      DATE         NULL,
  created_at       DATETIME(6),
  updated_at       DATETIME(6),
  PRIMARY KEY (id),
  KEY idx_mediations_user_status (user_id, status),
  KEY idx_mediations_case (case_id),
  KEY idx_mediations_hearing (hearing_date),
  CONSTRAINT fk_mediations_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_mediations_case FOREIGN KEY (case_id) REFERENCES cases (id) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE mediation_hearings (
  id             BIGINT        NOT NULL AUTO_INCREMENT,
  mediation_id   BIGINT        NOT NULL,
  hearing_date   DATE          NOT NULL,
  hearing_time   TIME          NULL,
  mediator_name  VARCHAR(255)  NULL,
  note           VARCHAR(2000) NULL,
  created_at     DATETIME(6),
  PRIMARY KEY (id),
  UNIQUE KEY uq_mediation_hearing_date (mediation_id, hearing_date),
  KEY idx_mediation_hearing_date (hearing_date),
  CONSTRAINT fk_mediation_hearing_mediation FOREIGN KEY (mediation_id) REFERENCES mediations (id) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

ALTER TABLE documents ADD COLUMN mediation_id BIGINT NULL;
ALTER TABLE documents ADD KEY idx_documents_mediation (mediation_id);
ALTER TABLE documents ADD CONSTRAINT fk_documents_mediation
  FOREIGN KEY (mediation_id) REFERENCES mediations (id) ON DELETE CASCADE ON UPDATE CASCADE;

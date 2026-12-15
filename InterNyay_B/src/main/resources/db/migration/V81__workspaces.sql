-- LiquidText style workspaces of the InterNyay Scan app: excerpts cut out of documents, notes, headings and the
-- links between them, laid out on a free canvas. Synced from the phone like the Calendar app notes: client ids,
-- epoch millisecond times set by the app (the newest edit wins) and deleted rows kept as deleted_at markers.
-- Each account (advocate or associate) has its own workspaces. doc_id and case_id are plain values on purpose:
-- deleting a document or a case must not delete the excerpts someone already collected from it.
CREATE TABLE workspaces (
  id         BIGINT        NOT NULL AUTO_INCREMENT,
  account_id BIGINT        NOT NULL,
  client_id  VARCHAR(64)   NOT NULL,
  name       VARCHAR(255)  NOT NULL DEFAULT '',
  case_id    BIGINT        NULL,
  case_title VARCHAR(500)  NULL,
  created_at BIGINT        NOT NULL,
  updated_at BIGINT        NOT NULL,
  deleted_at BIGINT        NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uk_workspaces_account_client (account_id, client_id),
  KEY idx_workspaces_account_updated (account_id, updated_at),
  CONSTRAINT fk_workspaces_account FOREIGN KEY (account_id) REFERENCES users (id) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- kind is excerpt, note, heading or link. A link joins two other entries (from_id, to_id are their client ids).
-- x, y, w, h place the card on the canvas; rx, ry, rw, rh are the cut-out rectangle on the source page (0..1).
-- image is a small JPEG of an image excerpt as a base64 text
CREATE TABLE workspace_entries (
  id           BIGINT        NOT NULL AUTO_INCREMENT,
  account_id   BIGINT        NOT NULL,
  workspace_id VARCHAR(64)   NOT NULL,
  client_id    VARCHAR(64)   NOT NULL,
  kind         VARCHAR(16)   NOT NULL,
  body         TEXT          NOT NULL,
  color        VARCHAR(16)   NULL,
  x            DOUBLE        NOT NULL DEFAULT 0,
  y            DOUBLE        NOT NULL DEFAULT 0,
  w            DOUBLE        NOT NULL DEFAULT 0,
  h            DOUBLE        NOT NULL DEFAULT 0,
  z            INT           NOT NULL DEFAULT 0,
  doc_id       VARCHAR(64)   NULL,
  doc_name     VARCHAR(500)  NULL,
  page         INT           NULL,
  rx           DOUBLE        NULL,
  ry           DOUBLE        NULL,
  rw           DOUBLE        NULL,
  rh           DOUBLE        NULL,
  image        LONGTEXT      NULL,
  from_id      VARCHAR(64)   NULL,
  to_id        VARCHAR(64)   NULL,
  created_at   BIGINT        NOT NULL,
  updated_at   BIGINT        NOT NULL,
  deleted_at   BIGINT        NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uk_workspace_entries_account_client (account_id, client_id),
  KEY idx_workspace_entries_account_updated (account_id, updated_at),
  KEY idx_workspace_entries_workspace (account_id, workspace_id),
  CONSTRAINT fk_workspace_entries_account FOREIGN KEY (account_id) REFERENCES users (id) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

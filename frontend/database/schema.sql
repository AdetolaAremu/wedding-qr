CREATE TABLE IF NOT EXISTS users (
  id BIGSERIAL PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  email VARCHAR(255) NOT NULL UNIQUE,
  password VARCHAR(255) NOT NULL,
  platform_role VARCHAR(64),
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS events (
  id BIGSERIAL PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  couple_names VARCHAR(255) NOT NULL,
  starts_at TIMESTAMPTZ NOT NULL,
  timezone VARCHAR(64) NOT NULL DEFAULT 'Africa/Lagos',
  venue VARCHAR(255) NOT NULL,
  status VARCHAR(16) NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','active','completed','cancelled')),
  capacity INTEGER CHECK (capacity IS NULL OR capacity >= 0),
  banner_path TEXT,
  created_by BIGINT NOT NULL REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS events_created_by_index ON events(created_by);

CREATE TABLE IF NOT EXISTS event_users (
  id BIGSERIAL PRIMARY KEY,
  event_id BIGINT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role VARCHAR(32) NOT NULL CHECK (role IN ('event_administrator','access_officer')),
  entrance VARCHAR(255),
  revoked_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (event_id, user_id)
);
CREATE INDEX IF NOT EXISTS event_users_user_index ON event_users(user_id);

CREATE TABLE IF NOT EXISTS invitees (
  id BIGSERIAL PRIMARY KEY,
  event_id BIGINT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  guest_number VARCHAR(64),
  full_name VARCHAR(255) NOT NULL,
  submitted_at TIMESTAMPTZ,
  email VARCHAR(255),
  phone VARCHAR(64),
  attending BOOLEAN,
  rsvp_status VARCHAR(64),
  additional_guests INTEGER NOT NULL DEFAULT 0 CHECK (additional_guests >= 0),
  comments TEXT,
  invited_by VARCHAR(255),
  whose_guest VARCHAR(255),
  category VARCHAR(255),
  table_number VARCHAR(64),
  table_name VARCHAR(255),
  status VARCHAR(16) NOT NULL DEFAULT 'active' CHECK (status IN ('active','cancelled')),
  cancelled_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS invitees_event_index ON invitees(event_id);
CREATE INDEX IF NOT EXISTS invitees_phone_index ON invitees(phone);

-- Upgrade databases created by earlier app versions.
ALTER TABLE invitees ADD COLUMN IF NOT EXISTS guest_number VARCHAR(64);
ALTER TABLE invitees ADD COLUMN IF NOT EXISTS rsvp_status VARCHAR(64);
ALTER TABLE invitees ADD COLUMN IF NOT EXISTS table_name VARCHAR(255);
CREATE UNIQUE INDEX IF NOT EXISTS invitees_event_guest_number_category_unique
  ON invitees(event_id, guest_number, category) WHERE guest_number IS NOT NULL;

CREATE TABLE IF NOT EXISTS invitations (
  id BIGSERIAL PRIMARY KEY,
  event_id BIGINT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  invitee_id BIGINT NOT NULL UNIQUE REFERENCES invitees(id) ON DELETE CASCADE,
  reference VARCHAR(64) NOT NULL UNIQUE,
  token VARCHAR(255) NOT NULL UNIQUE,
  status VARCHAR(16) NOT NULL DEFAULT 'active' CHECK (status IN ('active','cancelled')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS invitations_event_index ON invitations(event_id);

CREATE TABLE IF NOT EXISTS admissions (
  id BIGSERIAL PRIMARY KEY,
  event_id BIGINT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  invitation_id BIGINT NOT NULL UNIQUE REFERENCES invitations(id) ON DELETE CASCADE,
  officer_id BIGINT REFERENCES users(id),
  entrance VARCHAR(255),
  method VARCHAR(16) NOT NULL CHECK (method IN ('qr','manual')),
  party_size INTEGER NOT NULL DEFAULT 1 CHECK (party_size >= 1),
  presence_status VARCHAR(16) NOT NULL DEFAULT 'inside' CHECK (presence_status IN ('inside','outside')),
  admitted_at TIMESTAMPTZ NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS admissions_event_index ON admissions(event_id);

CREATE TABLE IF NOT EXISTS admission_attempts (
  id BIGSERIAL PRIMARY KEY,
  event_id BIGINT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  invitation_id BIGINT REFERENCES invitations(id) ON DELETE SET NULL,
  officer_id BIGINT REFERENCES users(id),
  entrance VARCHAR(255),
  method VARCHAR(16) NOT NULL CHECK (method IN ('qr','manual')),
  party_size INTEGER,
  presence_status VARCHAR(16) CHECK (presence_status IS NULL OR presence_status IN ('inside','outside')),
  outcome VARCHAR(24) NOT NULL CHECK (outcome IN ('admitted','rejected','stepped_out','stepped_in')),
  reason VARCHAR(255),
  idempotency_key VARCHAR(64) UNIQUE,
  attempted_at TIMESTAMPTZ NOT NULL
);
CREATE INDEX IF NOT EXISTS attempts_event_index ON admission_attempts(event_id);

CREATE TABLE IF NOT EXISTS import_jobs (
  id BIGSERIAL PRIMARY KEY,
  event_id BIGINT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  original_filename VARCHAR(255) NOT NULL,
  status VARCHAR(32) NOT NULL DEFAULT 'preview_ready',
  summary JSONB NOT NULL,
  rows_json JSONB NOT NULL,
  confirmed_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS card_templates (
  id BIGSERIAL PRIMARY KEY,
  event_id BIGINT NOT NULL UNIQUE REFERENCES events(id) ON DELETE CASCADE,
  background_path TEXT,
  background_mime VARCHAR(128),
  background_data BYTEA,
  settings JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS generation_jobs (
  id BIGSERIAL PRIMARY KEY,
  event_id BIGINT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  status VARCHAR(32) NOT NULL,
  total INTEGER NOT NULL DEFAULT 0,
  completed INTEGER NOT NULL DEFAULT 0,
  failed INTEGER NOT NULL DEFAULT 0,
  invitation_ids JSONB NOT NULL,
  failure_details JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS invitation_emails (
  id BIGSERIAL PRIMARY KEY,
  event_id BIGINT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  invitee_id BIGINT NOT NULL REFERENCES invitees(id) ON DELETE CASCADE,
  invitation_id BIGINT NOT NULL REFERENCES invitations(id) ON DELETE CASCADE,
  recipient VARCHAR(255) NOT NULL,
  provider_id VARCHAR(255),
  status VARCHAR(24) NOT NULL DEFAULT 'sent',
  error_message TEXT,
  sent_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS invitation_emails_event_index ON invitation_emails(event_id);
CREATE INDEX IF NOT EXISTS invitation_emails_invitee_index ON invitation_emails(invitee_id);

CREATE TABLE IF NOT EXISTS invitation_email_jobs (
  id BIGSERIAL PRIMARY KEY,
  event_id BIGINT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  created_by BIGINT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  subject VARCHAR(255),
  status VARCHAR(32) NOT NULL DEFAULT 'pending',
  total INTEGER NOT NULL DEFAULT 0,
  processed INTEGER NOT NULL DEFAULT 0,
  sent INTEGER NOT NULL DEFAULT 0,
  failed INTEGER NOT NULL DEFAULT 0,
  skipped INTEGER NOT NULL DEFAULT 0,
  batch_size INTEGER NOT NULL DEFAULT 10,
  batch_interval_minutes INTEGER NOT NULL DEFAULT 15,
  next_batch_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  last_error TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  started_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);
ALTER TABLE invitation_email_jobs ADD COLUMN IF NOT EXISTS batch_size INTEGER NOT NULL DEFAULT 10;
ALTER TABLE invitation_email_jobs ADD COLUMN IF NOT EXISTS batch_interval_minutes INTEGER NOT NULL DEFAULT 15;
ALTER TABLE invitation_email_jobs ADD COLUMN IF NOT EXISTS next_batch_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP;
CREATE INDEX IF NOT EXISTS invitation_email_jobs_event_index ON invitation_email_jobs(event_id, created_at DESC);

CREATE TABLE IF NOT EXISTS invitation_email_job_items (
  id BIGSERIAL PRIMARY KEY,
  job_id BIGINT NOT NULL REFERENCES invitation_email_jobs(id) ON DELETE CASCADE,
  invitee_id BIGINT NOT NULL REFERENCES invitees(id) ON DELETE CASCADE,
  status VARCHAR(24) NOT NULL DEFAULT 'pending',
  attempts INTEGER NOT NULL DEFAULT 0,
  error_message TEXT,
  sent_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(job_id, invitee_id)
);
CREATE INDEX IF NOT EXISTS invitation_email_job_items_pending_index ON invitation_email_job_items(job_id, status, id);
CREATE UNIQUE INDEX IF NOT EXISTS invitation_email_job_items_one_delivery_index
  ON invitation_email_job_items(invitee_id) WHERE status IN ('pending','processing','sent');

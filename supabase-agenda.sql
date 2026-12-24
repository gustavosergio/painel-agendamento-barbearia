ALTER TABLE tf_agenda.bookings ADD COLUMN IF NOT EXISTS id uuid DEFAULT gen_random_uuid();
ALTER TABLE tf_agenda.bookings ADD COLUMN IF NOT EXISTS status text;
ALTER TABLE tf_agenda.bookings ADD COLUMN IF NOT EXISTS created_at timestamptz NOT NULL DEFAULT now();
ALTER TABLE tf_agenda.bookings ADD COLUMN IF NOT EXISTS block_group uuid;
ALTER TABLE tf_agenda.bookings ADD COLUMN IF NOT EXISTS source text NOT NULL DEFAULT 'legacy';
ALTER TABLE tf_agenda.bookings ADD COLUMN IF NOT EXISTS price_cents integer;
ALTER TABLE tf_agenda.bookings ADD COLUMN IF NOT EXISTS received_cents integer;
ALTER TABLE tf_agenda.bookings ADD COLUMN IF NOT EXISTS eyebrow_price_cents integer;

CREATE TABLE IF NOT EXISTS tf_agenda.admin_profiles (
  user_id uuid PRIMARY KEY,
  avatar text NOT NULL
);

UPDATE tf_agenda.bookings
SET status = CASE WHEN (day || ' ' || time)::timestamp < now() AT TIME ZONE 'America/Recife'
                  THEN 'completed' ELSE 'confirmed' END,
    phone = CASE
      WHEN length(regexp_replace(phone, '[^0-9]', '', 'g')) IN (10, 11)
      THEN '55' || regexp_replace(phone, '[^0-9]', '', 'g')
      ELSE regexp_replace(phone, '[^0-9]', '', 'g') END
WHERE status IS NULL;

ALTER TABLE tf_agenda.bookings ALTER COLUMN status SET NOT NULL;
ALTER TABLE tf_agenda.bookings ALTER COLUMN id SET NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS tf_booking_id ON tf_agenda.bookings(id);
CREATE UNIQUE INDEX IF NOT EXISTS tf_active_slot ON tf_agenda.bookings(day,time)
WHERE status <> 'cancelled';
CREATE UNIQUE INDEX IF NOT EXISTS tf_active_contact_phone ON tf_agenda.bookings(phone)
WHERE phone <> '' AND status IN ('pending','confirmed');
DROP INDEX IF EXISTS tf_agenda.tf_active_phone;
ALTER TABLE tf_agenda.bookings DROP CONSTRAINT IF EXISTS bookings_pkey;

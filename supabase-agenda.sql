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

ALTER TABLE tf_agenda.bookings ADD COLUMN IF NOT EXISTS booking_number bigint;
CREATE UNIQUE INDEX IF NOT EXISTS tf_booking_number ON tf_agenda.bookings(booking_number);

WITH numbered AS (
  SELECT id, row_number() OVER (ORDER BY created_at, day, time, id) +
    (SELECT coalesce(max(booking_number), 0) FROM tf_agenda.bookings) AS number
  FROM tf_agenda.bookings
  WHERE booking_number IS NULL AND block_group IS NULL AND status <> 'blocked'
)
UPDATE tf_agenda.bookings AS booking SET booking_number = numbered.number
FROM numbered WHERE booking.id = numbered.id;

CREATE TABLE IF NOT EXISTS tf_agenda.booking_counter (
  singleton boolean PRIMARY KEY CHECK (singleton),
  last_number bigint NOT NULL
);
INSERT INTO tf_agenda.booking_counter (singleton, last_number)
SELECT true, coalesce(max(booking_number), 0) FROM tf_agenda.bookings
ON CONFLICT (singleton) DO NOTHING;

CREATE OR REPLACE FUNCTION tf_agenda.assign_booking_number() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog AS $booking_number$
BEGIN
  IF NEW.block_group IS NULL AND NEW.status <> 'blocked' THEN
    UPDATE tf_agenda.booking_counter SET last_number = last_number + 1 WHERE singleton
    RETURNING last_number INTO NEW.booking_number;
  END IF;
  RETURN NEW;
END;
$booking_number$;

CREATE OR REPLACE TRIGGER tf_assign_booking_number
BEFORE INSERT ON tf_agenda.bookings
FOR EACH ROW EXECUTE FUNCTION tf_agenda.assign_booking_number();

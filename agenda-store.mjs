import { readFileSync } from 'node:fs';
import postgres from 'postgres';
import { randomUUID } from 'node:crypto';

let database;
let schema;
const ca = readFileSync(new URL('./supabase-ca.crt', import.meta.url), 'utf8');
export async function connect() {
  const connection = process.env.DATABASE_URL || process.env.POSTGRES_URL;
  if (!connection) throw Object.assign(new Error('A agenda ainda está sendo configurada.'), { status: 503 });
  database ??= postgres(connection, {
    prepare: false, max: 2, max_pipeline: 1, ssl: { ca, rejectUnauthorized: true },
    connect_timeout: 5, idle_timeout: 20
  });
  schema ??= database.begin(async sql => {
    await sql`SELECT pg_advisory_xact_lock(7312046)`;
    await sql`CREATE SCHEMA IF NOT EXISTS tf_agenda`;
    await sql`CREATE TABLE IF NOT EXISTS tf_agenda.bookings (
      day text NOT NULL, time text NOT NULL, name text NOT NULL,
      phone text NOT NULL, service text NOT NULL, PRIMARY KEY (day, time)
    )`;
    await sql.unsafe(readFileSync(new URL('./supabase-agenda.sql', import.meta.url), 'utf8')).simple();
  }).catch(error => {
    schema = undefined;
    throw error;
  });
  await schema;
  return database;
}

export const store = {
  async occupied(day) {
    const sql = await connect();
    return (await sql`SELECT time FROM tf_agenda.bookings WHERE day = ${day}
      AND status <> 'cancelled'`).map(row => row.time);
  },
  async reserve({ day, time, name, phone, service, price, eyebrowPrice }, status = 'pending') {
    const sql = await connect();
    const id = randomUUID();
    const total = Math.round((price + (eyebrowPrice ?? 0)) * 100);
    const eyebrowCents = eyebrowPrice == null ? null : Math.round(eyebrowPrice * 100);
    const rows = await sql`INSERT INTO tf_agenda.bookings (id, day, time, name, phone, service, status, source, price_cents, eyebrow_price_cents)
      VALUES (${id}, ${day}, ${time}, ${name}, ${phone}, ${service}, ${status}, ${status === 'pending' ? 'site' : 'admin'}, ${total}, ${eyebrowCents})
      ON CONFLICT DO NOTHING RETURNING id`;
    if (rows.length) return id;
    if (!phone) return null;
    const [duplicate] = await sql`SELECT 1 FROM tf_agenda.bookings WHERE phone = ${phone} AND status IN ('pending','confirmed')`;
    if (duplicate) throw Object.assign(new Error('Já existe um agendamento ativo para este telefone.'), {status:409});
    return null;
  }
};

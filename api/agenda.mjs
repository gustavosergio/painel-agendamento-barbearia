import { readFileSync } from 'node:fs';
import postgres from 'postgres';
import { agenda } from '../agenda.mjs';

let database;
let schema;
const ca = readFileSync(new URL('../supabase-ca.crt', import.meta.url), 'utf8');
async function connect() {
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
  }).catch(error => {
    schema = undefined;
    throw error;
  });
  await schema;
  return database;
}

const store = {
  async occupied(day) {
    const sql = await connect();
    const rows = await sql`SELECT time FROM tf_agenda.bookings WHERE day = ${day}`;
    return rows.map(row => row.time);
  },
  async reserve({ day, time, name, phone, service }) {
    const sql = await connect();
    const rows = await sql`INSERT INTO tf_agenda.bookings (day, time, name, phone, service)
      VALUES (${day}, ${time}, ${name}, ${phone}, ${service})
      ON CONFLICT (day, time) DO NOTHING RETURNING time`;
    return rows.length === 1;
  }
};

export default {
  fetch(request) {
    const url = new URL(request.url);
    const action = url.pathname === '/api/agenda'
      ? url.searchParams.get('action')
      : url.pathname.slice('/api/'.length);
    return agenda(request, action, store);
  }
};

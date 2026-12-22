import { PGlite } from '@electric-sql/pglite'
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm'
import { readFileSync, readdirSync } from 'node:fs'
const db = new PGlite({ extensions: { pg_trgm } })
try {
  await db.exec(`create role anon; create role authenticated; create role service_role bypassrls;
 create schema auth; create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz);
 create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
 grant usage on schema auth to anon,authenticated;
 create schema storage; create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
 `)
  for (const dir of ['supabase/migrations', 'supabase/tests'])
    for (const file of readdirSync(dir)
      .filter((f) => f.endsWith('.sql'))
      .sort()) {
      const sql = readFileSync(dir + '/' + file, 'utf8')
      try {
        await db.exec(sql)
        console.log('PASS', file)
      } catch (e) {
        console.error(
          e.message,
          e.where,
          e.detail,
          sql.slice(Math.max(0, e.position - 80), Number(e.position) + 100),
        )
        process.exitCode = 1
        throw new Error(file)
      }
    }
} finally {
  await db.close()
}

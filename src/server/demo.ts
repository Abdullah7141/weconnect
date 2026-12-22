import 'server-only'
import { PGlite } from '@electric-sql/pglite'
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm'
import { readFileSync, readdirSync } from 'node:fs'
import { samples, en } from '@/messages/en'
import { demo } from './config'
async function init() {
  if (!demo) throw Error('Demo disabled')
  const db = new PGlite({ extensions: { pg_trgm } })
  await db.exec(readFileSync('tests/local.sql', 'utf8'))
  for (const name of readdirSync('supabase/migrations')
    .filter((f) => f.endsWith('.sql'))
    .sort())
    await db.exec(readFileSync('supabase/migrations/' + name, 'utf8'))
  const owner = crypto.randomUUID()
  await db.query("insert into auth.users values($1,'maya@example.test',now())", [owner])
  await db.query(
    "update users set username='maya',display_name='Maya Rao',discoverable=true,headline='Community organizer',role_title='Product designer' where id=$1",
    [owner],
  )
  await db.query(
    "update accounts set verified_at=now(),verified_company='Studio North',verified_domain='example.test' where user_id=$1",
    [owner],
  )
  for (const [name, description, tags] of samples) {
    const h = crypto.randomUUID()
    await db.query(
      "insert into hubs(id,slug,name,description,tags,owner_id,type,rules,industry) values($1,$2,$3::text,$4,string_to_array($5,','),$6,'public',$7,$3::text)",
      [h, name.toLowerCase().replace(/[^a-z]+/g, '-'), name, description, tags, owner, en.guidance],
    )
    await db.query(
      "insert into events(hub_id,host_id,title,description,starts_at,ends_at,timezone,location_type,capacity) values($1,$2,$3,'Bring a project or question to this community roundtable.',now()+interval '4 days',now()+interval '4 days 1 hour','UTC','online',12)",
      [h, owner, name + ' roundtable'],
    )
    await db.query(
      "with t as (insert into posts(hub_id,author_id,title,body,type) values($1,$2,$3,'What would you like to discuss at our roundtable?','discussion') returning id) update events set thread_id=t.id from t where events.hub_id=$1",
      [h, owner, name + ' roundtable'],
    )
    await db.query(
      "insert into resources(hub_id,submitted_by,title,url,description,status) values($1,$2,'Open courses','https://ocw.mit.edu/','Browse free learning materials from MIT OpenCourseWare.','approved')",
      [h, owner],
    )
    await db.query(
      "insert into jobs(hub_id,posted_by,title,description,requirements,company_name,job_type,remote_policy,location,application_method,expires_at,status) values($1,$2,$3,'Help early-career members explore career paths. Sample listing.','Experience mentoring peers','Studio North','mentorship','remote','Worldwide','internal',now()+interval '30 days','active')",
      [h, owner, name + ' mentor'],
    )
    await db.query(
      "insert into posts(hub_id,author_id,title,body,type) values($1,$2,$3::text,$4,'question')",
      [
        h,
        owner,
        'What are you working on this week?',
        'Welcome to **' + name + '**! Share a project or ask for feedback from your peers.',
      ],
    )
  }
  return db
}
const local = globalThis as typeof globalThis & { wcDB?: Promise<PGlite> }
export function localDB() {
  return (local.wcDB ??= init())
}

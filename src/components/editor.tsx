import { redirect } from 'next/navigation'
import { transaction, member } from '@/server/db'
import { ProfileForm } from '@/components/forms'
export async function Editor({ onboard }: { onboard: boolean }) {
  if (!(await member())) redirect('/sign-in')
  const [p] = await transaction(
    (q) =>
      q<
        Record<string, string>[]
      >`select display_name as name,username,role_title as role,industry,headline,company,coalesce(years_experience,0)::text as years,bio,portfolio_links[1] portfolio,location,discoverable::text,open_to_work::text as work,visibility_settings->>'location' as "showLocation",visibility_settings->>'email' as email,(select string_agg(name,',' order by slot) from user_skills join skills on skills.id=skill_id where user_id=auth.uid()) skills from users join user_settings on users.id=user_id where users.id=auth.uid()`,
  )
  if (onboard) {
    p.name = ''
    p.username = ''
  }
  return (
    <section className="wrap max-w-xl py-12 stack">
      <h1 className="text-3xl">{onboard ? 'Set up your profile' : 'Edit profile'}</h1>
      <ProfileForm p={p} onboard={onboard} />
    </section>
  )
}
export default function Page() {
  return <Editor onboard={false} />
}

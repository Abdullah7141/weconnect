'use client'
import { useState, useRef } from 'react'
import { useFormStatus } from 'react-dom'
import { Button } from './ui/button'
import { Fields } from './action'
import { act } from '@/server/actions'
import { slug } from '@/lib/community'
import { Markdown } from './markdown'
function Upload({ label, multiple = false }: { label: string; multiple?: boolean }) {
  const [files, set] = useState<string[]>([])
  return (
    <div>
      <label>
        {label} · JPEG, PNG or WebP
        <input
          type="file"
          name="images"
          multiple={multiple}
          accept="image/jpeg,image/png,image/webp"
          onChange={(e) => {
            const files = Array.from(e.target.files || [])
            e.target.setCustomValidity(
              files.length > 5 ||
                files.some((f) => f.size > 5242880) ||
                files.reduce((n, f) => n + f.size, 0) > 9000000
                ? 'Choose up to five images under 5 MB each and 9 MB total.'
                : '',
            )
            set(files.map((f) => f.name))
          }}
        />
      </label>
      {files.map((v, i) => (
        <label key={i}>
          Describe {v}
          <input name={'alt' + i} maxLength={240} required />
        </label>
      ))}
    </div>
  )
}
export function Submit({ children }: { children: React.ReactNode }) {
  const { pending } = useFormStatus()
  return <Button disabled={pending}>{pending ? 'Saving…' : children}</Button>
}
export type Values = Record<string, string>
function input(p: Values, k: string, label: string, required = false, max = 100) {
  return (
    <label>
      {label}
      <input
        name={k}
        defaultValue={p[k]}
        required={required}
        maxLength={max}
        pattern={k === 'username' ? '[a-z0-9_]{3,30}' : undefined}
      />
    </label>
  )
}
function Tags({ value }: { value: string }) {
  const [tags, set] = useState(value ? value.split(',') : [])
  const [draft, write] = useState('')
  function add(v: string) {
    const all = Array.from(
      new Set([
        ...tags,
        ...v
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
      ]),
    )
    if (all.length <= 15) {
      set(all)
      write('')
    }
  }
  return (
    <div>
      <label>
        Skills · up to 15
        <input
          value={draft}
          maxLength={60}
          disabled={tags.length >= 15}
          placeholder="Press Enter to add a skill"
          onBlur={() => add(draft)}
          onChange={(e) => write(e.target.value)}
          onKeyDown={(e) => {
            if (['Enter', ','].includes(e.key)) {
              e.preventDefault()
              add(draft)
            }
          }}
        />
      </label>
      <input type="hidden" name="skills" value={tags.join(',')} />
      <div className="flex flex-wrap gap-2 mt-3">
        {tags.map((v) => (
          <button
            type="button"
            className="chip"
            key={v}
            onClick={() => set(tags.filter((x) => x !== v))}
          >
            {v} ×
          </button>
        ))}
      </div>
    </div>
  )
}
export function ProfileForm({ p, onboard }: { p: Values; onboard: boolean }) {
  const [step, set] = useState(0)
  const steps = [
    'What do you do?',
    'Which industry are you in?',
    'What are your skills?',
    'Where are you based?',
  ]
  const advance = () => set((s) => s + 1)
  return (
    <form
      className="panel stack"
      action={act}
      onSubmit={(e) => {
        if (onboard && step < 3) {
          e.preventDefault()
          advance()
        }
      }}
    >
      <Fields op="profile" back={onboard ? '/onboarding' : '/profile'} />
      {onboard && (
        <>
          <p>Step {step + 1} of 4</p>
          <progress value={step + 1} max={4} />
          <h2>{steps[step]}</h2>
        </>
      )}
      <div hidden={onboard && step !== 0}>
        {input(p, 'name', 'Display name', true, 80)}
        {input(p, 'username', 'Username · lowercase letters, numbers or underscores', true, 30)}
        {input(p, 'role', 'Role or title', true)}
      </div>
      <div hidden={onboard && step !== 1}>
        {input(p, 'industry', 'Industry', !onboard || step >= 1)}
      </div>
      <div hidden={onboard && step !== 2}>
        <Tags value={p.skills} />
      </div>
      <div hidden={onboard && step !== 3}>
        {input(p, 'location', 'Location (optional)', false, 120)}
      </div>
      <div hidden={onboard}>
        {!onboard && <Upload label="Avatar" />}
        {input(p, 'headline', 'Headline', false, 120)}
        {input(p, 'company', 'Company', false, 120)}
        <label>
          Years of experience
          <input name="years" type="number" min="0" max="100" defaultValue={p.years} />
        </label>
        <label>
          Bio
          <textarea name="bio" defaultValue={p.bio} maxLength={800} />
        </label>
        <label>
          Portfolio · HTTPS
          <input type="url" name="portfolio" pattern="https://.*" defaultValue={p.portfolio} />
        </label>
      </div>
      <div hidden={onboard && step !== 3}>
        {[
          ['discoverable', 'Make my profile public'],
          ['work', 'Open to work · visible to verified recruiters'],
          ['showLocation', 'Show location'],
          ['email', 'Show email to members'],
        ].map(([k, label]) => (
          <label key={k}>
            <input type="checkbox" name={k} defaultChecked={p[k] === 'true'} />
            {label}
          </label>
        ))}
      </div>
      <div className="flex gap-3">
        {onboard && step > 0 && (
          <Button type="button" variant="outline" onClick={() => set(step - 1)}>
            Back
          </Button>
        )}
        {onboard && step === 2 && (
          <Button variant="ghost" type="button" onClick={advance}>
            Skip
          </Button>
        )}
        <Submit>{!onboard ? 'Save profile' : step === 3 ? 'Finish setup' : 'Continue'}</Submit>
      </div>
    </form>
  )
}
export function HubForm({ p, parent }: { p: Values; parent?: string }) {
  const [url, set] = useState(p.slug || '')
  const [edited, edit] = useState(!!p.id)
  return (
    <form className="panel stack" action={act}>
      <Fields
        op={p.id ? 'settings' : 'create'}
        id={p.id}
        back={p.id ? '/hubs/' + p.slug + '/settings' : '/hubs/new'}
      />
      <input type="hidden" name="parent" value={parent || ''} />
      <Upload label="Cover image" />
      <label>
        Hub name
        <input
          required
          name="name"
          maxLength={100}
          defaultValue={p.name}
          onChange={(e) => {
            if (!edited) set(slug(e.target.value))
          }}
        />
      </label>
      <label>
        URL slug
        <input
          name="slug"
          value={url}
          pattern="[a-z0-9]+(-[a-z0-9]+)*"
          required
          onChange={(e) => {
            edit(true)
            set(e.target.value)
          }}
        />
      </label>
      {['description', 'rules'].map((k) => (
        <label key={k} className="capitalize">
          {k}
          <textarea name={k} required defaultValue={p[k]} maxLength={k === 'rules' ? 3000 : 2000} />
        </label>
      ))}
      <label>
        Access
        <select name="type" defaultValue={p.type}>
          <option value="public">Public</option>
          <option value="request">Request to join</option>
          <option value="invite">Invite only</option>
        </select>
      </label>
      {input(p, 'industry', 'Industry', true)}
      {input(p, 'location', 'City or region', false, 120)}
      {input(p, 'tags', 'Tags, separated by commas', false, 800)}
      <Submit>{p.id ? 'Save changes' : 'Create hub'}</Submit>
    </form>
  )
}
export function Composer({ id, back, p = {} }: { id: string; back: string; p?: Values }) {
  const [kind, set] = useState(p.type || 'discussion')
  const [body, write] = useState(p.body || '')
  const [preview, toggle] = useState(false)
  const [end, time] = useState('')
  const ref = useRef<HTMLTextAreaElement>(null)
  function wrap(start: string, finish: string) {
    const el = ref.current!
    const a = el.selectionStart,
      b = el.selectionEnd
    write(body.slice(0, a) + start + body.slice(a, b) + finish + body.slice(b))
    el.focus()
    requestAnimationFrame(() => el.setSelectionRange(a + start.length, b + start.length))
  }
  return (
    <form className="stack panel" action={act}>
      <Fields op={p.id ? 'edit' : 'post'} id={id} back={back} />
      {p.id ? (
        <input name="type" type="hidden" value={kind} />
      ) : (
        <label>
          Post type
          <select name="type" value={kind} onChange={(e) => set(e.target.value)}>
            {['discussion', 'question', 'share', 'poll', 'achievement'].map((k) => (
              <option key={k} value={k}>
                {k}
              </option>
            ))}
          </select>
        </label>
      )}
      {input(p, 'title', 'Title', true, 220)}
      <label>
        Link
        <input
          name="link"
          type="url"
          pattern="https://.*"
          placeholder="https://"
          required={kind === 'share'}
          defaultValue={p.link}
        />
      </label>
      <div className="flex gap-2 flex-wrap">
        {[
          ['Bold', '**', '**'],
          ['Italic', '_', '_'],
          ['List', '\n- ', ''],
          ['Code', '\n```js\n', '\n```'],
          ['Link', '[', '](https://)'],
        ].map(([label, a, b]) => (
          <button
            type="button"
            className="chip"
            key={label}
            disabled={preview}
            onClick={() => wrap(a, b)}
          >
            {label}
          </button>
        ))}
        <button type="button" className="link" onClick={() => toggle(!preview)}>
          {preview ? 'Edit' : 'Preview'}
        </button>
      </div>
      <label hidden={preview}>
        Message
        <textarea
          ref={ref}
          rows={7}
          required
          name="body"
          value={body}
          onChange={(e) => write(e.target.value)}
          maxLength={30000}
        />
      </label>
      {preview && <Markdown body={body} />}
      {!p.id && <Upload label="Attach up to five images" multiple />}
      {input(p, 'tags', 'Tags · up to five separated by commas', false, 304)}
      {kind === 'poll' && !p.id ? (
        <>
          <label>
            Poll options · 2–6, one per line
            <textarea name="options" required />
          </label>
          <label>
            Deadline (local time)
            <input
              type="datetime-local"
              onChange={(e) => time(e.target.value ? new Date(e.target.value).toISOString() : '')}
            />
          </label>
        </>
      ) : (
        <input type="hidden" name="options" value="" />
      )}
      <input type="hidden" name="deadline" value={end} />
      <Submit>{p.id ? 'Save changes' : 'Publish post'}</Submit>
    </form>
  )
}

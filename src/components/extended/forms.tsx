import { Fields } from '../action'
import { Submit } from '../forms'
import { run } from '@/server/extended'
import { reasons, kinds } from '@/lib/extended'
import { TimeZone } from './local'
type Props = {
  op: string
  id?: string
  other?: string
  back: string
  children: React.ReactNode
  value?: string
}
export function Form({ children, value, ...props }: Props) {
  return (
    <form className="stack" action={run}>
      <Fields {...props} />
      {value && <input type="hidden" name="value" value={value} />}
      {children}
    </form>
  )
}
export function Do({ children, value, ...props }: Props) {
  return (
    <form action={run} className="inline-flex">
      <Fields {...props} />
      <button className="chip" name="value" value={value}>
        {children}
      </button>
    </form>
  )
}
export function Report({ id, kind, back }: { id: string; kind: string; back: string }) {
  return (
    <details className="text-sm text-muted">
      <summary>Report {kind}</summary>
      <Form op="report" id={id} back={back}>
        <input type="hidden" name="kind" value={kind} />
        <Select name="reason" label="Reason" values={reasons} />
        <label>
          Details
          <textarea name="details" maxLength={2000} />
        </label>
        <Submit>Send report</Submit>
      </Form>
    </details>
  )
}
export function Select({
  name,
  label,
  values,
  current,
}: {
  name: string
  label: string
  values: readonly string[]
  current?: string
}) {
  return (
    <label>
      {label}
      <select name={name} defaultValue={current}>
        {values.map((v) => (
          <option value={v} key={v}>
            {v}
          </option>
        ))}
      </select>
    </label>
  )
}
export function FileInput({ resume = false }: { resume?: boolean }) {
  return (
    <label>
      {resume ? 'Résumé · PDF up to 5 MB' : 'Optional PDF up to 10 MB'}
      <input name="file" type="file" accept="application/pdf" required={resume} />
    </label>
  )
}
export function CreateListing({ tab, id, back }: { tab: string; id: string; back: string }) {
  const event = tab === 'Events',
    job = tab === 'Jobs'
  const action = event ? 'Create event' : job ? 'Post a job' : 'Submit resource'
  return (
    <details className="panel">
      <summary className="link">{action}</summary>
      <Form op={event ? 'event' : job ? 'job' : 'resource'} id={id} back={back}>
        <label>
          Title
          <input name="title" required maxLength={180} />
        </label>
        <label>
          Description
          <textarea
            name="description"
            required
            rows={4}
            maxLength={job ? 7000 : event ? 5000 : 2000}
          />
        </label>
        {event ? (
          <>
            <label>
              Start date and time
              <input name="start" type="datetime-local" required />
            </label>
            <TimeZone />
            <label>
              Duration in minutes
              <input name="duration" type="number" required min={1} max={10080} defaultValue={60} />
            </label>
            <Select label="Format" name="location" values={['online', 'physical', 'hybrid']} />
            <label>
              Online meeting URL
              <input type="url" name="link" placeholder="https://" />
            </label>
            <label>
              Physical address
              <input name="address" />
            </label>
            <p>
              Enter the details for your chosen format. Only confirmed attendees and event staff can
              see them.
            </p>
            <label>
              Capacity · leave blank for unlimited
              <input name="capacity" type="number" min="1" />
            </label>
            <label>
              Registration closes (optional)
              <input type="datetime-local" name="deadline" />
            </label>
          </>
        ) : job ? (
          <>
            <label>
              Company · leave blank for Confidential
              <input name="company" />
            </label>
            <Select name="kind" label="Job type" values={kinds} />
            <label>
              Requirements
              <textarea name="requirements" required />
            </label>
            <label>
              Location
              <input name="city" required />
            </label>
            <Select
              name="policy"
              label="Work arrangement"
              values={['remote', 'hybrid', 'onsite']}
            />
            <div className="grid sm:grid-cols-3 gap-3">
              <label>
                Minimum pay
                <input type="number" name="minimum" min="0" step="0.01" />
              </label>
              <label>
                Maximum pay
                <input type="number" name="maximum" min="0" step="0.01" />
              </label>
              <Select
                name="currency"
                label="Currency"
                values={['USD', 'INR', 'GBP', 'EUR', 'AED', 'CAD', 'AUD']}
              />
            </div>
            <label>
              External application URL · leave blank to accept résumés here
              <input type="url" name="external" />
            </label>
            <label>
              Expires at end of day UTC
              <input name="expiry" type="date" required />
            </label>
          </>
        ) : (
          <>
            <label>
              Link or upload a PDF
              <input type="url" name="link" placeholder="https://" />
            </label>
            <FileInput />
          </>
        )}
        <Submit>{action}</Submit>
      </Form>
    </details>
  )
}

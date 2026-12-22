import { act } from '@/server/actions'
import { Button } from './ui/button'
export function Fields({
  op,
  id,
  back,
  other,
}: {
  op: string
  id?: string
  back: string
  other?: string
}) {
  return (
    <>
      {Object.entries({ op, id, back, other }).map(
        ([key, v]) => v && <input key={key} type="hidden" name={key} value={v} />,
      )}
    </>
  )
}
export function Action({
  children,
  value,
  primary = false,
  ...fields
}: React.ComponentProps<typeof Fields> & {
  children: React.ReactNode
  value?: string
  primary?: boolean
}) {
  return (
    <form action={act} className="inline-flex">
      <Fields {...fields} />
      <Button
        name="value"
        value={value}
        variant={primary ? 'default' : 'outline'}
        className="h-auto min-h-9 py-2 px-3"
      >
        {children}
      </Button>
    </form>
  )
}

import { listing, type Detail } from '@/server/listings'
import { calendarTime, escapeCalendar } from '@/lib/extended'
import { site } from '@/server/config'
export async function GET(_: Request, { params }: Detail) {
  const { id } = await params,
    e = await listing(id, 'event')
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//weconnect//Events//EN',
    'BEGIN:VEVENT',
    'UID:' + id + '@' + site.hostname,
    'DTSTAMP:' + calendarTime(new Date()),
    'DTSTART:' + calendarTime(e.starts_at),
    'DTEND:' + calendarTime(e.ends_at),
    'SUMMARY:' + escapeCalendar(e.title),
    'DESCRIPTION:' + escapeCalendar(e.description),
    'URL:' + site.origin + '/events/' + id,
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ]
  return new Response(
    lines
      .map((line) => {
        let n = 0,
          out = ''
        for (const char of line) {
          const len = Buffer.byteLength(char)
          if (n + len > 75) {
            out += '\r\n '
            n = 1
          }
          out += char
          n += len
        }
        return out
      })
      .join('\r\n'),
    {
      headers: {
        'Content-Type': 'text/calendar; charset=utf-8',
        'Content-Disposition': 'attachment; filename=weconnect.ics',
        'Cache-Control': 'private,no-store',
      },
    },
  )
}

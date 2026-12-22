import {
  CodeXml,
  PenTool,
  Layers,
  Megaphone,
  Rocket,
  Briefcase,
  ChartColumn,
  HeartPulse,
  Users,
  ArrowUpRight,
} from 'lucide-react'
import Link from 'next/link'
import type { Hub } from '@/server/hubs'
import { en as t } from '@/messages/en'
export function Cards({ items }: { items: Hub[] }) {
  if (!items.length) return <p>{t.empty}</p>
  return items.map((h, i) => {
    const Icon = [CodeXml, PenTool, Layers, Megaphone, Rocket, Briefcase, ChartColumn, HeartPulse][
      i % 8
    ]
    return (
      <Link
        key={h.slug}
        href={'/hubs/' + h.slug}
        className="panel group flex flex-col gap-3 hover:border-primary transition-colors"
      >
        <div className="flex justify-between items-center mb-2">
          <div
            className={
              'rounded-xl size-12 grid place-items-center ' +
              [
                'bg-violet-100 text-violet-700',
                'bg-rose-100 text-rose-700',
                'bg-amber-100 text-amber-800',
                'bg-teal-100 text-teal-700',
              ][i % 4]
            }
          >
            <Icon size={26} />
          </div>
          <ArrowUpRight size={19} className="text-muted group-hover:text-primary" />
        </div>
        <h3>{h.name}</h3>
        <p className="text-sm leading-relaxed line-clamp-3">{h.description}</p>
        <span className="mt-auto flex items-center gap-2 pt-2 text-muted text-sm">
          <Users size={16} />
          {h.member_count.toLocaleString('en-US')} {t.members}
        </span>
      </Link>
    )
  })
}

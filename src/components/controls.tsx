'use client'
import Link from 'next/link'
import * as Dialog from '@radix-ui/react-dialog'
import { Menu, Moon, Sun, X, ChevronLeft, ChevronRight } from 'lucide-react'
import { useRef, useState } from 'react'
import { Button } from './ui/button'
import { en as t } from '@/messages/en'
export function Theme() {
  return (
    <Button
      size="icon"
      variant="ghost"
      aria-label={t.theme}
      onClick={() => {
        const dark = document.documentElement.classList.toggle('dark')
        localStorage.setItem('theme', dark ? 'dark' : 'light')
      }}
    >
      <Moon size={19} className="dark:hidden" />
      <Sun size={19} className="hidden dark:block" />
    </Button>
  )
}
export function Mobile({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false)
  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger className="lg:hidden p-2" aria-label={t.open}>
        <Menu />
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 bg-black/40 z-20" />
        <Dialog.Content
          onClick={(e) => {
            if ((e.target as HTMLElement).closest('a')) setOpen(false)
          }}
          aria-describedby={undefined}
          className="fixed z-30 top-0 inset-x-0 bg-surface p-7 grid gap-6"
        >
          <Dialog.Title>{t.nav}</Dialog.Title>
          <Dialog.Close className="absolute top-7 end-7" aria-label={t.close}>
            <X />
          </Dialog.Close>
          {children}
          <Theme />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
export function Rail({ children }: { children: React.ReactNode }) {
  const rail = useRef<HTMLDivElement>(null)
  function move(dir: number) {
    const el = rail.current
    if (!el) return
    const max = el.scrollWidth - el.clientWidth
    const x = el.scrollLeft + dir * ((el.firstElementChild?.clientWidth || 0) + 22)
    el.scrollTo({
      left: x > max + 3 ? 0 : x < -3 ? max : x,
      behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'instant' : 'smooth',
    })
  }
  return (
    <>
      <div className="flex items-center justify-between mb-7 gap-2">
        <h2>{t.featured}</h2>
        <div className="flex items-center gap-2">
          <Link href="/hubs" className="link hidden sm:block me-4 text-sm">
            {t.all} →
          </Link>
          {[ChevronLeft, ChevronRight].map((Icon, i) => (
            <button
              className="size-10 grid place-items-center rounded-full border border-line hover:bg-[var(--soft)]"
              key={i}
              aria-label={i ? t.next : t.prev}
              onClick={() => move(i ? 1 : -1)}
            >
              <Icon size={19} />
            </button>
          ))}
        </div>
      </div>
      <div ref={rail} className="rail">
        {children}
      </div>
    </>
  )
}

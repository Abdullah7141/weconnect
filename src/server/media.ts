import 'server-only'
import sharp from 'sharp'
import { createClient } from '@supabase/supabase-js'
import { demo } from './config'
import { z } from 'zod'
const local = globalThis as typeof globalThis & { wcImages?: Map<string, Buffer> }
const images = (local.wcImages ??= new Map())
function storage() {
  return createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  }).storage.from('weconnect')
}
export async function upload(form: FormData, user: string, max: number) {
  const files = form.getAll('images').filter((v): v is File => v instanceof File && v.size > 0)
  if (files.length > max) throw Error('Limit')
  const result = []
  for (const [i, file] of files.entries()) {
    const alt = z
      .string()
      .trim()
      .min(1)
      .max(240)
      .parse(form.get('alt' + i))
    const image = sharp(Buffer.from(await file.arrayBuffer()), {
      limitInputPixels: 16000000,
      failOn: 'warning',
    })
    const meta = await image.metadata()
    if (!['png', 'jpeg', 'webp'].includes(meta.format) || file.size > 5242880)
      throw Error('Invalid image')
    const data = await image
      .rotate()
      .resize({ width: 1600, height: 1600, fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 82 })
      .toBuffer()
    const path = user + '/' + crypto.randomUUID() + '.webp'
    if (demo) images.set(path, data)
    else {
      const { error } = await storage().upload(path, data, { contentType: 'image/webp' })
      if (error) throw error
    }
    result.push({ alt, path, n: data.length })
  }
  return result
}
export async function imageResponse(path: string) {
  const headers = { 'Cache-Control': 'private, no-store', 'Content-Type': 'image/webp' }
  if (demo) {
    const data = images.get(path)
    return data
      ? new Response(new Uint8Array(data), { headers })
      : new Response(null, { status: 404 })
  }
  const { data } = await storage().createSignedUrl(path, 60)
  return data
    ? new Response(null, {
        status: 302,
        headers: { Location: data.signedUrl, 'Cache-Control': 'no-store' },
      })
    : new Response(null, { status: 404 })
}

export async function documentUpload(file: File, purpose: string, user: string) {
  if (!file.size || file.size > (purpose === 'resume' ? 5242880 : 10485760)) throw Error('Size')
  const bytes = Buffer.from(await file.arrayBuffer())
  if (bytes.subarray(0, 5).toString() !== '%PDF-' || !bytes.subarray(-1024).includes('%%EOF'))
    throw Error('PDF required')
  const { PDFDocument } = await import('pdf-lib')
  const pdf = await PDFDocument.load(bytes, { throwOnInvalidObject: true })
  if (!pdf.getPageCount() || pdf.getPageCount() > 300) throw Error('Page count')
  for (const [, obj] of pdf.context.enumerateIndirectObjects()) {
    if (
      /\/(JavaScript|JS|Launch|EmbeddedFiles?|OpenAction|RichMedia|XFA|AA)\b/.test(obj.toString())
    )
      throw Error('Active document')
  }
  const path = user + '/' + crypto.randomUUID() + '.pdf'
  if (demo) images.set(path, bytes)
  else if ((await storage().upload(path, bytes, { contentType: 'application/pdf' })).error)
    throw Error('Upload failed')
  return path
}
export async function download(path: string) {
  const headers = {
    'Cache-Control': 'private, no-store',
    'Content-Type': 'application/pdf',
    'Content-Disposition': 'attachment; filename="document.pdf"',
    'Content-Security-Policy': "sandbox; default-src 'none'",
  }
  if (demo) {
    const bytes = images.get(path)
    return bytes
      ? new Response(new Uint8Array(bytes), { headers })
      : new Response(null, { status: 404 })
  }
  const { data } = await storage().createSignedUrl(path, 60, { download: 'document.pdf' })
  return data
    ? new Response(null, {
        status: 302,
        headers: { Location: data.signedUrl, 'Cache-Control': 'private, no-store' },
      })
    : new Response(null, { status: 404 })
}

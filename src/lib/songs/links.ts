/** Link helpers for YouTube videos and plain links. */

const YOUTUBE_RE =
  /(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/)|youtu\.be\/|music\.youtube\.com\/watch\?(?:.*&)?v=)([\w-]{11})/

/** Video id when the whole text is one YouTube link, else null. Text with spaces is a name search. */
export function youTubeId(text: string): string | null {
  const t = text.trim()
  if (/\s/.test(t)) return null
  return YOUTUBE_RE.exec(t)?.[1] ?? null
}

/** True when the text is one web link ("https://..." or "site.com/path"). Text with spaces is a name search. */
export function isLink(text: string): boolean {
  const t = text.trim()
  if (t === '' || /\s/.test(t)) return false
  return /^https?:\/\//i.test(t) || /^[\w-]+(?:\.[\w-]+)+(?:[/?#]|$)/.test(t)
}

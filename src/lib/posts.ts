import { getCollection, type CollectionEntry } from 'astro:content'

export type PostEntry = CollectionEntry<'posts'>

const twoDigits = (value: number) => String(value).padStart(2, '0')

const asDate = (value: Date | string) => {
  const date = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(date.getTime())) {
    throw new TypeError(`Invalid post date: ${String(value)}`)
  }
  return date
}

const stickyWeight = (post: PostEntry) => {
  const sticky = post.data.sticky
  if (typeof sticky === 'number') return sticky
  return sticky === true ? 1 : 0
}

export function comparePostsByPublishedDate(left: PostEntry, right: PostEntry): number {
  const dateDifference = right.data.date.getTime() - left.data.date.getTime()
  if (dateDifference !== 0) return dateDifference

  return right.id.localeCompare(left.id, 'zh-CN')
}

export function sortPostsByPublishedDate(posts: readonly PostEntry[]): PostEntry[] {
  return [...posts].sort(comparePostsByPublishedDate)
}

export async function getPublishedPosts(): Promise<PostEntry[]> {
  const posts = await getCollection('posts', ({ data }) => data.draft !== true)
  return sortPostsByPublishedDate(posts)
}

export function getPinnedPosts(posts: readonly PostEntry[]): PostEntry[] {
  return posts
    .filter((post) => stickyWeight(post) > 0)
    .sort((left, right) =>
      stickyWeight(right) - stickyWeight(left)
      || comparePostsByPublishedDate(left, right),
    )
}

export async function getPinnedPost(
  posts?: readonly PostEntry[],
): Promise<PostEntry | undefined> {
  const candidates = posts ?? await getPublishedPosts()
  return getPinnedPosts(candidates)[0]
}

export async function getFeaturedPost(
  posts?: readonly PostEntry[],
): Promise<PostEntry | undefined> {
  return getPinnedPost(posts)
}

export function getPostCalendarParts(dateValue: Date | string) {
  const date = asDate(dateValue)

  // js-yaml parses an unzoned value such as `2026-03-21 19:43:11` as UTC.
  // Treat those UTC fields as the author's Asia/Shanghai wall-clock fields so
  // the route remains identical to the old Hexo permalink.
  return {
    year: String(date.getUTCFullYear()),
    month: twoDigits(date.getUTCMonth() + 1),
    day: twoDigits(date.getUTCDate()),
    hour: twoDigits(date.getUTCHours()),
    minute: twoDigits(date.getUTCMinutes()),
    second: twoDigits(date.getUTCSeconds()),
  }
}

export function getPostSlug(post: PostEntry): string {
  return post.id.split('/').at(-1)?.replace(/\.md$/i, '') ?? post.id
}

export function getPostUrl(post: PostEntry): string {
  const { year, month, day } = getPostCalendarParts(post.data.date)
  return `/${year}/${month}/${day}/${encodeURIComponent(getPostSlug(post))}/`
}

export function getPostCategory(post: PostEntry): string | undefined {
  const categories = post.data.categories
  return Array.isArray(categories) ? categories[0] : categories
}

export function getPostTags(post: PostEntry): string[] {
  return (post.data.tags ?? []).filter(Boolean)
}

export function formatPostDate(dateValue: Date | string): string {
  const { year, month, day } = getPostCalendarParts(dateValue)
  return `${year}-${month}-${day}`
}

export function getPostDateTime(dateValue: Date | string): string {
  const { year, month, day, hour, minute, second } = getPostCalendarParts(dateValue)
  return `${year}-${month}-${day}T${hour}:${minute}:${second}+08:00`
}

export function getPostInstant(dateValue: Date | string): Date {
  const date = asDate(dateValue)
  return new Date(
    Date.UTC(
      date.getUTCFullYear(),
      date.getUTCMonth(),
      date.getUTCDate(),
      date.getUTCHours() - 8,
      date.getUTCMinutes(),
      date.getUTCSeconds(),
    ),
  )
}

export function getPostPlainText(post: PostEntry, limit?: number): string {
  const text = (post.body ?? '')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/^\s*(?:-{3,}|\*{3,}|_{3,})\s*$/gm, ' ')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/<[^>]+>/g, ' ')
    .replace(/^\s{0,3}(?:#{1,6}|>|[-+*]|\d+\.)\s+/gm, '')
    .replace(/[\*_~]/g, '')
    .replace(/\s+/g, ' ')
    .trim()

  if (limit === undefined || !Number.isFinite(limit)) return text
  return Array.from(text).slice(0, Math.max(0, Math.floor(limit))).join('')
}

export function getPostDescription(post: PostEntry, limit = 160): string {
  const description = (post.data.description?.trim() || getPostPlainText(post, limit + 1))
    .replace(/`([^`]+)`/g, '$1')
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/[\*_~]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
  const characters = Array.from(description)
  return characters.length > limit
    ? `${characters.slice(0, limit).join('').trimEnd()}…`
    : description
}

// Prefer the author's first paragraph to the metadata used for search and sharing.
export function getPostOpening(post: PostEntry, limit = 165): string {
  const body = (post.body ?? '').trim().replace(/^(?:#{1,6}[^\n]*\n\s*)+/, '')
  const opening = body.split(/\r?\n[ \t]*\r?\n|\n(?=#{1,6} )/, 1)[0]
  if (!opening || /^(?:```|~~~|!\[|<|\||[-*+] |\d+\. )/.test(opening)) return getPostDescription(post, limit)
  const text = getPostPlainText({ ...post, body: opening })
  if (!text) return getPostDescription(post, limit)
  const chars = Array.from(text)
  if (chars.length <= limit) return text
  const prefix = chars.slice(0, limit).join('')
  const end = prefix.match(/^.+[。！？][”」]?/u)?.[0]
  return end && end.length > limit / 2 ? end : prefix.trimEnd() + '…'
}

export function getPostReadingMinutes(post: PostEntry): number {
  const text = getPostPlainText(post)
  const cjkCharacters = text.match(/[\u3400-\u9fff\uf900-\ufaff]/g)?.length ?? 0
  const latinWords = text
    .replace(/[\u3400-\u9fff\uf900-\ufaff]/g, ' ')
    .match(/[A-Za-z0-9]+(?:['’\-][A-Za-z0-9]+)*/g)?.length ?? 0

  return Math.max(1, Math.ceil(cjkCharacters / 400 + latinWords / 200))
}

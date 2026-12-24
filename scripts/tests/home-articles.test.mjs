import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { selectHomeArticles } from '../../src/lib/home-articles.mjs'

const source = readFileSync(new URL('../../src/pages/index.astro', import.meta.url), 'utf8')

const posts = Array.from({ length: 7 }, (_, id) => ({ id: String(id) }))

test('the three most recent posts precede two older links in chronological order', () => {
  assert.deepEqual(selectHomeArticles(posts), {
    recent: posts.slice(0, 3),
    earlier: posts.slice(3, 5),
  })
})

test('a pin already present in either list is shown only once, even with a different object', () => {
  for (const post of posts.slice(0, 5)) {
    assert.deepEqual(selectHomeArticles(posts, { ...post }), selectHomeArticles(posts))
  }
})

test('an older pin remains accessible without displacing a new post', () => {
  const { recent, earlier } = selectHomeArticles(posts, posts[6])
  assert.deepEqual(recent, posts.slice(0, 3))
  assert.deepEqual(earlier, [posts[3], posts[4], posts[6]])
})

test('empty and short archives only show available entries', () => {
  for (const count of [0, 1, 2, 3]) {
    const available = posts.slice(0, count)
    assert.deepEqual(selectHomeArticles(available, available[0]), { recent: available, earlier: [] })
  }
})

test('built homepage has separate complete article entries, not a nested recommendation', () => {
  // Run the Astro build first so this checks actual output, not just source text.
  const html = readFileSync(new URL('../../dist/index.html', import.meta.url), 'utf8')
  const entriesSection = html.match(/<section\b[^>]*class="home-articles"[^>]*>([\s\S]*?)<\/section>/)?.[1]
  assert.ok(entriesSection, 'the articles share a section outside the personal introduction')
  assert.ok(!entriesSection.includes('<aside'))
  const articles = [...entriesSection.matchAll(/<article\b[^>]*class="([^"]*article-panel[^"]*)"[^>]*>([\s\S]*?)<\/article>/g)]
  assert.equal(articles.length, 3, 'the current archive has at least three standalone posts')
  const links = []
  for (const [, , content] of articles) {
    assert.ok(!content.includes('<article'), 'one article must not contain another')
    const title = content.match(/<h2\b[^>]*>\s*<a\b[^>]*\bhref="([^"]+)"[^>]*>([^<]+)<\/a>/)
    assert.ok(title, 'each card has a complete linked h2')
    assert.ok(content.includes('<time '), 'each card has its own publication date')
    assert.match(content, /<p\b[^>]*>[^<]+<\/p>/, 'each card has its own description')
    assert.match(content, /class="primary-link"/, 'each card has its own reading action')
    links.push(title[1])
  }
  const earlier = entriesSection.match(/<nav\b[^>]*class="earlier"[^>]*>([\s\S]*?)<\/nav>/)?.[1]
  assert.ok(earlier, 'previous posts still have a direct link')
  const olderLinks = [...earlier.matchAll(/<a\b[^>]*href="([^"]+)"/g)].map(match => match[1])
  assert.ok(olderLinks.length >= 2 && olderLinks.length <= 3)
  const all = [...links, ...olderLinks]
  assert.equal(new Set(all).size, all.length, 'a post never appears twice across lists')
})

test('the same uncropped title style is used for all homepage entries', () => {
  const rows = readFileSync(new URL('../../src/components/JournalEntry.astro', import.meta.url), 'utf8')
  const headingRule = rows.match(/\.post-title\s*\{([^}]+)\}/)?.[1]
  assert.ok(headingRule)
  assert.match(headingRule, /overflow-wrap:\s*anywhere/)
  assert.doesNotMatch(rows, /ellipsis|line-clamp|nowrap/)
  assert.doesNotMatch(rows, /\.article-panel--pinned\s+[^{}]*\.post-title/)
})

test('the homepage places a single record player in the sidebar after the projects', () => {
  const html = readFileSync(new URL('../../dist/index.html', import.meta.url), 'utf8')
  const list = html.indexOf('class="home-articles"')
  const sidebar = html.match(/<aside\b[^>]*aria-label="站点侧栏"[^>]*>([\s\S]*?)<\/aside>/)?.[1]
  assert.ok(sidebar && list > 0 && list < html.indexOf(sidebar))
  assert.equal(html.match(/<record-turntable\b/g)?.length, 1)
  assert.match(sidebar, /class="projects"[\s\S]*class="home-music"[\s\S]*<record-turntable\b[\s\S]*class="track-links"/)
  assert.match(source, /\.home-lead\s*\{[^}]*grid-template-columns:\s*minmax\([^)]+\) minmax\([^)]+\)/)
  assert.match(source, /@media \(max-width: 58rem\)\s*\{\s*\.home-lead\s*\{\s*grid-template-columns:\s*minmax\(0, 1fr\)/)
})

test('homepage and archive use the same cover for each illustrated article and link to its permalink', () => {
  const read = path => readFileSync(new URL('../../dist/' + path, import.meta.url), 'utf8')
  const home = read('index.html')
  const archive = read('articles/index.html')
  assert.match(archive, /<a class="post-cover"[^>]*>\s*<img src="[^"]+"/, 'archive includes the illustrated posts')
  for (const match of home.matchAll(/<article\b[^>]*class="[^"]*article-panel[^"]*"[^>]*>([\s\S]*?)<\/article>/g)) {
    const titleLink = match[1].match(/<h2[^>]*><a[^>]*href="([^"]+)"/)?.[1]
    const cover = match[1].match(/<a class="post-cover" href="([^"]+)"[^>]*>\s*<img src="([^"]+)"/)
    if (!cover) continue
    assert.equal(cover[1], titleLink)
    assert.ok(archive.includes('src="' + cover[2] + '"'))
    assert.ok(read(cover[1].slice(1) + 'index.html').includes('src="' + cover[2] + '"'))
  }
})

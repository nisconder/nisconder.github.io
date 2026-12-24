import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const read = path => readFileSync(new URL('../../' + path, import.meta.url), 'utf8').replaceAll('\r\n', '\n')
const html = read('dist/2026/12/24/2026-12-24-blog160431/index.html')

test('each Unicode example follows the paragraph introducing its own task', () => {
  let position = html.indexOf('data-reading-body')
  assert.ok(position > 0)
  for (const marker of ['<p>', '零宽', '<unicode-offsets ', '</unicode-offsets>', '<h2 ',
    'href="/unicode-offsets.py"', 'data-language="python"', '<unicode-inspector ',
    '</unicode-inspector>', '26 字节', '<filename-figure ', '</filename-figure>']) {
    const next = html.indexOf(marker, position + 1)
    assert.ok(next > position, marker)
    position = next
  }
  const introduction = html.slice(html.indexOf('data-reading-body'), html.indexOf('<unicode-offsets '))
  assert.match(introduction, /href="https:\/\/nisconder\.github\.io\/paste-xray\/"/)
  assert.match(introduction, /复制原文/)
  assert.doesNotMatch(html, /unicode-bytes\.c|试试零宽空格/)
})

test('Python download contains all worked examples in article order', () => {
  const md = read('source/_posts/2026-12-24-blog160431.md')
  const scripts = [...md.matchAll(/^```python\n([\s\S]*?)^```/gm)].map(m => m[1].trimEnd())
  assert.ok(scripts.length > 1)
  assert.doesNotMatch(md, /^```(?:js|c|cpp|javascript)\s*$/m)
  assert.equal(read('dist/unicode-offsets.py'), scripts.join('\n\n') + '\n')
  assert.ok(read('dist/rss.xml').includes('href="https://nisconder.pages.dev/unicode-offsets.py"'))
})

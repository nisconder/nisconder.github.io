import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const read = path => readFileSync(new URL('../../' + path, import.meta.url), 'utf8').replaceAll('\r\n', '\n')
const html = read('dist/2026/12/24/2026-12-24-blog160431/index.html')

test('each Unicode example follows the paragraph introducing its own task', () => {
  let position = html.indexOf('data-reading-body')
  assert.ok(position > 0)
  for (const marker of ['三个位置都从零开始', '<unicode-offsets ', '先让 Paste X-Ray 找两处不同的零宽字符',
    '原文件名从头到尾到底有多长', '<unicode-inspector ', '给文件名留 26 字节，能放下多少字',
    '同时保留扩展名', '<filename-figure ']) {
    const next = html.indexOf(marker, position + 1)
    assert.ok(next > position, marker)
    position = next
  }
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

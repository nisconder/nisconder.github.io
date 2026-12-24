import type { APIRoute, GetStaticPaths } from 'astro'
import { getPublishedPosts } from '../lib/posts'

// Assemble the worked example in reading order, without executing any code.
export const getStaticPaths = (async () => {
  const post = (await getPublishedPosts()).find(post => post.id === '2026-12-24-blog160431')
  if (!post) return []
  const snippets = [...(post.body ?? '').matchAll(/^```python\r?\n([\s\S]*?)^```\s*$/gm)]
  if (!snippets.length) throw new Error('Unicode article has no Python examples')
  const source = snippets.map(match => match[1].trimEnd()).join('\n\n') + '\n'
  return [{ params: { example: 'unicode-offsets' }, props: { source } }]
}) satisfies GetStaticPaths

export const GET: APIRoute = ({ props }) => new Response(props.source, {
  headers: {
    'Content-Type': 'text/plain; charset=utf-8',
    'Content-Disposition': 'attachment; filename="unicode-offsets.py"',
  },
})

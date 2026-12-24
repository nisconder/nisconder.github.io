import type { APIRoute, GetStaticPaths } from 'astro'
import { getPublishedPosts } from '../lib/posts'

// Ship the exact program readers see. Never compile article content during a build.
export const getStaticPaths = (async () => {
  const post = (await getPublishedPosts()).find(post => post.id === '2026-12-24-blog160600')
  if (!post) return []
  const blocks = [...(post.body ?? '').matchAll(/^```c\r?\n([\s\S]*?)^```\s*$/gm)]
  const programs = blocks.filter(([, code]) => code.includes('int main(void)'))
  if (programs.length !== 1) throw new Error('Expected one complete cache-tile.c example')
  return [{ params: { example: 'cache-tile' }, props: { source: programs[0][1] } }]
}) satisfies GetStaticPaths

export const GET: APIRoute = ({ props }) => new Response(props.source, {
  headers: {
    'Content-Type': 'text/plain; charset=utf-8',
    'Content-Disposition': 'attachment; filename="cache-tile.c"',
  },
})

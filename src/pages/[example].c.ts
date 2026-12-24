import type { APIRoute, GetStaticPaths } from 'astro'
import { getPublishedPosts } from '../lib/posts'

// Ship the exact program readers see. Never compile article content during a build.
export const getStaticPaths = (async () => {
  const examples = new Map([
    ['2026-12-24-blog160600', 'cache-tile'],
    ['2026-12-24-blog160431', 'unicode-bytes'],
  ])
  return (await getPublishedPosts()).flatMap(post => {
    const example = examples.get(post.id)
    if (!example) return []
    const blocks = [...(post.body ?? '').matchAll(/^```c\r?\n([\s\S]*?)^```\s*$/gm)]
    const programs = blocks.filter(([, code]) => code.includes('int main(void)'))
    if (programs.length !== 1) throw new Error('Expected one complete program in ' + post.id)
    return [{ params: { example }, props: { source: programs[0][1] } }]
  })
}) satisfies GetStaticPaths

export const GET: APIRoute = ({ props, params }) => new Response(props.source, {
  headers: {
    'Content-Type': 'text/plain; charset=utf-8',
    'Content-Disposition': `attachment; filename="${params.example}.c"`,
  },
})

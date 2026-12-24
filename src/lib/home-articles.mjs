/**
 * @template {{id: string}} Post
 * @param {readonly Post[]} posts Standalone posts in reverse chronological order.
 * @param {Post | undefined} pinned
 */
export function selectHomeArticles(posts, pinned) {
  const recent = posts.slice(0, 3)
  const earlier = posts.slice(3, 5)
  if (pinned && ![...recent, ...earlier].some(post => post.id === pinned.id)) {
    earlier.push(pinned)
  }
  return { recent, earlier }
}

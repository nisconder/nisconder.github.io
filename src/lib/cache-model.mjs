// A cold 32 KiB, 8-way cache. The matrix starts at a 4 KiB boundary.
// A column scan loads one element per row, a row scan loads 16 contiguous elements.
/**
 * @param {number} stride Distance in bytes between adjacent row starts.
 * @param {number} rows Number of rows in the tile.
 * @param {boolean} byColumn
 */
export function simulateTile(stride, rows, byColumn) {
  const sets = Array.from({ length: 64 }, () => /** @type {number[]} */ ([]))
  const misses = Array(byColumn ? 16 : rows).fill(0)
  for (let outer = 0; outer < misses.length; outer++) {
    for (let inner = 0; inner < (byColumn ? rows : 16); inner++) {
      const row = byColumn ? inner : outer
      const col = byColumn ? outer : inner
      const line = Math.floor((row * stride + col * 4) / 64)
      const set = sets[line % sets.length]
      const index = set.indexOf(line)
      if (index === -1) {
        misses[outer]++
        if (set.length === 8) set.shift()
      } else {
        set.splice(index, 1)
      }
      set.push(line) // most recently used
    }
  }
  return { misses, total: misses.reduce((sum, count) => sum + count, 0) }
}

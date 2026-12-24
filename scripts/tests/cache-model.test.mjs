import assert from 'node:assert/strict'
import test from 'node:test'
import { simulateTile } from '../../src/lib/cache-model.mjs'

test('a ninth competing row evicts the next line to be reused', () => {
  assert.deepEqual(simulateTile(4096, 8, true).misses, [8, ...Array(15).fill(0)])
  assert.deepEqual(simulateTile(4096, 9, true).misses, Array(16).fill(9))
  assert.deepEqual(simulateTile(4160, 16, true).misses, [16, ...Array(15).fill(0)])
})

test('one extra word splits the tile across two sets and 31 distinct lines', () => {
  assert.deepEqual(simulateTile(4100, 16, true).misses, [16, 16, 15, 14, 13, 12, 11, 10, 9, 9, 10, 11, 12, 13, 14, 15])
  assert.deepEqual(simulateTile(4100, 16, false).misses, [1, ...Array(15).fill(2)])
})

test('the graph reproduces the article totals, including shorter tiles', () => {
  for (const [rows, byColumn, expected] of [
    [8, true, [8, 15, 8]],
    [9, true, [144, 88, 9]],
    [16, true, [256, 200, 16]],
    [8, false, [8, 15, 8]],
    [9, false, [9, 17, 9]],
    [16, false, [16, 31, 16]],
  ]) {
    const samples = [4096, 4100, 4160].map(stride => simulateTile(stride, rows, byColumn))
    assert.deepEqual(samples.map(s => s.total), expected)
    for (const sample of samples) assert.equal(sample.misses.length, byColumn ? 16 : rows)
  }
})

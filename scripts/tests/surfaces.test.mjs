import assert from 'node:assert/strict'
import test from 'node:test'
import { forms, surfaceMesh } from '../../src/lib/surfaces.ts'

function samePoint(a, b) {
  assert.ok(Math.hypot(...a.map((n, i) => n - b[i])) < 1e-10)
}

test('each parametric grid has finite points and complete quads', () => {
  forms.forEach(({ columns, rows }, index) => {
    const { vertices, faces } = surfaceMesh(index)
    assert.equal(vertices.length, (columns + 1) * (rows + 1))
    assert.equal(faces.length, columns * rows)
    assert.ok(vertices.every(p => p.length === 3 && p.every(Number.isFinite)))
    for (const { a, b, c, d } of faces) {
      assert.ok(a >= 0 && c < vertices.length)
      assert.equal(b - a, rows + 1)
      assert.equal(d - a, 1)
      assert.equal(c - b, 1)
    }
  })
})

test('the trefoil tube closes around both axes', () => {
  const { vertices } = surfaceMesh(0)
  const { columns, rows } = forms[0]
  const stride = rows + 1
  for (let i = 0; i <= columns; i++) samePoint(vertices[i * stride], vertices[i * stride + rows])
  for (let j = 0; j <= rows; j++) samePoint(vertices[j], vertices[columns * stride + j])
})

test('the Möbius seam joins the far edge in reverse order', () => {
  const { vertices } = surfaceMesh(1)
  for (let j = 0; j <= forms[1].rows; j++) samePoint(vertices[j], vertices.at(-1 - j))
})

test('the radial wave uses the sinc limit at its center', () => {
  const { vertices } = surfaceMesh(2)
  samePoint(vertices[(vertices.length - 1) / 2], [0, 0, 1.75])
})

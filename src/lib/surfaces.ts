// Parametric surfaces, sampled once per selection. Keep the same geometry
// while rotating the view so pointer movement only needs a projection.
export const forms = [
  { name: '三叶结', label: 'Trefoil knot', columns: 128, rows: 24, tilt: -.54, turn: -.15, spin: -.32 },
  { name: '莫比乌斯带', label: 'Möbius strip', columns: 112, rows: 16, tilt: -.91, turn: .2, spin: -.32 },
  { name: '径向波', label: 'Sinc surface', columns: 50, rows: 50, tilt: .98, turn: 0, spin: .5 },
]
const tau = Math.PI * 2
const { sin, cos, hypot } = Math

function trefoil(t: number, angle: number) {
  // Sweep a circle normal to the knot's tangent. Its projection onto XY
  // never vanishes, so a horizontal frame is continuous at the seam.
  const dx = cos(t) + 4 * cos(2 * t)
  const dy = -sin(t) + 4 * sin(2 * t)
  const dz = -3 * cos(3 * t)
  const h = hypot(dx, dy)
  const s = hypot(h, dz)
  const r = .67
  const a = r * cos(angle)
  const b = r * sin(angle)
  return [
    sin(t) + 2 * sin(2 * t) + (dy * a + dx * dz * b / s) / h,
    cos(t) - 2 * cos(2 * t) + (-dx * a + dy * dz * b / s) / h,
    -sin(3 * t) - h * b / s,
  ]
}

function sample(form: number, u: number, v: number) {
  const t = tau * u
  if (form === 0) return trefoil(t, tau * v)
  if (form === 1) {
    const w = 2.6 * (v - .5)
    const r = 2.5 + w * cos(t / 2)
    return [r * cos(t), r * sin(t), w * sin(t / 2)]
  }
  const x = (u - .5) * 5
  const y = (v - .5) * 5
  const q = 3.7 * hypot(x, y)
  return [x, y, 2.4 * (q ? sin(q) / q : 1) - .65]
}

export function surfaceMesh(index: number) {
  const form = forms[index]
  const vertices = []
  const faces = []
  const stride = form.rows + 1
  for (let i = 0; i <= form.columns; i++) {
    for (let j = 0; j <= form.rows; j++) {
      const p = vertices.length
      vertices.push(sample(index, i / form.columns, j / form.rows))
      if (i && j) faces.push({ a: p - stride - 1, b: p - 1, c: p, d: p - stride, z: 0 })
    }
  }
  return { vertices, faces }
}

export function projector(index: number) {
  const { vertices, faces } = surfaceMesh(index)
  const x = new Float32Array(vertices.length)
  const y = new Float32Array(vertices.length)
  const z = new Float32Array(vertices.length)
  const spin = forms[index].spin
  // The edge tint and face tint are independent of the page's background.
  const palettes = [false, true].map(dark => Array.from({ length: 64 }, (_, n) => {
    const f = n / 63
    const base = dark ? [15, 24, 51] : [248, 251, 255]
    const end = dark ? [54, 100, 225] : [76, 111, 251]
    return 'rgb(' + base.map((v, i) => Math.round(v + (end[i] - v) * f)).join(',') + ')'
  }))

  return (ctx: CanvasRenderingContext2D, width: number, height: number, tilt: number, turn: number, dark: boolean, orbit = 0) => {
    const ca = cos(spin + orbit), sa = sin(spin + orbit)
    const cx = cos(tilt), sx = sin(tilt)
    const cy = cos(turn), sy = sin(turn)
    // Rotate around the surface normal, then apply the viewer's yaw and pitch.
    // The projected basis vectors also drive the small orientation indicator.
    const axisX = [1.18 * cy * ca, cx * sa + sx * sy * ca, sx * sa - cx * sy * ca]
    const axisY = [-1.18 * cy * sa, cx * ca - sx * sy * sa, sx * ca + cx * sy * sa]
    const axisZ = [1.18 * sy, -sx * cy, cx * cy]
    let left = Infinity, right = -Infinity, top = Infinity, bottom = -Infinity
    for (let i = 0; i < vertices.length; ++i) {
      const [vx, vy, vz] = vertices[i]
      x[i] = axisX[0] * vx + axisY[0] * vy + axisZ[0] * vz
      y[i] = axisX[1] * vx + axisY[1] * vy + axisZ[1] * vz
      z[i] = axisX[2] * vx + axisY[2] * vy + axisZ[2] * vz
      left = Math.min(left, x[i])
      right = Math.max(right, x[i])
      top = Math.min(top, y[i])
      bottom = Math.max(bottom, y[i])
    }
    for (const face of faces) face.z = (z[face.a] + z[face.b] + z[face.c] + z[face.d]) * .25
    faces.sort((a, b) => a.z - b.z)
    const scale = .96 * Math.min(width / (right - left), height / (bottom - top))
    const colors = palettes[Number(dark)]
    ctx.clearRect(0, 0, width, height)
    ctx.save()
    const radius = width > 360 ? 14 : 10
    ctx.save()
    ctx.translate(width - radius * 2.65, height - radius * 2.35)
    ctx.lineWidth = .9
    ctx.fillStyle = ctx.strokeStyle = dark ? '#8eacff' : '#254ee3'
    for (const [dx, dy, dz] of [axisX, axisY, axisZ]) {
      ctx.globalAlpha = .58 + dz * .27
      ctx.beginPath()
      ctx.moveTo(0, 0)
      ctx.lineTo(dx * radius, dy * radius)
      ctx.stroke()
      ctx.beginPath()
      ctx.arc(dx * radius, dy * radius, 1.25, 0, tau)
      ctx.fill()
    }
    ctx.restore()
    ctx.translate((width - (left + right) * scale) / 2, (height - (top + bottom) * scale) / 2)
    ctx.scale(scale, scale)
    ctx.lineJoin = 'round'
    ctx.lineWidth = (width > 360 ? .56 : .47) / scale
    ctx.strokeStyle = dark ? '#8eacff' : '#254ee3'
    for (const { a, b, c, d, z: depth } of faces) {
      const ux = x[b] - x[a], uy = y[b] - y[a], uz = z[b] - z[a]
      const vx = x[d] - x[a], vy = y[d] - y[a], vz = z[d] - z[a]
      const nx = uy * vz - uz * vy
      const ny = uz * vx - ux * vz
      const nz = ux * vy - uy * vx
      const normal = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1
      const light = (nz > 0 ? 1 : -1) * (-.43 * nx - .53 * ny + .73 * nz) / normal
      const shade = Math.max(0, Math.min(1, .63 - .57 * light - depth * .073))
      ctx.fillStyle = colors[Math.round(shade * 63)]
      ctx.beginPath()
      ctx.moveTo(x[a], y[a])
      ctx.lineTo(x[b], y[b])
      ctx.lineTo(x[c], y[c])
      ctx.lineTo(x[d], y[d])
      ctx.closePath()
      ctx.fill()
      ctx.stroke()
    }
    ctx.restore()
  }
}

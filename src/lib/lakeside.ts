// One illustration, five inks for each material. Interpolate in sRGB between
// keyframes, with the same colours on both sides of midnight.
const palette = {
  //            midnight   blue hour  low sun    morning    noon
  zenith:      ['08183a', '242555', '775786', '6ac5e8', '419edb'],
  air:         ['194975', '975381', 'ff9158', 'c6ebec', 'a8e7f3'],
  horizon:     ['477e96', 'ffc175', 'ffdf97', 'fff2ce', 'fff8dc'],
  mist:        ['102646', '2a284e', 'ffdfb4', 'fdf1d9', 'f0f8ed'],
  sun:         ['fff1bc', 'fff8cf', 'fff6b0', 'fff9d2', 'fffde9'],
  cloud:       ['28557b', 'b56b8e', 'ffcc94', 'fff9e9', 'fffefa'],
  'cloud-shadow': ['1a416c', '794e7e', 'f29069', 'f8e3c8', 'dceef0'],
  far:         ['306689', '815682', 'd48570', '9ecfd6', '96d0e0'],
  ridge:       ['214670', '594776', '986478', '6fb4c8', '6ab4c8'],
  slope:       ['1a385d', '413666', '735679', '448ca3', '38899d'],
  island:      ['13294b', '2b2a53', '403f64', '20607a', '196277'],
  pine:        ['0e1d36', '191b40', '29314b', '18455a', '183f51'],
  iron:        ['070e23', '100f2a', '201f36', '112d40', '103147'],
  foam:        ['b0e9ff', 'ffb78c', 'ffe598', 'fff9d9', 'f5fdda'],
  shallows:    ['34648e', 'aa6392', 'ff9f62', '71d1cf', '65d6cb'],
  water:       ['112950', '283361', '684767', '258caa', '1b789c'],
  sail:        ['ffe1a0', 'ffc78b', 'fff4cb', 'fffdf5', 'fffefa'],
  coach:       ['7588ac', 'a891a8', 'ffdab1', 'fff2cd', 'fff7e1'],
  trim:        ['374974', '584f74', 'a47e80', '8f9eaa', '87adbf'],
  glass:       ['ff9648', 'ff995b', '65405c', '173751', '123355'],
  'glass-light': ['ffe799', 'ffdf8b', 'f9b274', '6597b4', '59a2b1'],
  signal:      ['df4e30', 'ec5931', 'ea4627', 'f0532a', 'fc5027'],
  reeds:       ['173653', '40335b', '71404a', '17646b', '176854'],
  petals:      ['ffbf60', 'ffb85c', 'ffd261', 'ffb54b', 'ffb441'],
}

const stops = [
  [0, 0], [4, 0], [5.4, 1], [6.5, 2], [10, 3], [13, 4],
  [15, 3], [17.75, 2], [19, 1], [21, 0], [24, 0],
]
const swatches = Object.entries(palette).map(([name, colors]) => ({
  name, colors: colors.map(hex => [0, 2, 4].map(i => parseInt(hex.slice(i, i + 2), 16))),
}))

export const dayStart = 600
export const nightStart = 1260

export function clockLabel(minutes: number) {
  const two = (n: number) => String(n).padStart(2, '0')
  return two(Math.floor(minutes / 60)) + ':' + two(minutes % 60)
}

export function lakeLight(minutes: number) {
  const hour = (minutes % 1440) / 60
  const next = stops.findIndex(([h]) => h >= hour)
  const [start, a] = stops[Math.max(next - 1, 0)]
  const [end, b] = stops[next]
  const t = (hour - start) / (end - start || 1)
  const ink: Record<string, string> = {}
  const twilight = Math.min(a, b) === 1 && Math.max(a, b) === 2
  const glow = Math.sin(Math.PI * t)
  for (const { name, colors } of swatches) {
    const rgb = colors[a].map((c, i) => c + t * (colors[b][i] - c))
    // Keep the twilight fog rosy between the blue and amber stops.
    if (name === 'mist' && twilight) {
      rgb[0] += 42 * glow
      rgb[2] += 26 * glow
    }
    ink['--' + name] = '#' + rgb.map(c => Math.round(c).toString(16).padStart(2, '0')).join('')
  }

  // Keep type legible on the fog bank, including mid-transition colours.
  const [red, green, blue] = [1, 3, 5].map(i => {
    const c = parseInt(ink['--mist'].slice(i, i + 2), 16) / 255
    return c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4
  })
  const luminance = .2126 * red + .7152 * green + .0722 * blue
  ink['--shore-type'] = luminance > .36 ? '#102f46' : luminance > .179 ? '#000000' : '#ffffff'
  ink['--stamp'] = luminance > .36 ? '#1d4661' : '#fff1c6'
  const darkness = Math.max(0, Math.min(1, (Math.abs(hour - 12.25) - 5.75) / 2.25))
  ink['--stars'] = darkness.toFixed(2)
  ink['--daylight'] = (1 - darkness).toFixed(2)
  ink['--sail-x'] = (Math.sin((hour - 10) * Math.PI / 12) * 84).toFixed(2) + 'px'
  ink['--flight'] = (Math.sin((hour - 10) * Math.PI / 6) * 46).toFixed(2) + 'px'
  ink['--lamps'] = Math.min(1, darkness * 1.6).toFixed(2)

  // The sun and moon describe separate arcs. They pass behind the far ridge.
  const arc = (name: string, progress: number) => {
    const p = Math.max(0, Math.min(1, progress))
    const moon = name === 'moon'
    ink['--' + name + '-x'] = (moon ? 760 + p * 142 : 650 + p * 240).toFixed(2) + 'px'
    const altitude = Math.pow(Math.sin(Math.PI * p), moon ? .3 : .6)
    ink['--' + name + '-y'] = (228 - altitude * 162).toFixed(2) + 'px'
  }
  arc('sun', (hour - 5) / 14.5)
  arc('moon', ((hour < 12 ? hour + 24 : hour) - 18.75) / 11)
  return ink
}

export function lakeDefaults() {
  const css = (time: number) => Object.entries(lakeLight(time)).map(([k, v]) => k + ':' + v).join(';')
  return '.home-dashboard{' + css(dayStart) + '}[data-theme=dark] .home-dashboard{' + css(nightStart) + '}'
}

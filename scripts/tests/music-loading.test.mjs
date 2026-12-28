import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { setImmediate as nextTurn } from 'node:timers/promises'
import test from 'node:test'
import vm from 'node:vm'
import { bindRecordPreview } from '../../src/lib/record-preview.ts'
import { getRecordPrint } from '../../src/lib/record-prints.ts'
import prints from '../../src/data/record-prints.json' with { type: 'json' }

const source = readFileSync(new URL('../../src/pages/music/index.astro', import.meta.url), 'utf8')
const script = source.match(/<script is:inline data-astro-rerun>([\s\S]*?)<\/script>/)?.[1]
assert.ok(script, 'the regression executes the actual music page lifecycle')
const cssUrl = 'https://cdn.jsdelivr.net/npm/aplayer@1.10.1/dist/APlayer.min.css'
const jsUrl = 'https://cdn.jsdelivr.net/npm/aplayer@1.10.1/dist/APlayer.min.js'

class Element extends EventTarget {
  constructor(tagName = 'div') {
    super()
    this.tagName = tagName
    this.dataset = {}
    this.attributes = new Map()
    this.children = []
    this.isConnected = true
    this.textContent = ''
    this.classList = { toggle() {} }
  }

  setAttribute(key, value) { this.attributes.set(key, String(value)) }
  getAttribute(key) { return this.attributes.get(key) ?? null }
  hasAttribute(key) { return this.attributes.has(key) }
  removeAttribute(key) { this.attributes.delete(key) }
  toggleAttribute(key, value) {
    if (value) this.setAttribute(key, '')
    else this.attributes.delete(key)
  }
  append(child) { this.insertBefore(child, null) }
  insertBefore(child, before) {
    child.remove()
    const index = before ? this.children.indexOf(before) : this.children.length
    assert.notEqual(index, -1)
    this.children.splice(index, 0, child)
    child.parentElement = this
    child.isConnected = true
  }
  remove() {
    if (this.parentElement) {
      this.parentElement.children.splice(this.parentElement.children.indexOf(this), 1)
      this.parentElement = undefined
    }
    this.isConnected = false
  }
  replaceChildren() { [...this.children].forEach((child) => child.remove()) }
  querySelector(selector) {
    if (selector === 'style, link[rel="stylesheet"]') {
      return this.children.find((child) => child.tagName === 'style' || child.rel === 'stylesheet') ?? null
    }
    return null
  }
}

const setup = (search = '') => {
  const head = new Element('head')
  const siteStyle = new Element('link')
  siteStyle.href = '/_astro/music.css'
  siteStyle.rel = 'stylesheet'
  head.append(siteStyle)
  const walineStyle = new Element('link')
  walineStyle.href = 'https://cdn.jsdelivr.net/npm/@waline/client@3.7.1/dist/waline.css'
  walineStyle.rel = 'stylesheet'
  head.append(walineStyle)

  const document = new EventTarget()
  document.head = head
  document.createElement = (tag) => new Element(tag)
  let nodes
  const makePage = () => {
    nodes = new Map(['music-studio', 'aplayer-mount', 'player-shell', 'player-status', 'player-tracks']
      .map((name) => [`[data-${name}]`, new Element()]))
    nodes.get('[data-player-tracks]').textContent = JSON.stringify([
      { id: '11', name: 'Test track', artist: 'Test artist', url: 'https://example.test/audio.mp3' },
      { id: '22', name: 'Second track', artist: 'Second artist', url: 'https://example.test/second.mp3' },
    ])
  }
  makePage()
  document.querySelector = (selector) => {
    if (selector.startsWith('link[rel="stylesheet"][href=')) {
      return head.children.find((child) => child.href === cssUrl) ?? null
    }
    return nodes.get(selector) ?? null
  }
  document.querySelectorAll = () => []

  let timerId = 0
  const timers = new Map()
  const instances = []
  class Player {
    constructor(options) {
      this.options = options
      this.list = { index: 0, switch: index => { this.list.index = index } }
      this.audio = { paused: true, duration: Number.NaN, pause() { this.paused = true }, removeAttribute() {}, load() {} }
      this.destroyed = false
      instances.push(this)
      options.container.replaceChildren()
    }
    on() {}
    destroy() { this.destroyed = true }
  }
  const window = Object.assign(new EventTarget(), {
    location: { search },
    matchMedia: () => ({ matches: true }),
    setTimeout: (callback, delay) => {
      const id = ++timerId
      timers.set(id, { callback, delay })
      return id
    },
    clearTimeout: (id) => timers.delete(id),
  })
  const context = vm.createContext({
    window, document, HTMLElement: Element, AbortController, DOMException, URLSearchParams,
    requestAnimationFrame: () => 0,
    cancelAnimationFrame() {},
  })
  const run = () => vm.runInContext(script, context)
  const getCss = () => head.children.find((node) => node.href === cssUrl)
  const getJs = () => head.children.find((node) => node.src === jsUrl)
  const getMount = () => nodes.get('[data-aplayer-mount]')
  const getStatus = () => nodes.get('[data-player-status]')
  const finishCss = () => {
    const css = getCss()
    assert.ok(css)
    css.sheet = {}
    css.dispatchEvent(new Event('load'))
  }
  const finishJs = () => {
    const js = getJs()
    assert.ok(js)
    window.APlayer = Player
    js.dispatchEvent(new Event('load'))
  }
  const leave = () => {
    document.dispatchEvent(new Event('astro:before-swap'))
    nodes.forEach((node) => { node.isConnected = false })
    // Astro removes these dynamic head assets during its swap.
    getCss()?.remove()
    getJs()?.remove()
    document.dispatchEvent(new Event('astro:after-swap'))
  }
  const retry = () => {
    const button = getMount().children.find((node) => node.tagName === 'button')
    assert.ok(button, 'failure presents a retry control')
    button.dispatchEvent(new Event('click'))
  }
  return {
    run, getCss, getJs, getMount, getStatus, finishCss, finishJs, leave, retry, makePage,
    head, siteStyle, walineStyle, timers, instances,
    pageEvent(type, persisted) {
      const event = new Event(type)
      Object.defineProperty(event, 'persisted', { value: persisted })
      window.dispatchEvent(event)
    },
    fireTimeouts() { [...timers.values()].forEach(({ callback }) => callback()) },
  }
}

test('the destination HTML does not contain a render-blocking APlayer stylesheet', () => {
  const markup = source.slice(0, source.indexOf('<script is:inline data-astro-rerun>'))
  assert.ok(!markup.includes(cssUrl))
  assert.ok(source.includes(jsUrl), 'APlayer remains pinned to 1.10.1')
})

test('the home selection opens the same record on the music page', () => {
  const readBuiltPage = name => readFileSync(new URL('../../dist/' + name, import.meta.url), 'utf8')
  const home = readBuiltPage('index.html')
  const music = readBuiltPage('music/index.html')
  assert.match(music, /<record-turntable\b[^>]*\bdata-mode="player"/)
  const featured = home.match(/<record-turntable\b[^>]*\bdata-mode="preview"[^>]*>([\s\S]*?)<\/record-turntable>/)
  assert.ok(featured, 'featured song has a turntable')
  const id = featured[1].match(/href="\/music\/\?track=(\d+)"/)?.[1]
  const catalog = JSON.parse(music.match(/<script\b[^>]*\bdata-player-tracks[^>]*>([\s\S]*?)<\/script>/)[1])
  const selected = catalog.find(track => track.id === id)
  assert.ok(selected, 'featured song resolves to a playable entry')
  assert.ok(featured[0].includes('data-preview-src="' + selected.url + '"'))
  assert.match(featured[0], /<span\b[^>]*\bdata-record-label\b/)
  assert.doesNotMatch(featured[1], /<img\b/)
  assert.ok(catalog.every(track => !Object.hasOwn(track, 'cover') && !Object.hasOwn(track, 'labelPosition')))
  const homeAudio = featured[0].match(/<audio\b[^>]*>/)[0]
  assert.doesNotMatch(homeAudio, /\s(?:src|autoplay)[\s=>]/)
  const persist = homeAudio.match(/data-astro-transition-persist="[^"]+"/)[0]
  assert.ok(music.match(/<audio\b[^>]*>/)[0].includes(persist), 'the same audio can continue into the playlist')
})

test('the six original print sources remain available for the WebP packing script', () => {
  assert.deepEqual(prints, ['overprint', 'cutout', 'window', 'pixel', 'clay', 'riverbend'])
  for (const print of prints) {
    const artwork = readFileSync(new URL(`../../src/assets/record-prints/${print}.webp`, import.meta.url))
    assert.equal(artwork.toString('ascii', 8, 12), 'WEBP', print)
  }
})

test('the sleeve caption, number and vinyl crop identify the same scene', () => {
  const svg = readFileSync(new URL('../../src/assets/record-covers.svg', import.meta.url), 'utf8')
  const scenes = [...svg.matchAll(/<g id="([\w-]+)" transform="translate\(0 (\d+)\)" clip-path="url\(#frame\)"/g)]
  const titles = ['湖畔列车', '落日归帆', '暮色灯塔', '乘风远行', '山巅观星', '极光小屋']
  assert.deepEqual(scenes.map(match => match[1]), ['rail', 'sail', 'beacon', 'balloon', 'stargazer', 'aurora'])
  assert.deepEqual(scenes.map(match => Number(match[2])), [0, 240, 480, 720, 960, 1200])
  const draw = titles.map((_, i) => getRecordPrint('sleeve-' + i))
  assert.equal(new Set(draw.map(print => print.number)).size, titles.length)
  for (const print of draw) {
    const index = Number(print.number) - 1
    assert.equal(print.title, titles[index])
    assert.equal(print.position, index * 20 + '%')
  }
})

test('a session from before the riverbend artwork keeps its track assignments', async t => {
  const previousKey = 'nisconder-record-prints:overprint,cutout,window,pixel,clay,glass'
  const keysRead = []
  const originalStorage = Object.getOwnPropertyDescriptor(globalThis, 'sessionStorage')
  Object.defineProperty(globalThis, 'sessionStorage', {
    configurable: true,
    value: { getItem(key) {
      keysRead.push(key)
      return JSON.stringify([['portrait-track', 5], ['window-track', 2]])
    } },
  })
  t.after(() => {
    if (originalStorage) Object.defineProperty(globalThis, 'sessionStorage', originalStorage)
    else Reflect.deleteProperty(globalThis, 'sessionStorage')
  })
  const { getRecordPrint: print } = await import('../../src/lib/record-prints.ts?returning-session')
  assert.equal(print('portrait-track').position, '100%')
  assert.equal(print('window-track').position, '40%')
  assert.deepEqual(keysRead, [previousKey])
})

test('records share a shuffled pool and retain their first assigned print when revisited', () => {
  const tracks = Array.from({ length: prints.length * 3 }, (_, index) => 'test-' + index)
  const draws = tracks.map(id => getRecordPrint(id).position)
  for (let i = 0; i < draws.length; i += prints.length) {
    assert.equal(new Set(draws.slice(i, i + prints.length)).size, prints.length)
    if (i) assert.notEqual(draws[i], draws[i - 1], 'rounds start with a different print')
  }
  assert.equal(new Set(draws).size, prints.length)
  assert.deepEqual(tracks.toReversed().map(id => getRecordPrint(id).position), draws.toReversed())
})

test('the home record starts on actual playback and stops on buffering, pause and failure', () => {
  const deck = new Element()
  deck.dataset.previewSrc = '/example.mp3'
  deck.ownerDocument = new EventTarget()
  const narrow = Object.assign(new EventTarget(), { matches: false })
  deck.ownerDocument.defaultView = Object.assign(new EventTarget(), { matchMedia: () => narrow })
  const nodes = new Map(['preview-toggle', 'disc-surface', 'control-label', 'preview-status', 'disc-title']
    .map(key => ['[data-' + key + ']', new Element()]))
  nodes.get('[data-disc-title]').textContent = '测试曲目'
  deck.querySelector = selector => nodes.get(selector)
  const audio = new Element('audio')
  audio.paused = true
  audio.currentTime = 0
  audio.play = () => { audio.paused = false; return Promise.resolve() }
  audio.pause = () => { audio.paused = true; audio.dispatchEvent(new Event('pause')) }
  const controller = new AbortController()
  bindRecordPreview(deck, audio, controller.signal)
  const spinning = () => deck.hasAttribute('data-playing')
  const feedback = () => deck.hasAttribute('data-feedback')
  const status = () => nodes.get('[data-preview-status]').textContent
  const tap = selector => nodes.get(selector).dispatchEvent(new Event('click'))
  assert.equal(audio.src, undefined)
  assert.equal(spinning(), false)
  assert.equal(feedback(), false)
  tap('[data-disc-surface]')
  assert.equal(audio.src, deck.dataset.previewSrc)
  assert.equal(spinning(), false, 'a play request alone does not start the animation')
  assert.equal(feedback(), true)
  assert.equal(status(), '正在缓冲…')
  audio.dispatchEvent(new Event('playing'))
  assert.equal(spinning(), true)
  assert.equal(feedback(), false)
  audio.dispatchEvent(new Event('waiting'))
  assert.equal(spinning(), false)
  assert.equal(feedback(), true)
  audio.dispatchEvent(new Event('playing'))
  tap('[data-preview-toggle]')
  assert.equal(audio.paused, true)
  assert.equal(spinning(), false)
  assert.equal(feedback(), false)
  audio.dispatchEvent(new Event('error'))
  assert.equal(spinning(), false)
  assert.equal(feedback(), true)
  assert.equal(status(), '音频暂时无法播放')
  assert.equal(nodes.get('[data-control-label]').textContent, '重试')
  narrow.matches = true
  narrow.dispatchEvent(new Event('change'))
  assert.equal(status(), '播放失败')
  assert.equal(nodes.get('[data-preview-toggle]').getAttribute('aria-label'), '重试《测试曲目》')
  tap('[data-preview-toggle]')
  assert.equal(status(), '缓冲中')
  tap('[data-preview-toggle]')
  assert.equal(feedback(), false, 'cancel restores the artist row')
  audio.dispatchEvent(new Event('error'))
  controller.abort()
  narrow.matches = false
  narrow.dispatchEvent(new Event('change'))
  assert.equal(status(), '播放失败', 'a disconnected preview ignores later viewport changes')
})

test('deep links select the requested record without autoplay and tolerate stale song ids', async () => {
  for (const [search, expected] of [['?track=22', 1], ['?track=missing', 0]]) {
    const env = setup(search)
    env.run()
    env.finishJs()
    env.finishCss()
    await nextTurn()
    assert.equal(env.instances[0].list.index, expected)
    assert.equal(env.instances[0].audio.paused, true)
  }
})

test('JS alone does not mount the player; CSS stays before all site/Waline overrides', async () => {
  const env = setup()
  env.run()
  assert.equal(env.head.children[0], env.getCss())
  assert.ok(env.head.children.indexOf(env.siteStyle) < env.head.children.indexOf(env.walineStyle))
  env.finishJs()
  await nextTurn()
  assert.equal(env.instances.length, 0)
  env.finishCss()
  await nextTurn()
  assert.equal(env.instances.length, 1)
  assert.equal(env.instances[0].options.autoplay, false)
  assert.equal(env.instances[0].options.preload, 'metadata')
  assert.equal(env.timers.size, 0)
})

test('CSS alone does not mount the player; later JS completes the same attempt', async () => {
  const env = setup()
  env.run()
  env.finishCss()
  await nextTurn()
  assert.equal(env.instances.length, 0)
  env.finishJs()
  await nextTurn()
  assert.equal(env.instances.length, 1)
})

test('CSS failure can retry without reloading an already ready library', async () => {
  const env = setup()
  env.run()
  env.finishJs()
  env.getCss().dispatchEvent(new Event('error'))
  await nextTurn()
  assert.equal(env.instances.length, 0)
  assert.equal(env.getCss(), undefined)
  assert.equal(env.getStatus().dataset.state, 'error')
  const library = env.getJs()
  env.retry()
  assert.equal(env.getJs(), library)
  env.finishCss()
  await nextTurn()
  assert.equal(env.instances.length, 1)
})

test('a stalled CDN request times out, cleans both assets, and can retry', async () => {
  const env = setup()
  env.run()
  assert.deepEqual([...env.timers.values()].map(({ delay }) => delay), [15000, 15000])
  env.fireTimeouts()
  await nextTurn()
  assert.equal(env.getCss(), undefined)
  assert.equal(env.getJs(), undefined)
  assert.equal(env.getStatus().dataset.state, 'error')
  assert.equal(env.timers.size, 0)
  env.retry()
  env.finishCss()
  env.finishJs()
  await nextTurn()
  assert.equal(env.instances.length, 1)
})

test('leaving while assets load cancels both; reentry starts a fresh working attempt', async () => {
  const env = setup()
  env.run()
  const staleCss = env.getCss()
  const staleJs = env.getJs()
  env.leave()
  await nextTurn()
  assert.equal(env.timers.size, 0)
  assert.equal(env.instances.length, 0)
  env.makePage()
  env.run()
  assert.notEqual(env.getCss(), staleCss)
  assert.notEqual(env.getJs(), staleJs)
  staleCss.dispatchEvent(new Event('load'))
  staleJs.dispatchEvent(new Event('load'))
  await nextTurn()
  assert.equal(env.instances.length, 0)
  env.finishCss()
  env.finishJs()
  await nextTurn()
  assert.equal(env.instances.length, 1)
})

test('a mounted player is destroyed on leave; reentry reloads CSS but reuses JS', async () => {
  const env = setup()
  env.run()
  env.finishCss()
  env.finishJs()
  await nextTurn()
  env.leave()
  await nextTurn()
  assert.equal(env.instances[0].destroyed, true)
  env.makePage()
  env.run()
  assert.equal(env.getJs(), undefined)
  assert.ok(env.getCss())
  await nextTurn()
  assert.equal(env.instances.length, 1)
  env.finishCss()
  await nextTurn()
  assert.equal(env.instances.length, 2)
})

test('BFCache pauses playback and keeps the same working player on restoration', async () => {
  const env = setup()
  env.run()
  env.finishCss()
  env.finishJs()
  await nextTurn()
  const player = env.instances[0]
  player.audio.paused = false
  env.pageEvent('pagehide', true)
  assert.equal(player.audio.paused, true)
  assert.equal(player.destroyed, false)
  env.pageEvent('pageshow', true)
  assert.equal(env.instances.length, 1)
  assert.equal(player.destroyed, false)
  assert.equal(player.audio.paused, true, 'restoration never autoplays')
})

test('native navigation releases a player when the document is not retained', async () => {
  const env = setup()
  env.run()
  env.finishCss()
  env.finishJs()
  await nextTurn()
  env.pageEvent('pagehide', false)
  assert.equal(env.instances[0].destroyed, true)
  assert.equal(env.timers.size, 0)
})

// Run against a local production preview. See README for Playwright options.
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { parseArgs } from 'node:util'

const { values } = parseArgs({ options: {
  url: { type: 'string', default: 'http://127.0.0.1:4321/' },
  channel: { type: 'string', default: 'chrome' },
  modules: { type: 'string', default: 'node_modules' },
} })
const base = new URL(values.url)
assert.ok(['127.0.0.1', 'localhost'].includes(base.hostname))
const { chromium } = createRequire(resolve(values.modules, 'package.json'))('playwright')
const browser = await chromium.launch({ channel: values.channel, headless: true })
const errors = []

async function localPage(width, colorScheme) {
  const page = await browser.newPage({
    viewport: { width, height: 850 }, colorScheme, reducedMotion: 'reduce',
    hasTouch: width < 600, isMobile: width < 600, serviceWorkers: 'block',
  })
  page.setDefaultTimeout(7000)
  page.on('pageerror', error => errors.push(error.message))
  await page.route('**/*', route => {
    const url = new URL(route.request().url())
    return url.origin === base.origin && route.request().method() === 'GET'
      ? route.continue() : route.abort()
  })
  return page
}

async function visit(page, path) {
  const response = await page.goto(new URL(path, base).href)
  assert.equal(response?.status(), 200, path)
  await page.locator('h1').first().waitFor()
}

async function mastheadMotion(width) {
  const page = await localPage(width, 'light')
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await visit(page, '/')
  const scene = page.locator('.masthead svg')
  assert.ok(await scene.isVisible(), `Missing masthead at ${width}px`)
  for (const selector of ['.crossing', '.flock']) {
    const moving = await scene.locator(selector).evaluate(group => group.getAnimations().some(animation => {
      const transforms = animation.effect.getKeyframes().map(frame => frame.transform).filter(Boolean)
      return animation.playState === 'running' && animation.playbackRate !== 0 && new Set(transforms).size > 1
    }))
    assert.ok(moving, `Static ${selector} at ${width}px`)
  }
  const pause = page.getByRole('checkbox', { name: '暂停海景动画' })
  await pause.check()
  const states = () => scene.evaluate(svg => svg.getAnimations({ subtree: true }).map(animation => animation.playState))
  assert.ok((await states()).every(state => state === 'paused'), 'the coast can be paused')
  await pause.press('Space')
  assert.ok((await states()).includes('running'), 'the coast resumes by keyboard')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  assert.equal(await pause.count(), 0, 'no control for a static illustration')
  assert.ok(await scene.isVisible(), `Missing reduced-motion masthead at ${width}px`)
  const running = await scene.evaluate(svg => svg.getAnimations({ subtree: true })
    .filter(animation => animation.playState === 'running').map(animation => animation.animationName))
  assert.deepEqual(running, [], `Masthead still moving with reduced motion at ${width}px`)
  await page.close()
}

async function layouts(theme) {
  const page = await localPage(1440, theme)
  const widths = [320, 375, 430, 640, 704, 721, 768, 844, 929, 1025, 1200, 1440]
  const routes = ['/', '/articles/', '/series/', '/series/ics-8086/', '/software/', '/music/',
    '/about/', '/search/?q=npm', '/rss/', '/gkd/', '/subscribe/']
  await visit(page, '/')
  routes.push(await page.locator('.post-title a').first().getAttribute('href'))
  routes.push(await page.locator('chapter-folio ol a').first().getAttribute('href'))
  for (const path of routes) {
    await visit(page, path)
    await page.locator('.site-brand img').evaluate(img => img.decode())
    assert.equal(await page.locator('html').getAttribute('data-theme'), theme)
    for (const width of widths) {
      await page.setViewportSize({ width, height: width === 844 ? 390 : 860 })
      const issues = await page.evaluate(async () => {
        await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)))
        const problems = []
        const bounds = selector => document.querySelector(selector)?.getBoundingClientRect()
        const limit = document.documentElement.clientWidth
        for (const node of document.querySelectorAll('surface-viewer, .projects, .home-music, .track-links, .site-header__inner, .site-nav, .site-tools, .reading-frame, .post-title, .software-filter, .turntable__notes, .article-page__content, .section-masthead, .site-footer__inner')) {
          const rect = node.getBoundingClientRect()
          if (rect.width && (rect.right > limit + 1 || rect.left < -1 || node.scrollWidth > node.clientWidth + 2)) problems.push([node.className, limit, rect.left, rect.right, node.scrollWidth, node.clientWidth])
        }
        const portrait = document.querySelector('.site-brand img')
        const avatar = portrait?.getBoundingClientRect()
        if (!portrait?.naturalWidth || !portrait.currentSrc.includes('nisconder-avatar') || avatar.width < 28 || avatar.height < 28) problems.push('missing header portrait')
        const articles = bounds('.home-articles')
        const playlist = bounds('.home-music')
        if (articles && playlist) {
          const tools = bounds('.site-tools')
          if (innerWidth <= 720 && bounds('.site-brand').right > tools.left) problems.push('brand overlaps controls')
          if (innerWidth <= 430 && bounds('.article-panel p').top > 460) problems.push('opening below first screen')
          const projects = bounds('.projects')
          if (!projects || (innerWidth > 928 ? projects.left < articles.right : projects.top < articles.bottom)) problems.push('article and project order')
          const deck = bounds('.home-music record-turntable')
          if (!deck?.height || deck.top < 0 || deck.bottom > innerHeight) problems.push('record player outside first screen')
          if (innerWidth > 928) {
            if (playlist.left < articles.right || Math.abs(playlist.top - articles.top) > 1) problems.push('record player not at top right')
            if (playlist.bottom > bounds('aside[aria-label="站点侧栏"]').top + 1) problems.push('player overlaps sidebar')
          } else if (playlist.bottom > articles.top || playlist.height > 90) problems.push('compact player layout')
          if (innerWidth <= 430 && bounds('.post-title').top >= innerHeight - 40) problems.push('article below first screen')
          for (const panel of document.querySelectorAll('.article-panel')) {
            const actions = [...panel.querySelectorAll('a[aria-label^="阅读全文"]')].filter(a => a.offsetWidth)
            if (actions.length !== 1 || actions[0].href !== panel.querySelector('.post-title a').href) {
              problems.push('expected one visible reading link to the article')
              continue
            }
            const chart = panel.querySelector('cache-figure')?.getBoundingClientRect()
            const action = actions[0].getBoundingClientRect()
            if (chart && (innerWidth <= 928 ? action.bottom > chart.top : action.top < chart.bottom)) {
              problems.push('reading link on wrong side of the figure')
            }
          }
          for (const cover of document.querySelectorAll('.post-cover')) {
            if (cover.clientWidth > articles.width * .36 || cover.clientWidth === 0) problems.push('cover sizing')
          }
          const titles = [...document.querySelectorAll('.post-title')].map(el => getComputedStyle(el).fontSize)
          if (new Set(titles).size > 1) problems.push('inconsistent title sizes')
        }
        return problems
      })
      if (issues.length) errors.push({ path, width, theme, issues })
    }
  }
  console.log(theme, routes.length * widths.length, 'layouts')
  await page.close()
}

async function checkMarker(page) {
  for (const [position, low, high] of [['start', 0, 1], ['middle', 25, 75], ['end', 99, 100]]) {
    await page.evaluate(position => {
      const prose = document.querySelector('[data-reading-body]')
      const middle = scrollY + prose.getBoundingClientRect().top + prose.scrollHeight / 2 - innerHeight / 2
      scrollTo(0, position === 'start' ? 0 : position === 'middle' ? middle : document.body.scrollHeight)
    }, position)
    await page.waitForFunction(([low, high]) => {
      const meter = document.querySelector('[data-reading-meter]')
      const percent = Number(meter.getAttribute('aria-valuenow'))
      const rail = meter.querySelector('.reading-meter__track').getBoundingClientRect()
      const marker = meter.querySelector('[data-reading-marker] svg').getBoundingClientRect()
      const expected = rail.left + (rail.width - marker.width) * percent / 100
      return percent >= low && percent <= high && marker.width > 0 && Math.abs(marker.left - expected) < 1
    }, [low, high])
  }
  console.log('Marker position follows the reading meter at the start, middle and end')
}

async function checkSurface(page) {
  const viewer = page.locator('surface-viewer[data-ready]')
  await viewer.waitFor()
  const play = viewer.locator('[data-motion]')
  const canvas = viewer.locator('canvas')
  const snapshot = () => canvas.evaluate(el => el.toDataURL())
  const initial = await snapshot()
  assert.equal(await play.getAttribute('aria-pressed'), 'false', 'respect reduced motion')
  for (const [step, name] of [['next', 'Möbius strip'], ['next', 'Sinc surface'], ['next', 'Trefoil knot'], ['prev', 'Sinc surface']]) {
    const before = await snapshot()
    await viewer.locator('[data-' + step + ']').click()
    assert.equal(await viewer.locator('.name span').textContent(), name)
    assert.ok(before !== await snapshot(), name + ' rendered')
  }
  await viewer.locator('[data-next]').click()
  await canvas.press('ArrowRight')
  assert.ok(initial !== await snapshot(), 'keyboard rotation')
  await canvas.press('Home')
  assert.ok(initial === await snapshot(), 'reset to initial view')
  await play.click()
  assert.equal(await play.getAttribute('aria-pressed'), 'true')
  const { x, y, width, height } = await canvas.boundingBox()
  await page.mouse.move(x + width / 2, y + height / 2)
  await page.mouse.down()
  await page.mouse.move(x + width * .7, y + height * .6, { steps: 4 })
  await page.mouse.up()
  assert.equal(await play.getAttribute('aria-pressed'), 'false', 'drag stops automatic rotation')
  assert.ok(initial !== await snapshot(), 'dragged view')
  await canvas.press('Home')
}

async function checkLakeClock(page) {
  const clock = page.locator('lake-clock')
  const range = clock.getByRole('slider', { name: '湖畔时间' })
  const mode = clock.locator('.mode')
  const play = clock.locator('.play')
  assert.equal(await range.inputValue(), '600')
  await range.press('End')
  assert.equal(await range.getAttribute('aria-valuetext'), '24:00')
  assert.equal(await page.locator('html').getAttribute('data-theme'), 'light')
  await play.click()
  assert.equal(await range.inputValue(), '390', 'reduced motion advances one stop')
  await mode.click()
  await page.locator('.home-dashboard[data-plan] .blueprint').waitFor()
  assert.equal(await mode.getAttribute('aria-pressed'), 'true')
  await mode.click()
  assert.equal(await range.inputValue(), '390')
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await play.click()
  await page.waitForFunction(() => document.querySelector('lake-clock input').valueAsNumber > 398)
  await play.click()
  const paused = await range.inputValue()
  await page.waitForTimeout(100)
  assert.equal(await range.inputValue(), paused)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  assert.equal(await page.locator('lake-clock[data-playing]').count(), 0)
}

async function articleFigures(width) {
  const page = await localPage(width, width < 600 ? 'dark' : 'light')
  const checkWidth = async () => assert.ok(await page.evaluate(() =>
    document.documentElement.scrollWidth <= innerWidth), 'an article figure must fit on the page')
  const chart = page.locator('cache-figure')
  const totals = () => chart.locator('.total').allTextContents()
  const article = slug => '/2026/12/24/2026-12-24-blog' + slug + '/'
  await visit(page, '/')
  if (await chart.count()) {
    await chart.locator('[data-height="8"]').click()
    assert.deepEqual(await totals(), ['8', '15', '8'])
    await chart.locator('[data-height="9"]').press('Enter')
    assert.deepEqual(await totals(), ['144', '88', '9'])
    await chart.locator('[data-order="row"]').click()
    assert.deepEqual(await totals(), ['9', '17', '9'])
    assert.equal(await chart.locator('i:visible').count(), 27)
    await checkWidth()
    await page.locator('.post-title a[href="' + article('160600') + '"]').click()
    await page.locator('[data-reading-root]').waitFor()
  } else {
    await visit(page, article('160600'))
  }
  assert.deepEqual(await totals(), ['256', '200', '16'])
  const [source] = await Promise.all([
    page.waitForEvent('download'),
    chart.locator('a[download="cache-tile.c"]').click(),
  ])
  assert.equal(source.suggestedFilename(), 'cache-tile.c')
  assert.equal(await source.failure(), null)
  await chart.locator('[data-order="row"]').click()
  assert.deepEqual(await totals(), ['16', '31', '16'])
  await checkWidth()

  await visit(page, article('160500'))
  const search = page.locator('search-figure')
  for (const mode of ['again', 'clear']) {
    await search.locator('[data-mode="' + mode + '"]').click()
    for (const action of ['success', 'failure']) {
      await search.locator('[data-action="' + action + '"]').click()
      const stale = await search.locator('[data-guard]').evaluateAll(logs => logs.map(log => log.querySelectorAll('s').length))
      assert.deepEqual(stale, mode === 'again' ? [1, 1, 0] : [1, 0, 0])
      const end = await search.locator('[data-guard="revision"] > :last-child').textContent()
      assert.equal(end, mode === 'clear' ? '默认' : action === 'success' ? '项目全文' : '项目失败')
      await checkWidth()
    }
  }

  await visit(page, article('160431'))
  const offsets = page.locator('unicode-offsets')
  const sample = await offsets.locator('button').getAttribute('data-copy')
  assert.equal(sample, '报告e\u0301👩‍💻\u200b数据.csv')
  assert.deepEqual(await offsets.locator('tbody td:last-child').allTextContents(), ['7', '9', '20', '4'])
  const signs = await offsets.locator('tbody tr:first-child td + td').evaluateAll(cells =>
    cells.map(cell => JSON.parse(getComputedStyle(cell, '::before').content)))
  assert.deepEqual(signs, ['+', '+', '+', '='])
  const inspector = page.locator('unicode-inspector')
  const counts = () => inspector.locator('.counts b').allTextContents()
  assert.deepEqual(await counts(), ['30', '15', '13', '10'])
  await inspector.locator('input').fill(sample)
  assert.deepEqual(await counts(), ['33', '16', '14', '11'])
  await inspector.locator('summary').click()
  const zwsp = inspector.locator('[data-rows] tr').nth(4)
  assert.deepEqual(await zwsp.locator('td').allTextContents(), ['零宽空格', 'U+200B', 'E2 80 8B'])
  await checkWidth()
  await inspector.locator('input').fill('x'.repeat(300))
  assert.equal(await inspector.locator('[data-rows] tr').count(), 24)
  await inspector.locator('[data-reset]').click()
  await inspector.locator('summary').click()

  const names = page.locator('filename-figure')
  const budget = names.locator('[type=range]')
  const nfc = names.locator('[type=checkbox]')
  const result = () => names.locator('[data-result]').textContent()
  assert.equal(await result(), '报告e\u0301….csv')
  await nfc.check()
  assert.deepEqual(await counts(), ['30', '15', '13', '10'])
  assert.equal(await result(), '报告é👩‍💻….csv')
  await nfc.uncheck()
  assert.equal(await result(), '报告e\u0301….csv')
  await budget.press('ArrowRight')
  assert.equal(await result(), '报告e\u0301👩‍💻….csv')
  await budget.fill('6')
  assert.equal(await result(), 'null')
  await budget.fill('7')
  assert.equal(await result(), '….csv')
  await names.locator('[type=text]').fill('.env')
  assert.equal(await result(), '.env')
  await budget.fill('64')
  await names.locator('[type=text]').fill('x'.repeat(300) + '.csv')
  assert.equal(await result(), 'x'.repeat(57) + '….csv')
  await checkWidth()
  const [unicode] = await Promise.all([
    page.waitForEvent('download'),
    page.locator('a[download="unicode-offsets.py"]').click(),
  ])
  assert.equal(unicode.suggestedFilename(), 'unicode-offsets.py')
  assert.equal(await unicode.failure(), null)
  await visit(page, '/software/')
  assert.equal(await page.locator('#paste-xray a[href="' + article('160431') + '"]').count(), 1)
  await page.close()
  console.log(width, 'article figures passed')
}

async function interactions(width) {
  const page = await localPage(width, 'light')
  const click = selector => page.locator(selector).first().click()
  await visit(page, '/about/')
  await click('.experiment summary')
  await checkLakeClock(page)
  await click('[data-theme-toggle]')
  await page.locator('html[data-theme="dark"]').waitFor()
  assert.equal(await page.locator('lake-clock input').inputValue(), '1260')
  await click('#surfaces summary')
  await checkSurface(page)
  await click('.site-brand')
  await page.locator('.projects li a').first().waitFor()
  assert.equal(await page.locator('surface-viewer').count(), 0)
  const repos = await page.locator('.projects li a').evaluateAll(links => links.map(a => a.href))
  assert.ok(repos.length > 0 && repos.every(href => new URL(href).hostname === 'github.com'))
  await click('chapter-folio [data-step="1"]')
  assert.match(await page.locator('chapter-folio output').innerText(), /^2 /)
  await click('chapter-folio [data-step="-1"]')
  assert.match(await page.locator('chapter-folio output').innerText(), /^1 /)
  await click('.post-title a')
  await page.locator('[data-reading-root]').waitFor()
  assert.equal(await page.locator('html').getAttribute('data-theme'), 'dark')
  assert.equal(await page.locator('.site-nav [aria-current]').getAttribute('href'), '/articles/')
  if (width < 960) await click('[data-mobile-toc] summary')
  await click('[data-toc-link]:visible')
  await page.waitForFunction(() => location.hash && document.querySelector('[data-toc-link][aria-current]'))
  await page.evaluate(() => scrollTo(0, document.body.scrollHeight * .5))
  await page.waitForFunction(() => Number(document.querySelector('[data-reading-meter]').getAttribute('aria-valuenow')) > 10)
  if (width > 960) await checkMarker(page)
  await click('.site-nav a[href="/articles/"]')
  await click('[data-archive-category="随笔"]')
  assert.equal(await page.locator('.post-row:visible:not([data-post-category="随笔"])').count(), 0)
  assert.ok(await page.locator('.post-row:visible').count())
  await click('[data-archive-category=""]')
  assert.ok(await page.locator('.post-row:visible').count() >= 2)
  await click('.site-nav a[href="/software/"]')
  const input = page.locator('[data-software-filter] input')
  await input.fill('npm-safe')
  assert.ok(await page.locator('.software-card:visible').count() > 0)
  await input.fill('no-project-with-this-name')
  await page.locator('[data-software-empty]').waitFor()
  await click('[data-software-clear]')
  assert.equal(await input.inputValue(), '')
  await click('.site-brand')
  await page.locator('[data-preview-toggle]').waitFor()
  const id = await page.locator('record-turntable').getAttribute('data-track-id')
  const labelPosition = () => page.locator('[data-record-label]').evaluate(el => getComputedStyle(el).backgroundPositionY)
  const featuredPrint = await labelPosition()
  await click('.turntable__listen')
  await page.locator('[data-music-studio]').waitFor()
  assert.equal(new URL(page.url()).searchParams.get('track'), id)
  await page.locator('[data-cover-open]').waitFor()
  assert.equal(await labelPosition(), featuredPrint, 'the selected song keeps its label')
  const assigned = new Set()
  for (let i = 0; i < 6; i++) {
    if (i) await click('[data-disc-step="1"]')
    const label = await labelPosition()
    const sleeve = await page.locator('[data-cover-open] .record-art').evaluate(el => getComputedStyle(el).backgroundPositionY)
    assert.equal(sleeve, label)
    assigned.add(label)
  }
  assert.equal(assigned.size, 6, 'six songs use the full set of prints')
  for (let i = 0; i < 5; i++) await click('[data-disc-step="-1"]')
  assert.equal(await labelPosition(), featuredPrint)
  await click('[data-playlist-toggle]')
  await page.locator('[data-playlist-extra]:visible').first().waitFor()
  await click('[data-cover-open]')
  const enlarged = page.locator('[data-cover-dialog][open]')
  await enlarged.waitFor()
  assert.equal(await enlarged.locator('.record-art').evaluate(el => getComputedStyle(el).backgroundPositionY), featuredPrint)
  assert.ok(await enlarged.locator('[data-cover-name]').textContent())
  await page.keyboard.press('Escape')
  await enlarged.waitFor({ state: 'hidden' })
  await page.locator('[data-cover-open]:focus').waitFor()
  assert.equal(await page.locator('[data-playlist-toggle]').getAttribute('aria-expanded'), 'true')
  await page.keyboard.press('/')
  await page.locator('[data-search-input]:focus').waitFor()
  await page.locator('[data-search-input]').fill('npm-safe')
  await page.locator('.search-result').first().waitFor()
  await click('.site-brand')
  await page.locator('#home-title').waitFor()
  await click('[data-theme-toggle]')
  assert.equal(await page.locator('html').getAttribute('data-theme'), 'light')
  console.log(width, 'interaction checks passed')
  await page.close()
}

async function readingAndPreview(width, theme) {
  const page = await localPage(width, theme)
  await page.setViewportSize({ width, height: width === 320 ? 640 : 844 })
  await visit(page, '/')
  await page.locator('[data-preview-toggle]').waitFor()
  const player = page.locator('.home-music')
  const idle = await player.boundingBox()
  // Trigger the UI event without requesting any audio.
  await page.locator('audio').first().evaluate(audio => audio.dispatchEvent(new Event('error')))
  const feedback = page.locator('[data-preview-status]')
  assert.match(await feedback.innerText(), /播放失败|无法播放/)
  assert.ok(await feedback.evaluate(node => {
    const row = node.parentElement
    return row.clientHeight > 1 && row.scrollWidth <= row.clientWidth + 1 &&
      getComputedStyle(row).clipPath === 'none'
  }), 'the error is visible in the compact player')
  assert.ok(Math.abs((await player.boundingBox()).height - idle.height) <= 1, 'status keeps player height')
  assert.equal(await player.locator('[data-disc-artist]').isVisible(), false)
  await page.locator('audio').first().evaluate(audio => audio.dispatchEvent(new Event('pause')))
  assert.ok(await player.locator('[data-disc-artist]').isVisible())

  async function openAtCurrent(selector, list) {
    const disclosure = page.locator(selector)
    await disclosure.locator('summary').press('Enter')
    await page.waitForFunction(selector => {
      const box = document.querySelector(selector)
      const current = box?.querySelector('a[aria-current]')?.getBoundingClientRect()
      const bounds = box?.getBoundingClientRect()
      return current?.height && current.top >= Math.max(0, bounds.top) - 1 &&
        current.bottom <= Math.min(innerHeight, bounds.bottom) + 1
    }, selector + ' > ' + list)
  }

  await visit(page, '/2026/10/30/ics-8086-10-debug-assembly-labs/')
  assert.match(await page.locator('.series-navigation').innerText(), /第 10 章/)
  assert.doesNotMatch(await page.locator('.prose').innerText(), /^ICS 与 8086 汇编复习 · 第/)
  await visit(page, '/2026/10/30/ics-8086-99-review-checklist/')
  await openAtCurrent('.series-navigation details', 'ol')
  assert.match(await page.locator('.series-navigation a[aria-current]').innerText(), /考前速查/)

  await visit(page, '/2026/12/24/2026-12-24-blog160431/')
  const heading = page.locator('.prose :is(h2,h3)[id]').nth(-3)
  const hash = await heading.evaluate(h => {
    h.scrollIntoView({ block: 'start', behavior: 'instant' })
    return '#' + h.id
  })
  await page.waitForFunction(hash =>
    document.querySelector('[data-mobile-toc] [aria-current]')?.getAttribute('href') === hash, hash)
  const position = () => heading.evaluate(h => [scrollY, h.getBoundingClientRect().top])
  const original = await position()
  await openAtCurrent('[data-mobile-toc]', 'nav')
  assert.deepEqual(await position(), original, 'only the sticky list scrolls')
  await page.keyboard.press('Escape')
  assert.ok(await page.locator('[data-mobile-toc] summary:focus').count())
  assert.deepEqual(await position(), original, 'closing the list keeps the reading position')
  await page.close()
  console.log(width, theme, 'reading and compact player passed')
}

try {
  await readingAndPreview(320, 'light')
  await readingAndPreview(390, 'dark')
  for (const width of [390, 1440]) await mastheadMotion(width)
  for (const theme of ['light', 'dark']) await layouts(theme)
  for (const width of [320, 1280]) await articleFigures(width)
  for (const width of [375, 1440]) await interactions(width)
} finally {
  if (errors.length) console.error(JSON.stringify(errors.slice(0, 8)))
  await browser.close()
}
assert.deepEqual(errors, [])

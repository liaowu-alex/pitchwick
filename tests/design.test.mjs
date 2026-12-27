import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile, stat } from 'node:fs/promises'

const root = new URL('../', import.meta.url)
test('the release includes the studio design guide and its local references', async () => {
  for (const file of ['README.md', 'README.zh-CN.md']) {
    const guide = await readFile(new URL(file, root), 'utf8')
    assert.match(guide, /\]\(DESIGN\.md\)/, file)
  }
  const design = await readFile(new URL('DESIGN.md', root), 'utf8')
  const local = [...design.matchAll(/\]\(([^)#]+)(?:#[^)]+)?\)/g)]
    .map((match) => match[1])
    .map((path) =>
      path.replace(/^https:\/\/cdn\.jsdelivr\.net\/gh\/liaowu-alex\/pitchwick@[a-f0-9]{40}\//, ''),
    )
    .filter((path) => !path.startsWith('https://'))
  for (const file of local) {
    const url = new URL(file, root)
    assert.ok(url.href.startsWith(root.href), file)
    const info = await stat(url)
    assert.ok(info.isFile() && info.size > 0, file)
  }
  for (const name of [
    'market-picker-en',
    'channel-picker-en',
    'cards-en',
    'conversation-en',
    'skills-en',
    'storyboard-en',
    'review-en',
  ])
    assert.ok(local.includes('docs/images/' + name + '.png'))
})

test('every studio type role has the documented size, leading and MiSans weight', async () => {
  const document = await readFile(new URL('DESIGN.md', root), 'utf8')
  const styles = await readFile(new URL('src/typography.css', root), 'utf8')
  const rows = [
    ...document.matchAll(/\x60(--type-[a-z]+)\x60 \| (\w+) (\d+) \| (\d+) \/ (\d+) \|/g),
  ]
  const roles = [...styles.matchAll(/(--type-[a-z]+):\s*(\d+) (\d+)px\/(\d+)px var\(--font-ui\)/g)]
  const defaults = new Map()
  for (const [, role, weight, size, leading] of roles) {
    if (!defaults.has(role)) defaults.set(role, [weight, size, leading])
  }
  assert.ok(rows.length > 0)
  assert.deepEqual(new Set(rows.map(([, role]) => role)), new Set(defaults.keys()))
  for (const [, role, face, weight, size, leading] of rows) {
    assert.deepEqual(defaults.get(role), [weight, size, leading], role)
    const rule = styles
      .split('@font-face')
      .find((rule) => rule.includes("local('MiSans " + face + "')"))
    assert.ok(rule?.includes('font-weight: ' + weight + ';'), face)
    assert.ok(rule.includes('/fonts/MiSansVF.ttf'), face)
  }
  assert.match(styles, /--font-ui:\s*MiSans,/)
  assert.match(document, /## Visual hierarchy/)
})

test('the wordmark stays above page, card and dialog headings at every breakpoint', async () => {
  const css = async (file) => readFile(new URL('src/' + file + '.css', root), 'utf8')
  const scale = await css('typography')
  const sizes = new Map(
    [...scale.matchAll(/--type-([a-z]+):\s*\d+ (\d+)px\//g)].map(([, role, px]) => [
      role,
      Number(px),
    ]),
  )
  for (const [role, px] of Object.entries({
    brand: 22,
    display: 20,
    page: 18,
    product: 16,
    section: 16,
    step: 14,
    subhead: 14,
    body: 14,
  })) {
    assert.equal(sizes.get(role), px, role)
  }
  for (const [role, size] of sizes) {
    if (role !== 'brand') assert.ok(size < sizes.get('brand'), role)
  }
  for (const [, name, alias] of scale.matchAll(/--type-([a-z]+):\s*var\(--type-([a-z]+)\)/g)) {
    assert.ok(sizes.get(alias) <= sizes.get(name), name + ' must not grow in compact mode')
  }
  for (const file of ['workspace', 'style', 'studio', 'board', 'account', 'picker']) {
    const sheet = await css(file)
    for (const [, role] of sheet.matchAll(/var\(--type-([a-z]+)\)/g)) {
      assert.ok(sizes.has(role), file + ' references ' + role)
    }
    for (const [, selectors, body] of sheet.matchAll(/([^{}]+)\{([^{}]+)\}/g)) {
      if (body.includes('var(--type-brand)'))
        assert.match(selectors.trim(), /^(\.mkroot \.mkbrand|\.logo)$/)
      if (body.includes('var(--type-display)'))
        assert.equal(selectors.trim(), '.mkroot .rs-intro h1')
      if (/\bh[123]\b|\.cb-title|\.rs-balance|\.mkbrand/.test(selectors)) {
        assert.doesNotMatch(body, /font-size\s*:/, file + ' · ' + selectors.trim())
      }
    }
  }
  assert.match(await css('workspace'), /\.mkbrand\s*\{[^}]*var\(--type-brand\)/)
  assert.match(scale, /--type-step:\s*500 14px\/20px var\(--font-ui\)/)
  assert.match(await css('board'), /\.cb-title h1\s*\{[^}]*var\(--type-step\)/)
  assert.match(await css('board'), /\.cb-chat-head h2\s*\{[^}]*var\(--type-step\)/)
  assert.match(await css('board'), /\.cb-facts h2\s*\{[^}]*var\(--type-product\)/)
})

test('Studio keeps its mark in navigation and names speakers without branded avatars', async () => {
  const source = (file) => readFile(new URL('src/' + file + '.tsx', root), 'utf8')
  const workspace = await source('Workspace')
  assert.equal(workspace.match(/\/mark\.svg/g)?.length, 1)
  assert.match(workspace, /className="mkbrand"[^>]*[\s\S]*?<img src=\{mediaUrl\('\/mark\.svg'\)/)
  const studio = await source('Studio')
  assert.doesNotMatch(studio + (await source('CampaignBoard')), /\/mark\.svg/)
  assert.match(studio, /className=\{'rs-msg ' \+ x.role\}\s+role="group"\s+aria-label=/)
})

test('Pitchwick uses one accessible wordmark and the compact flame also works offline', async () => {
  const read = (path) => readFile(new URL(path, root), 'utf8')
  const portable = await read('scripts/portable.mjs')
  for (const asset of ['/mark.svg', '/wick.svg']) {
    const svg = await read('public' + asset)
    assert.match(svg, /<title>Pitchwick<\/title>/)
    assert.doesNotMatch(svg, /<image\b|<text\b|<rect\b/)
    assert.ok(portable.includes("'" + asset + "'"))
  }
  for (const name of ['Workspace', 'Account', 'main']) {
    const view = await read('src/' + name + '.tsx')
    assert.equal(view.match(/mediaUrl\('\/mark\.svg'\)/g)?.length, 1)
    assert.match(view, /<img src=\{mediaUrl\('\/mark\.svg'\)\} alt="Pitchwick" \/>/)
  }
  assert.match(await read('index.html'), /rel="icon" href="\/wick\.svg"/)
  assert.match(
    await read('src/main.tsx'),
    /<source media="\(max-width: 670px\)" srcSet=\{mediaUrl\('\/wick\.svg'\)\}/,
  )
})

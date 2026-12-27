import assert from 'node:assert/strict'
import { readFile, readdir, stat } from 'node:fs/promises'
import { test } from 'node:test'

const root = new URL('../', import.meta.url)
const read = (file) => readFile(new URL(file, root), 'utf8')

test('the page, brand symbol and application share the Pitchwick name', async () => {
  for (const file of ['index.html', 'public/mark.svg', 'src/Workspace.tsx', 'src/main.tsx']) {
    assert.match(await read(file), /\bPitchwick\b/, file)
  }
})

test('both guides show the same screens with matching language and working local links', async () => {
  const images = await readdir(new URL('docs/images/', root))
  const en = images.filter((path) => path.endsWith('-en.png')).sort()
  const zh = images.filter((path) => path.endsWith('-zh.png')).sort()
  assert.ok(en.length > 0)
  assert.deepEqual(zh, en.map((path) => path.replace(/-en\.png$/, '-zh.png')).sort())
  for (const [file, group] of [
    ['README.md', en],
    ['README.zh-CN.md', zh],
  ]) {
    const doc = await read(file)
    assert.doesNotMatch(doc, /<details\b[^>]*>[\s\S]*?docs\/images\//i)
    const shown = [...doc.matchAll(/docs\/images\/([\w-]+\.png)/g)].map((m) => m[1])
    assert.deepEqual(shown.sort(), group, file)
  }
  const docs = (await readdir(new URL('docs/', root))).filter((file) => file.endsWith('.md'))
  for (const file of [
    'README.md',
    'README.zh-CN.md',
    'DESIGN.md',
    ...docs.map((f) => 'docs/' + f),
  ]) {
    const page = new URL(file, root)
    for (const [, ref] of (await read(file)).matchAll(/(?:\]\(|src=")([^")]+)/g)) {
      if (ref.includes('/docs/images/') && ref.startsWith('https:')) {
        assert.match(
          ref,
          /^https:\/\/cdn\.jsdelivr\.net\/gh\/liaowu-alex\/pitchwick@[a-f0-9]{40}\/docs\/images\/[\w-]+\.png$/,
        )
        const asset = new URL('docs/images/' + ref.split('/').pop(), root)
        assert.ok((await stat(asset)).size > 0, ref)
        continue
      }
      if (/^(https?:|#)/.test(ref)) continue
      const target = new URL(ref.split('#')[0], page)
      assert.ok(target.href.startsWith(root.href), ref)
      const info = await stat(target)
      assert.ok(info.isDirectory() || info.size > 0, ref)
    }
  }
})

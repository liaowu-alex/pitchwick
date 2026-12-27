// Package the Vite build as a single, offline HTML file. No provider config is embedded.
import { readFile, writeFile } from 'node:fs/promises'
// Carry the UI notices into the standalone HTML as inert text.
const notices = (
  await Promise.all(
    ['BoardUI', 'ReactBits', 'ReactAria', 'country-flag-icons'].map(
      async (name) => name + '\n' + (await readFile('dist/licenses/' + name + '.txt', 'utf8')),
    ),
  )
)
  .join('\n\n')
  .replaceAll('<', '&lt;')
const assets = {}
for (const path of ['/demo/collection.png', '/demo/fizz.png', '/mark.svg', '/wick.svg']) {
  assets[path] =
    'data:' +
    (path.endsWith('.svg') ? 'image/svg+xml' : 'image/png') +
    ';base64,' +
    (await readFile('dist' + path)).toString('base64')
}
assets['/licenses/MiSans-License.pdf'] =
  'data:application/pdf;base64,' +
  (await readFile('dist/licenses/MiSans-License.pdf')).toString('base64')
const html = await readFile('dist/index.html', 'utf8')
const file = async (ext) =>
  readFile('dist' + html.match(new RegExp('["\'](/assets/[^"\']+\\.' + ext + ')["\']'))[1], 'utf8')
const code = (await file('js')).replace(/<\/script/gi, '<\\/script')
// Reference one copy of the unmodified variable font across all four face rules.
const fontPath = '/fonts/MiSansVF.ttf'
const font = (await readFile('dist' + fontPath)).toString('base64')
const css = await file('css')
if (!css.includes(fontPath)) throw Error('Expected MiSans in the studio stylesheet')
const sheet = `<style id="studio-css"></style><script>{
  const binary = atob('${font}')
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
  const url = URL.createObjectURL(new Blob([bytes], {type: 'font/ttf'}))
  document.getElementById('studio-css').textContent = ${JSON.stringify(css)}.replaceAll('${fontPath}', url)
}</script>`
await writeFile(
  'dist/Pitchwick.html',
  html
    .replace(
      '</body>',
      () => '<template id="ui-licenses"><pre>' + notices + '</pre></template></body>',
    )
    .replace('href="/wick.svg"', 'href="' + assets['/wick.svg'] + '"')
    .replace(/<link rel="stylesheet"[^>]+>/, () => sheet)
    .replace(
      /<script type="module".*?<\/script>/,
      () =>
        '<script>globalThis.pitchwickAssets=' +
        JSON.stringify(assets) +
        '</script><script type="module">' +
        code +
        '</script>',
    ),
)

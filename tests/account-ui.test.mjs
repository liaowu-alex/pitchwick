import test from 'node:test'
import assert from 'node:assert/strict'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer } from 'vite'

// Render the actual initial controls without a browser, server port or stored dismissal flag.
test('account controls stay quiet until requested, including in a fresh tab', async (t) => {
  const vite = await createServer({
    configFile: false,
    appType: 'custom',
    server: { middlewareMode: true, ws: false, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true },
    esbuild: { jsx: 'automatic' },
  })
  t.after(() => vite.close())
  globalThis.location = new URL('http://127.0.0.1/')
  const original = Object.getOwnPropertyDescriptor(globalThis, 'sessionStorage')
  Object.defineProperty(globalThis, 'sessionStorage', {
    configurable: true,
    value: { getItem: () => null },
  })
  t.after(() => {
    delete globalThis.location
    if (original) Object.defineProperty(globalThis, 'sessionStorage', original)
    else delete globalThis.sessionStorage
  })
  const { LoginForm } = await vite.ssrLoadModule('/src/LoginForm.tsx')
  const { Account } = await vite.ssrLoadModule('/src/Account.tsx')
  for (const lang of ['en', 'zh']) {
    for (const register of [false, true]) {
      const html = renderToStaticMarkup(
        createElement(LoginForm, {
          lang,
          register,
          session: { local: true, configured: false, user: null },
        }),
      )
      assert.match(html, /noValidate/i)
      assert.match(html, /autoComplete="username"/i)
      assert.ok(html.includes(register ? 'new-password' : 'current-password'))
      assert.equal(html.includes('12–128'), register)
      assert.doesNotMatch(html, /Google|role="alert"/)
    }
    for (const editor of [false, true]) {
      for (const session of [
        { local: true, configured: false, user: null },
        { configured: true, user: null },
        { configured: false, unavailable: true, user: null },
        { local: true, configured: false, user: { name: 'Juniper', provider: 'local', email: '' } },
      ]) {
        const html = renderToStaticMarkup(createElement(Account, { lang, editor, session }))
        assert.equal(html.match(/<button\b/g)?.length, 1)
        assert.doesNotMatch(html, /<dialog|<form|role="region"|aria-expanded="true"/)
        assert.ok(html.includes(session.user ? 'Juniper' : lang === 'zh' ? '登录' : 'Sign in'))
      }
    }
  }
})

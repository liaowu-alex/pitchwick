import assert from 'node:assert/strict'
import { test } from 'node:test'
import { parseRequest, planCampaign } from '../src/adPlan.ts'
import { campaigns } from '../src/campaigns.ts'

test('Amazon URLs are canonicalized while the message outside the URL sets the target', () => {
  const url = 'https://www.amazon.com/dp/B012ABC345'
  assert.deepEqual(parseRequest('(' + url + '/ref=offers?tag=uk&channel=shopify).'), { url })
  assert.deepEqual(
    parseRequest('请把 https://www.amazon.com/gp/product/b012abc345，做成日本的 TikTok 开箱。'),
    {
      url,
      market: 'JP',
      channel: 'tiktok',
      strategy: 'ugc',
    },
  )
  assert.deepEqual(parseRequest('https://amazon.com.invalidsite.net/dp/B012ABC345'), {})
  assert.deepEqual(parseRequest('https://user:secret@amazon.com/dp/B012ABC345'), {})
  assert.deepEqual(parseRequest('https://amazon.co.uk/dp/bad'), {})
})

test('follow-ups identify only the requested changes', () => {
  assert.deepEqual(parseRequest('Switch from TikTok Japan to Amazon US.'), {
    channel: 'amazon',
    market: 'US',
  })
  assert.deepEqual(parseRequest('Make it shorter for Instagram Reels in Mexico.'), {
    shorter: true,
    channel: 'reels',
    market: 'MX',
  })
  assert.deepEqual(parseRequest('英区独立站，主打痛点解决。'), {
    market: 'GB',
    channel: 'shopify',
    strategy: 'problem',
  })
  assert.deepEqual(parseRequest('A before-and-after for US Amazon'), {
    market: 'US',
    channel: 'amazon',
    strategy: 'before',
  })
  assert.deepEqual(parseRequest('Show us the product demo'), { strategy: 'demo' })
  assert.deepEqual(parseRequest('短一点'), { shorter: true })
  assert.deepEqual(parseRequest('thanks'), {})
})

test('campaign settings pasted with a product do not become selling points', () => {
  assert.deepEqual(
    parseRequest(
      'Product: Amazon Desk Lamp\nFeatures: USB-C, Blue\nMarket: UK\nChannel: TikTok\nStrategy: Storytelling',
    ),
    {
      market: 'GB',
      channel: 'tiktok',
      strategy: 'story',
      product: { name: 'Amazon Desk Lamp', features: ['USB-C', 'Blue'] },
    },
  )
})

test('line replacement preserves quoted content and cannot silently change market or channel', () => {
  for (const [command, index, text] of [
    ['Change shot 2 to “Shop on Amazon UK.”', 1, 'Shop on Amazon UK.'],
    ['Replace the last line with: Try it!', 3, 'Try it!'],
    ['把第2镜头改成「墨西哥的夏天」', 1, '墨西哥的夏天'],
    ['第三个镜头的台词改为：你听见了吗？', 2, '你听见了吗？'],
    ['换个开头 早上好！', 0, '早上好！'],
    ['Use the hook: No wires, just music.', 0, 'No wires, just music.'],
  ]) {
    assert.deepEqual(parseRequest(command), { edit: { index, text } })
  }
  for (const text of ['change shot 5 to hop', '第0句改成哈哈', 'change shot 1 to <b>hi</b>']) {
    assert.equal(parseRequest(text).edit, undefined)
  }
})

test('structured and plain briefs preserve numeric separators, without treating a command as a product', () => {
  const product = { name: 'Lamp', features: ['Up to 1,200 lm', 'USB-C', 'Blue'] }
  for (const input of [
    'Product: Lamp\nFeatures: Up to 1,200 lm, USB-C, Blue',
    '商品名称：Lamp，卖点：Up to 1,200 lm、USB-C；Blue',
    'Lamp\n- Up to 1,200 lm\n- USB-C\n- Blue',
    'Lamp | Up to 1,200 lm | USB-C | Blue',
  ])
    assert.deepEqual(parseRequest(input), { product })
  assert.deepEqual(parseRequest('TikTok Shop\nBritish audience\nUGC review'), {
    channel: 'tiktok',
    market: 'GB',
    strategy: 'ugc',
  })
  assert.equal(parseRequest('please use this product\nmake it short').product, undefined)
})

const brief = {
  name: 'Lamp',
  features: ['Up to 1,200 lm', 'Warm finish', 'USB-C'],
  market: 'US',
  channel: 'amazon',
  strategy: 'pitch',
  language: 'en',
  instructions: '',
}

test('each selling strategy has a distinct opening, four lines, and only the supplied claims', () => {
  const openings = new Set()
  for (const strategy of [
    'demo',
    'pitch',
    'before',
    'ugc',
    'reaction',
    'story',
    'drama',
    'problem',
  ]) {
    const plan = planCampaign({ ...brief, strategy })
    assert.equal(plan.script.length, 4)
    assert.ok(plan.script.every((line) => line.trim().length > 0))
    const copy = plan.script.join(' ')
    for (const fact of [brief.name, ...brief.features]) assert.ok(copy.includes(fact))
    assert.doesNotMatch(copy, /\$|best|guarantee|%|I tried|I bought/i)
    openings.add(plan.script[0])
  }
  assert.equal(openings.size, 8)
  const sparse = planCampaign({ ...brief, features: [] })
  assert.ok(sparse.script.every((line) => line && !/undefined|[0-9]/.test(line)))
})

test('UI language changes the explanation independently of storefront copy', () => {
  for (const [market, hint] of [
    ['US', 'Meet'],
    ['GB', 'Meet'],
    ['JP', '注目'],
    ['MX', 'Conoce'],
  ]) {
    const { name, features } = campaigns.audio[market]
    const input = { ...brief, name, features, market }
    const en = planCampaign(input)
    const zh = planCampaign({ ...input, language: 'zh' })
    assert.deepEqual(en.script, zh.script)
    assert.ok(en.script[0].includes(hint))
    assert.match(zh.reason, /\p{Script=Han}/u)
    assert.doesNotMatch(en.reason, /\p{Script=Han}/u)
  }
})

test('focused, shorter, and explicitly rewritten scripts preserve original facts and untouched shots', () => {
  const old = planCampaign(brief).script
  const short = planCampaign({ ...brief, instructions: 'Shorter, lead with feature 3.' }).script
  assert.deepEqual(short, ['Lamp', 'USB-C', 'Up to 1,200 lm', 'Warm finish'])
  assert.ok(short.join('').length < old.join('').length)
  const edit = planCampaign({ ...brief, instructions: 'Change shot 3 to: Matte blue.' }).script
  assert.deepEqual(edit, [old[0], old[1], 'Matte blue.', old[3]])
  assert.deepEqual(planCampaign(brief).script, old)
  const other = planCampaign({ ...brief, channel: 'reels' }).script
  assert.notEqual(old[3], other[3])
})

import { complete, parseBrief, parseTarget, stringField, targetInstructions } from './model.mjs'

// Fast checks for obvious unsupported claims. Human review is still needed for meaning.
const offers =
  /[$£¥€]|\b(?:USD|GBP|JPY|MXN|discount|sale|in stock|free shipping|descuento|oferta|envío gratis|pesos|dollars|pounds sterling)\b|%\s*off\b|\d\s*円|割引|セール|送料無料|在庫|https?:|www\./iu
const claims =
  /\b(?:certified|endorsed|guaranteed|approved|certificad[oa]|garantizad[oa]|avalad[oa])\b|認証|公認|保証/iu
const unitTokens =
  /\d+(?:[.,]\d+)*(?:\s*(?:m[lL]|[lL]|mg|kg|g|cm|mm|m|oz|lbs?|h|hz|wh|mah|w|v|fl\s*oz)(?![a-z])|\s*%)?/giu

function quantities(text) {
  return (text.normalize('NFKC').match(unitTokens) ?? []).map((token) =>
    token.replace(/\s/g, '').toLowerCase(),
  )
}

function campaign(result, { brief, market }) {
  const facts = new Set(quantities(brief.name + ' ' + brief.selling))
  function line(raw, max = 44) {
    const text = stringField(raw, max, true).trim()
    const normalized = text.normalize('NFKC')
    if (
      /[\u0000-\u001f\u007f]/u.test(text) ||
      offers.test(normalized) ||
      claims.test(normalized) ||
      quantities(normalized).some((n) => !facts.has(n)) ||
      (market !== 'JP' && /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u.test(text))
    )
      throw Error()
    return text
  }
  if (!Array.isArray(result?.features) || result.features.length !== 3) throw Error()
  const copy = {
    name: line(result.name),
    features: result.features.map((f) => line(f)),
    audience: line(result.audience),
    hook: line(result.hook),
    closer: line(result.closer),
    detail: line(result.detail),
    situation: line(result.situation),
    caption: line(result.caption, 150),
  }
  if (market === 'JP' && !/[\p{Script=Hiragana}\p{Script=Katakana}]/u.test(copy.caption + copy.hook)) {
    throw Error()
  }
  return copy
}

export async function localize(config, body, signal) {
  const payload = { brief: parseBrief(body?.brief, true), ...parseTarget(body, true) }
  const system = [
    'Localize a product campaign for the requested market and channel.',
    targetInstructions(payload),
    'Use idiomatic phrasing, normal local spelling and a concrete, plausible situation. Never claim personal experience or use stereotypes.',
    'The product name and selling points are the only source of facts. The audience and CTA are creative guidance.',
    'Keep original digits and unit symbols exactly. Do not turn weights into percentages or convert measurements. Omit pricing, currency, deals, availability, endorsements and certifications even when mentioned. These are managed separately.',
    'Return only JSON with this shape: {"name":"localized product name","features":["fact","fact","fact"],"audience":"audience or occasion","hook":"social opening","closer":"short call to action","detail":"product detail opening","situation":"lifestyle opening","caption":"channel post"}.',
    'Make the openings distinct. If the brief lacks three facts, use neutral category descriptions or restate the known details. Do not add features.',
    'All fields are nonempty single lines. Use at most 44 UTF-16 units per line, except caption, which permits 150. No markdown or URLs.',
  ].join(' ')
  return complete(config, signal, system, payload, (result) => campaign(result, payload))
}

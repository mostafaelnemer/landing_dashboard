// Shared contract: retain hidden entries and stable IDs in offers.flavors.
const catalog = {
  cola: [['cola', 'كولا'], ['pineapple', 'أناناس'], ['lemon', 'ليمون نعناع'], ['orange', 'برتقال', false], ['greenApple', 'تفاح أخضر'], ['mixBerries', 'توت مشكل']],
  spread: [['original', 'أوريجينال'], ['kids', 'أطفال'], ['protein', 'بروتين'], ['vegan', 'فيجن'], ['prestige', 'برستيج (بندق أكثر)'], ['seyami', 'صيامي'], ['dark', 'دارك'], ['keto', 'كيتو'], ['peanut', 'سبريد فول سوداني'], ['coconut', 'جوز هند', false], ['highProtein', 'زبدة فول سوداني عالي البروتين', false], ['chocolatePeanut', 'زبدة فول سوداني شيكولاتة', false]],
  chocoBar: [['darkHazel', 'دارك بالبندق'], ['darkAlmond', 'دارك باللوز'], ['darkPlain', 'دارك سادة'], ['milkHazel', 'ميلك بالبندق'], ['milkAlmond', 'ميلك باللوز'], ['milkPlain', 'ميلك سادة']],
  icecream: ['فانيليا', 'شوكولاتة', 'فراولة', 'مانجو', 'بلوبيري', 'فسدق', 'بندق', 'كنتالوب'].map((name, i) => [`ice-${i}`, name]),
  ketobar: ['بندق', 'زبدة فول سوداني', 'دبل شوكولاتة', 'جوز هند', 'لوز'].map((name, i) => [`keto-${i}`, name]),
  halawaBar: [['halawaPlain', 'سادة'], ['halawaChocolate', 'بالشيكولاتة'], ['halawaPistachio', 'بالفستق'], ['halawaHazel', 'بالبندق'], ['halawaAlmond', 'باللوز']],
  pasta: [['pastaPenne', 'قلم'], ['pastaSpaghetti', 'اسباجتي'], ['pastaFusilli', 'لولبي']],
  // Keto bar sold on the choco-bar page (separate from the ice-cream page's «ketobar» group).
  jam: [['jamStrawberry', 'فراولة']],
  chocoKeto: [['ketoHazel', 'بندق'], ['ketoDoubleChoco', 'دابل شوكليت'], ['ketoCoconutChoco', 'شيكولاتة جوز هند'], ['ketoAlmond', 'لوز']],
}

export const groupLabels = { cola: 'نكهات الكولا', spread: 'نكهات السبريد', chocoBar: 'نكهات الشيكولاتة بار', icecream: 'نكهات الآيس كريم', ketobar: 'نكهات الكيتو بار', halawaBar: 'نكهات الحلاوة سبريد', pasta: 'أنواع المكرونة', chocoKeto: 'نكهات الكيتو بار', jam: 'نكهات المربى', default: 'النكهات' }

export const catalogGroups = Object.keys(catalog)

// Per product: the counting word and the default weight. A flavor can override the
// weight (offers.flavors[].weight) from the dashboard; the landing builds the offer's
// weight line from these, so nothing is hardcoded per product anymore.
export const groupMeta = {
  spread: { unit: 'برطمان', plural: 'برطمانات', weight: '375 جرام', product: 'السبريد' },
  chocoBar: { unit: 'قطعة', plural: 'قطع', weight: '40 جرام', product: 'الشيكولاتة بار' },
  pasta: { unit: 'كيس', plural: 'أكياس', weight: '400 جرام', product: 'المكرونة' },
  // Key stays «halawaBar» (saved in offers.flavors) but the product is a halawa SPREAD in jars.
  halawaBar: { unit: 'برطمان', plural: 'برطمانات', weight: '', product: 'الحلاوة سبريد' },
  chocoKeto: { unit: 'قطعة', plural: 'قطع', weight: '', product: 'الكيتو بار' },
  jam: { unit: 'برطمان', plural: 'برطمانات', weight: '', product: 'المربى' },
}
export const unitFor = group => groupMeta[group]?.unit || 'قطعة'
export const flavorWeight = flavor => String(flavor?.weight ?? '').trim() || groupMeta[flavor?.group]?.weight || ''

// "⚖️ 375 جرام لكل برطمان" for one product, "⚖️ 375 جرام للسبريد · ⚖️ 40 جرام للشيكولاتة بار"
// for mixed offers. Flavors with different weights are listed together.
export function weightNote(options, groups) {
  const parts = (groups || []).map(group => {
    const weights = [...new Set((options || []).filter(f => f.group === group).map(flavorWeight).filter(Boolean))]
    if (!weights.length) return ''
    const meta = groupMeta[group]
    const per = groups.length > 1 && meta?.product ? (meta.product.startsWith('ال') ? `لل${meta.product.slice(2)}` : `لـ${meta.product}`) : `لكل ${unitFor(group)}`
    return weights.length === 1 ? `⚖️ ${weights[0]} ${per}` : `⚖️ ${weights.join(' / ')} حسب النوع`
  }).filter(Boolean)
  return parts.join(' · ')
}

// Bundle selection: [components] where each component has its own quantity and
// how many flavors the customer should pick for it. Stored in offers.selection.
export function normalizeSelection(raw) {
  if (!raw || raw.mode !== 'components' || !Array.isArray(raw.items)) return null
  const seen = new Set()
  const items = raw.items.filter(item => item && typeof item === 'object').map((item, i) => {
    const qty = Math.max(1, Math.floor(Number(item.qty) || 1))
    const choose = Math.min(qty, Math.max(0, Math.floor(Number(item.choose) || 0)))
    const base = String(item.key || item.group || `item-${i + 1}`).trim() || `item-${i + 1}`
    let key = base
    for (let n = 2; seen.has(key); n += 1) key = `${base}-${n}`
    seen.add(key)
    const group = choose > 0 ? String(item.group || key).trim() || key : null
    return { key, label: String(item.label || base).trim() || base, qty, choose, group }
  })
  return items.length ? { version: 1, mode: 'components', items } : null
}

export function selectionGroups(selection) {
  return [...new Set((normalizeSelection(selection)?.items || []).filter(item => item.choose > 0).map(item => item.group))]
}

const explicitGroups = (raw) => Array.isArray(raw)
  ? [...new Set(raw.filter(x => x && typeof x === 'object' && typeof x.group === 'string' && x.group.trim()).map(x => x.group.trim()))]
  : []

// The spread landing has more than one product type (jars and choco bars).
// Stored flavor groups are the source of truth, so a custom slug still renders
// the right picker, weight and counters instead of always defaulting to jars.
export function spreadOfferType(slug, raw, fallback = 'spread') {
  const groups = explicitGroups(raw)
  const hasSpread = groups.includes('spread')
  const hasChocoBar = groups.includes('chocoBar')
  if (hasSpread && hasChocoBar) return 'mixed'
  if (hasChocoBar) return 'chocoBar'
  if (groups.includes('pasta')) return 'pasta'
  if (groups.includes('chocoKeto')) return 'chocoKeto'
  if (groups.includes('halawaBar')) return 'halawaBar'
  if (groups.includes('jam')) return 'jam'
  if (hasSpread) return 'spread'
  if (fallback !== 'spread') return fallback
  if (slug === 'spread-choco-bar') return 'mixed'
  if (slug === 'choco-bar') return 'chocoBar'
  return 'spread'
}

// Pages whose offers have an «offer type» (jars / choco bar / pasta / keto bar / halawa / jam / mixed) and the
// type a new or legacy offer starts with.
export const TYPED_SITES = { spread: 'spread', 'choco-bar': 'chocoBar', 'halawa-bar': 'halawaBar' }

export function flavorGroups(site, slug, selection, raw, shared = false) {
  if (normalizeSelection(selection)) return selectionGroups(selection)
  if (shared) {
    const groups = explicitGroups(raw)
    if (groups.length) return groups
  }
  if (site === 'cola') return ['cola']
  if (TYPED_SITES[site]) {
    const type = spreadOfferType(slug, raw, TYPED_SITES[site])
    return type === 'mixed' ? ['spread', 'chocoBar'] : [type]
  }
  return [slug === 'icecream' || slug === 'ketobar' ? slug : 'default']
}

export function defaultFlavorsForGroup(group) {
  const weight = groupMeta[group]?.weight
  return (catalog[group] || []).map(([id, name, active]) => ({ id, name, group, is_active: active !== false, ...(weight ? { weight } : {}) }))
}

export function defaultFlavors(site, slug, selection, raw, shared = false) {
  return flavorGroups(site, slug, selection, raw, shared).flatMap(defaultFlavorsForGroup)
}

export function groupLabel(group, selection) {
  const item = (normalizeSelection(selection)?.items || []).find(entry => entry.group === group)
  return item?.label || groupLabels[group] || group
}

export function normalizeFlavors(raw, site, slug, selection, shared = false) {
  const sel = normalizeSelection(selection)
  const groups = flavorGroups(site, slug, sel, raw, shared)
  const defaults = defaultFlavors(site, slug, sel, raw, shared)
  // Empty legacy cola/spread arrays used to mean the local product catalog.
  // Bundles start with no flavors; the editor seeds the groups it needs.
  const source = Array.isArray(raw) && raw.length ? raw : sel ? [] : site === 'ice-cream' ? [] : defaults
  return source.filter(x => x && (typeof x === 'string' || typeof x.name === 'string')).map((entry, i) => {
    const fl = typeof entry === 'string' ? { name: entry } : entry
    const match = defaults.find(d => (fl.group == null || fl.group === d.group) && (fl.id ? fl.id === d.id : fl.name === d.name))
    return { ...fl, id: fl.id || match?.id || `legacy-${i}-${fl.name}`, group: fl.group || match?.group || groups[0], is_active: fl.is_active !== false, name: fl.name.trim() }
  })
}

export function flavorData(raw, site, slug, local, selection, shared = false) {
  const sel = normalizeSelection(selection)
  const all = normalizeFlavors(raw, site, slug, sel, shared)
  const groups = flavorGroups(site, slug, sel, raw, shared)
  const defaults = defaultFlavors(site, slug, sel, raw, shared)
  const options = all.filter(f => f.is_active && f.name && groups.includes(f.group)).map(f => {
    const original = defaults.find(d => d.id === f.id && d.group === f.group)
    return { ...f, image: f.image || local?.flavorImages?.[original?.name] || local?.flavorImages?.[f.name] }
  })
  const components = sel ? sel.items.map(item => {
    const itemOptions = item.choose > 0 ? options.filter(f => f.group === item.group) : []
    // "distribute": the customer picks a flavor for EVERY piece (choose = qty, e.g. 30 cans
    // spread over 6 flavors, or 2 spreads that can be the same flavor) — counts, repeats allowed.
    const distribute = item.choose > 1 && item.choose === item.qty
    return {
      ...item,
      distribute,
      flavorOptions: itemOptions,
      flavors: itemOptions.map(f => f.name),
      available: item.choose === 0 || (distribute ? itemOptions.length > 0 : itemOptions.length >= item.choose),
    }
  }) : null
  const required = groups.filter(group => group !== 'default' || all.some(f => f.group === group))
  return {
    flavorGroups: groups,
    flavorOptions: options,
    flavors: options.map(f => f.name),
    flavorImages: Object.fromEntries(options.filter(f => f.image).map(f => [f.name, f.image])),
    flavorsAvailable: components ? components.every(c => c.available) : required.every(group => options.some(f => f.group === group)),
    components,
    selection: sel,
  }
}

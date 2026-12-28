import assert from 'node:assert/strict';
import { defaultFlavors, defaultFlavorsForGroup, flavorData, flavorGroups, groupLabel, normalizeFlavors, normalizeSelection, spreadOfferType } from '../src/flavorCatalog.js';

const legacy = flavorData([], 'cola', 'summer');
assert.deepEqual(legacy.flavors, ['كولا', 'أناناس', 'ليمون نعناع', 'برتقال', 'تفاح أخضر', 'توت مشكل']);
assert.equal(legacy.flavorsAvailable, true);
const hidden = defaultFlavors('cola', 'summer').map(f => ({ ...f, is_active: false }));
assert.deepEqual(flavorData(hidden, 'cola', 'summer').flavors, []);
assert.equal(flavorData(hidden, 'cola', 'summer').flavorsAvailable, false);

const mixed = defaultFlavors('spread', 'spread-choco-bar');
assert.equal(flavorData(mixed, 'spread', 'spread-choco-bar').flavorsAvailable, true);
// Removing every choco bar flavor turns the mixed slug into a jars offer (dashboard choice wins over the slug).
assert.deepEqual(flavorData(mixed.filter(f => f.group === 'spread'), 'spread', 'spread-choco-bar').flavorGroups, ['spread']);
assert.equal(flavorData(mixed.map(f => f.group === 'chocoBar' ? { ...f, is_active: false } : f), 'spread', 'spread-choco-bar').flavorsAvailable, false);
assert.equal(flavorData([], 'spread', 'two-jars').flavorOptions.length, 5);

// Custom slugs must follow the saved flavor groups, not the slug name.
const customBarFlavors = defaultFlavorsForGroup('chocoBar');
assert.equal(spreadOfferType('offer-custom', customBarFlavors), 'chocoBar');
assert.deepEqual(flavorGroups('spread', 'offer-custom', null, customBarFlavors), ['chocoBar']);
assert.deepEqual(flavorData(customBarFlavors, 'spread', 'offer-custom').flavorGroups, ['chocoBar']);
assert.equal(flavorData(customBarFlavors, 'spread', 'offer-custom').flavorOptions.length, 6);
assert.equal(flavorData(customBarFlavors, 'spread', 'offer-custom').flavorsAvailable, true);
assert.equal(spreadOfferType('offer-custom', defaultFlavorsForGroup('spread')), 'spread');
assert.equal(spreadOfferType('offer-custom', []), 'spread');

assert.equal(flavorData([], 'ice-cream', 'halawa').flavorsAvailable, true);
assert.equal(flavorData([], 'ice-cream', 'icecream').flavorsAvailable, false);
assert.equal(normalizeFlavors([{ name: 'فانيليا' }], 'ice-cream', 'icecream')[0].id, 'ice-0');
const renamed = { id: 'ice-0', name: 'فانيليا جديدة', group: 'icecream', is_active: true };
assert.equal(flavorData([renamed], 'ice-cream', 'icecream', { flavorImages: { فانيليا: '/new-build.webp' } }).flavorImages[renamed.name], '/new-build.webp');
assert.equal(flavorData([{ ...renamed, image: '/uploaded.webp' }], 'ice-cream', 'icecream', { flavorImages: { فانيليا: '/new-build.webp' } }).flavorImages[renamed.name], '/uploaded.webp');
assert.deepEqual(flavorData([{ name: 'جديد', id: 'new', group: 'cola' }, ...hidden], 'cola', 'summer').flavors, ['جديد']);
const bundle = { version: 1, mode: 'components', items: [
  { key: 'spread', label: 'سبريد', qty: 1, choose: 1, group: 'spread' },
  { key: 'halawa', label: 'حلاوة', qty: 1, choose: 0 },
  { key: 'moraba', label: 'مربي', qty: 1, choose: 0 },
] };
const normalized = normalizeSelection(bundle);
assert.deepEqual(normalized.items.map(i => [i.key, i.qty, i.choose, i.group]), [['spread', 1, 1, 'spread'], ['halawa', 1, 0, null], ['moraba', 1, 0, null]]);
assert.equal(normalizeSelection({ mode: 'components', items: [{ key: 'x', qty: 1, choose: 5 }] }).items[0].choose, 1);
assert.equal(normalizeSelection({ mode: 'components', items: [{ key: 'x' }, { key: 'x' }] }).items[1].key, 'x-2');
assert.equal(normalizeSelection(null), null);
assert.deepEqual(flavorGroups('spread', 'bundle-3', bundle), ['spread']);
assert.deepEqual(flavorGroups('spread', 'bundle-3', { mode: 'components', items: [{ key: 'halawa', qty: 1, choose: 0 }] }), []);
assert.equal(groupLabel('spread', bundle), 'سبريد');

const bundleFlavors = defaultFlavorsForGroup('spread');
const bundleData = flavorData(bundleFlavors, 'spread', 'bundle-3', null, bundle);
assert.equal(bundleData.flavorsAvailable, true);
assert.equal(flavorData([], 'spread', 'bundle-3', null, bundle).flavorsAvailable, false);
assert.equal(bundleData.components.length, 3);
assert.equal(bundleData.components[1].flavorOptions.length, 0);
assert.equal(bundleData.components[1].available, true);
assert.equal(bundleData.components[0].flavorOptions.length, 5);
assert.equal(bundleData.selection.mode, 'components');
assert.equal(flavorData(bundleFlavors.map(f => ({ ...f, is_active: false })), 'spread', 'bundle-3', null, bundle).flavorsAvailable, false);
assert.equal(flavorData([{ id: 'kids', group: 'spread', name: 'أطفال', is_active: true }], 'spread', 'bundle-3', null, { ...bundle, items: [{ key: 'spread', label: 'سبريد', qty: 2, choose: 2, group: 'spread' }] }).flavorsAvailable, false);
assert.deepEqual(defaultFlavors('spread', 'bundle-3', bundle).map(f => f.group), defaultFlavorsForGroup('spread').map(f => f.group));

const sharedColaFlavors = [{ id: 'cola', group: 'cola', name: 'كولا', is_active: true }];
assert.deepEqual(flavorData(sharedColaFlavors, 'spread', 'shared', null, null, true).flavors, ['كولا']);
assert.equal(flavorData(sharedColaFlavors, 'spread', 'shared', null, null, true).flavorsAvailable, true);
assert.equal(flavorData(sharedColaFlavors, 'spread', 'shared').flavorsAvailable, false);
console.log('Flavor contract checks passed: legacy data, hidden groups, stable IDs, image fallback, flavorless offers, bundle components and shared offers.');

// New bar landings: each page has its own single flavor group.
assert.deepEqual(flavorGroups('choco-bar', 'any-slug'), ['chocoBar']);
assert.equal(flavorData([], 'choco-bar', 'five-bars').flavorOptions.length, 6);
assert.deepEqual(flavorGroups('halawa-bar', 'any-slug'), ['halawaBar']);
assert.equal(flavorData([], 'halawa-bar', 'four-bars').flavorOptions.length, 5);
assert.equal(flavorData([], 'halawa-bar', 'four-bars').flavorsAvailable, true);

// Pasta offers on the spread page + dynamic weights.
assert.deepEqual(flavorGroups('spread', 'any', null, [{ group: 'pasta', name: 'قلم' }]), ['pasta']);
assert.equal(flavorData([], 'spread', 'any', null, null).flavorGroups[0], 'spread');

// Choco bar page: offers default to choco bar, but can be jars / pasta from the type selector.
assert.deepEqual(flavorGroups('choco-bar', 'five-bars', null, []), ['chocoBar']);
assert.deepEqual(flavorGroups('choco-bar', 'any', null, [{ group: 'pasta', name: 'قلم' }]), ['pasta']);
assert.deepEqual(flavorGroups('choco-bar', 'any', null, [{ group: 'spread', name: 'أطفال' }]), ['spread']);
assert.equal(spreadOfferType('choco-bar', [], 'chocoBar'), 'chocoBar');


// Keto bar on the choco-bar page: its own group, picked by the saved flavors.
const keto = defaultFlavorsForGroup('chocoKeto');
assert.deepEqual(keto.map(f => f.name), ['بندق', 'دابل شوكليت', 'شيكولاتة جوز هند', 'لوز']);
assert.equal(spreadOfferType('keto-4', keto, 'chocoBar'), 'chocoKeto');
assert.deepEqual(flavorGroups('choco-bar', 'keto-4', null, keto), ['chocoKeto']);
assert.equal(flavorData(keto, 'choco-bar', 'keto-4').flavorOptions.length, 4);
assert.equal(flavorData(keto, 'choco-bar', 'keto-4').flavorsAvailable, true);
assert.deepEqual(flavorGroups('choco-bar', 'five-bars', null, []), ['chocoBar']);
assert.equal(groupLabel('chocoKeto'), 'نكهات الكيتو بار');
assert.equal(groupLabel('halawaBar'), 'نكهات الحلاوة سبريد');
console.log('keto + halawa spread checks passed');

// Halawa page: offer type = halawa (spread) / jam / spread, chosen by the saved groups.
assert.deepEqual(flavorGroups('halawa-bar', 'four-bars', null, []), ['halawaBar']);
assert.deepEqual(flavorGroups('halawa-bar', 'four-bars', null, defaultFlavorsForGroup('halawaBar')), ['halawaBar']);
assert.deepEqual(flavorGroups('halawa-bar', 'jam-2', null, defaultFlavorsForGroup('jam')), ['jam']);
assert.deepEqual(flavorData(defaultFlavorsForGroup('jam'), 'halawa-bar', 'jam-2').flavors, ['فراولة']);
const halawaSpread = flavorData(defaultFlavorsForGroup('spread'), 'halawa-bar', 'spread-3');
assert.deepEqual(halawaSpread.flavorGroups, ['spread']);
assert.deepEqual(halawaSpread.flavors, ['أطفال', 'أوجينال', 'بروتين', 'فيجن', 'بريستيج']);
assert.equal(flavorData(defaultFlavorsForGroup('halawaBar'), 'halawa-bar', 'four-bars').flavorOptions.length, 5);
// Other pages unchanged
assert.deepEqual(flavorGroups('spread', 'two-jars', null, []), ['spread']);
assert.deepEqual(flavorGroups('choco-bar', 'five-bars', null, []), ['chocoBar']);
console.log('halawa / jam / spread type checks passed');

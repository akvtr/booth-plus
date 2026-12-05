import { afterEach, beforeEach, expect, it } from 'vitest';
import { fakeBrowser } from 'wxt/testing/fake-browser';
import { parseCard } from '@/src/booth/card';
import { createNgFilter } from '@/src/features/ngFilter';
import { ngRulesItem, settingsItem } from '@/src/storage/items';

function createCard(id: string, shop: string, name: string) {
  const li = document.createElement('li');
  li.className = 'item-card';
  Object.assign(li.dataset, { productId: id, productBrand: shop, productName: name });
  document.body.append(li);
  return parseCard(li)!;
}

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

beforeEach(() => fakeBrowser.reset());
afterEach(() => {
  document.body.innerHTML = '';
});

it('collapses matching cards and reacts to rule changes', async () => {
  await ngRulesItem.setValue({ shopSubdomains: ['bad'], keywords: [], tags: [] });
  await settingsItem.setValue({ ...(await settingsItem.getValue()), ngDisplayMode: 'collapse' });
  const filter = await createNgFilter();
  const badCard = createCard('1', 'bad', 'a');
  const goodCard = createCard('2', 'good', 'b');
  filter.handleCard(badCard);
  filter.handleCard(goodCard);

  expect(badCard.element.dataset.bpNg).toBe('collapse');
  expect(badCard.element.querySelector('.bp-ng-overlay')).not.toBeNull();
  expect(goodCard.element.dataset.bpNg).toBeUndefined();

  // Adding a shop from the card menu should immediately filter that card.
  filter.menuItems[0]!.onSelect(goodCard);
  await flush();
  await flush();
  expect(goodCard.element.dataset.bpNg).toBe('collapse');

  await settingsItem.setValue({ ...(await settingsItem.getValue()), ngDisplayMode: 'hide' });
  await flush();
  expect(badCard.element.dataset.bpNg).toBe('hide');
  expect(badCard.element.querySelector('.bp-ng-overlay')).toBeNull();
  filter.dispose();
});

it('reveal shows the card without removing the rule', async () => {
  await ngRulesItem.setValue({ shopSubdomains: ['bad'], keywords: [], tags: [] });
  await settingsItem.setValue({ ...(await settingsItem.getValue()), ngDisplayMode: 'collapse' });
  const filter = await createNgFilter();
  const card = createCard('1', 'bad', 'a');
  filter.handleCard(card);

  card.element.querySelector<HTMLButtonElement>('.bp-ng-overlay button')!.click();
  expect(card.element.dataset.bpNg).toBeUndefined();
  expect((await ngRulesItem.getValue()).shopSubdomains).toEqual(['bad']);
  filter.dispose();
});

it('does not apply the exempt shop rule but still applies keywords', async () => {
  await ngRulesItem.setValue({ shopSubdomains: ['Home'], keywords: ['ng'], tags: [] });
  const filter = await createNgFilter({ exemptShopSubdomain: 'home' });
  const ownItem = createCard('1', 'home', 'ok');
  const ownNgItem = createCard('2', 'home', 'ng item');
  filter.handleCard(ownItem);
  filter.handleCard(ownNgItem);
  expect(ownItem.element.dataset.bpNg).toBeUndefined();
  expect(ownNgItem.element.dataset.bpNg).toBe('hide');
  filter.dispose();
});

it('puts the dim effect on the frame', async () => {
  await ngRulesItem.setValue({ shopSubdomains: ['bad'], keywords: [], tags: [] });
  await settingsItem.setValue({ ...(await settingsItem.getValue()), ngDisplayMode: 'dim' });
  const filter = await createNgFilter();
  const card = createCard('1', 'bad', 'a');
  filter.handleCard(card);
  expect(card.frame.dataset.bpNgFrame).toBe('dim');
  filter.dispose();
});

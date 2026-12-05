import { afterEach, beforeEach, expect, it } from 'vitest';
import { fakeBrowser } from 'wxt/testing/fake-browser';
import { parseCard } from '@/src/booth/card';
import { createSaleGlow, isSaleItemName } from '@/src/features/saleGlow';
import { settingsItem } from '@/src/storage/items';

function createCard(id: number, name: string) {
  const li = document.createElement('li');
  li.className = 'item-card';
  li.dataset.productId = String(id);
  li.dataset.productName = name;
  li.innerHTML = '<div class="item-card__wrap"><div class="item-card__thumbnail"></div></div>';
  document.body.append(li);
  return parseCard(li)!;
}

const flush = async () => {
  for (let i = 0; i < 3; i++) await new Promise((resolve) => setTimeout(resolve, 0));
};

beforeEach(() => fakeBrowser.reset());
afterEach(() => {
  document.body.innerHTML = '';
});

it.each([
  '【ウィンターセール中‼】オリジナル3Dモデル「ネメシス」',
  '🎉27％OFFセール中✨オリジナル3Dモデル「セイラン」',
  'Outfit SALE中',
  'BLACK FRIDAY 50% off',
  '期間限定割引',
  '値下げしました',
])('treats %s as a sale', (name) => {
  expect(isSaleItemName(name)).toBe(true);
});

it.each(['Night_mode:OFF', 'セール終了しました', 'Wholesale pack', 'オリジナル3Dモデル'])(
  'does not treat %s as a sale',
  (name) => {
    expect(isSaleItemName(name)).toBe(false);
  },
);

it('glows sale items and follows the setting', async () => {
  const glow = await createSaleGlow();
  const sale = createCard(1, 'セール中 衣装');
  const regular = createCard(2, '衣装');
  glow.handleCard(sale);
  glow.handleCard(regular);
  expect(sale.thumbnail.classList.contains('bp-sale-glow')).toBe(true);
  expect(regular.thumbnail.classList.contains('bp-sale-glow')).toBe(false);

  await settingsItem.setValue({ ...(await settingsItem.getValue()), glowSaleItems: false });
  await flush();
  expect(sale.thumbnail.classList.contains('bp-sale-glow')).toBe(false);
  glow.dispose();
});

it('glows the whole card on shop pages, where picture and text form one card', async () => {
  const li = document.createElement('li');
  li.className = 'js-mount-point-shop-item-card contents';
  li.dataset.item = JSON.stringify({ id: 3, name: '200JPY Blackfriday Sale ~12/05' });
  li.innerHTML = '<div class="item"><div class="thumb"></div><div class="item-head"></div></div>';
  document.body.append(li);
  const card = parseCard(li)!;
  const glow = await createSaleGlow();
  glow.handleCard(card);
  expect(card.frame.classList.contains('bp-sale-glow')).toBe(true);
  expect(card.thumbnail.classList.contains('bp-sale-glow')).toBe(false);
  glow.dispose();
});

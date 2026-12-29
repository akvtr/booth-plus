import { afterEach, beforeEach, expect, it } from 'vitest';
import { fakeBrowser } from 'wxt/testing/fake-browser';
import { parseCard } from '@/src/booth/card';
import { createSaleLabels } from '@/src/features/saleLabel';
import { parseSaleInformation } from '@/src/features/saleLabel/saleInformation';
import { settingsItem } from '@/src/storage/items';
import { updateSettings } from '@/src/storage/settings';

function createCard(id: number, name: string, priceHtml = '<div class="price">¥ 1,200~</div>') {
  const li = document.createElement('li');
  li.className = 'item-card';
  li.dataset.productId = String(id);
  li.dataset.productName = name;
  li.innerHTML = `<div class="item-card__wrap"><div class="item-card__thumbnail"></div>
    <div class="flex">${priceHtml}<div class="l-item-card-favorite"></div></div></div>`;
  document.body.append(li);
  return parseCard(li)!;
}

const labelTexts = () => [...document.querySelectorAll('.bp-sale-label')].map((label) => label.textContent);
const flush = async () => {
  for (let i = 0; i < 3; i++) await new Promise((resolve) => setTimeout(resolve, 0));
};

beforeEach(() => fakeBrowser.reset());
afterEach(() => {
  document.body.innerHTML = '';
});

it.each([
  ['【30%OFF】ワンピース', 30],
  ['27％offセール中！', 27],
  ['🎉２７％ＯＦＦセール中✨', 27],
  ['BLACK FRIDAY 50% off', 50],
  ['1/5まで Xmas&新年セール30%off sale', 30],
  ['30%割引', 30],
  ['【30%OFF】衣装 30％OFF', 30],
  ['30%OFF~1/5まで', 30],
  ['【〜1/3 30%OFF】', 30],
  ['100%OFF', 100],
  ['30%OFFセール終了まで3日', 30],
  ['【3体セット】30%OFF', 30],
])('reads the percentage in %s', (name, percentage) => {
  expect(parseSaleInformation(name)).toEqual({ type: 'percentage', percentage });
});

it.each([
  ['【1000円OFF】プラム', 1000],
  ['【1/4まで❄️1,000円 OFF】プラム', 1000],
  ['５００円割引', 500],
  ['1,234,000円OFF', 1234000],
])('reads the amount in %s', (name, yen) => {
  expect(parseSaleInformation(name)).toEqual({ type: 'amount', yen });
});

it.each([
  '【期間限定SALE】衣装',
  '【ウィンターセール中‼】オリジナル3Dモデル「ネメシス」',
  '値下げしました',
  '期間限定割引',
  '200JPY Blackfriday Sale ~12/05',
  '最大50%OFF',
  'Up to 50% OFF',
  '〜50%OFF',
  '10〜50%OFF',
  '10-50%OFF',
  '30%OFF〜',
  '20%OFF / 30%OFF',
  '20%/30%OFF',
  '30%OFF 500円OFF',
  '2点以上で30%OFF',
  '2着目30%OFF',
  '2点購入で30%OFF',
  '30%OFF(2点以上購入)',
  '5,000円以上のご購入で500円OFF',
  '【最大】50%OFF',
  '最大なんと50%OFF',
  '500,1000円OFF',
  '10,20%OFF',
  'セール終了間近',
  '【30%OFF】夏セール終了 冬セール中',
  '12.5%OFF',
  '0%OFF',
  '150%OFF',
])('gives no definite discount for %s', (name) => {
  expect(parseSaleInformation(name)).toEqual({ type: 'sale' });
});

it.each([
  'Night_mode:OFF',
  'セール終了しました',
  'セールは終了しました',
  '30%OFFセール終了',
  '【30%OFF】セール終了',
  '【30%OFF】ウィンターセール終了',
  '【セール終了】30%OFF',
  '30%OFF終了',
  '30%OFFSALE終了',
  '30%割引セール終了',
  'Wholesale pack',
  'オリジナル3Dモデル',
])(
  'does not treat %s as a sale',
  (name) => {
    expect(parseSaleInformation(name)).toBeNull();
  },
);

it('puts a label right after the price of sale items only', async () => {
  const labels = await createSaleLabels();
  const sale = createCard(1, '【30%OFF】衣装');
  labels.handleCard(sale);
  labels.handleCard(createCard(2, '衣装'));
  labels.handleCard(createCard(3, '【1000円OFF】プラム'));
  labels.handleCard(createCard(4, 'セール中 衣装', ''));
  expect(labelTexts()).toEqual(['30% OFF', '1,000円 OFF']);
  expect(sale.priceElement!.nextElementSibling!.className).toBe('bp-sale-label');
  expect(sale.priceElement!.textContent).toBe('¥ 1,200~');
  labels.dispose();
  expect(labelTexts()).toEqual([]);
});

it('follows the setting without duplicating labels', async () => {
  const labels = await createSaleLabels();
  labels.handleCard(createCard(1, 'セール中 衣装'));
  await updateSettings(() => ({ dimSeenItems: true }));
  await flush();
  expect(labelTexts()).toEqual(['SALE']);

  await updateSettings(() => ({ showSaleLabels: false }));
  await flush();
  expect(labelTexts()).toEqual([]);
  labels.handleCard(createCard(2, '30%OFF'));
  expect(labelTexts()).toEqual([]);

  await settingsItem.setValue({ ...(await settingsItem.getValue()), showSaleLabels: true });
  await flush();
  expect(labelTexts()).toEqual(['SALE', '30% OFF']);
  labels.dispose();
});

import { afterEach, expect, it, vi } from 'vitest';
import { parseCard, type ItemCard } from '@/src/booth/card';
import { attachCardMenu, type CardMenuItem } from '@/src/ui/cardMenu';

function createCard(id: number): ItemCard {
  const li = document.createElement('li');
  li.className = 'item-card';
  li.dataset.productId = String(id);
  li.innerHTML = `<div class="item-card__wrap"><a class="item-card__thumbnail" href="/items/${id}"></a></div>`;
  document.body.append(li);
  return parseCard(li)!;
}

const menuButton = (card: ItemCard) => card.thumbnail.querySelector<HTMLButtonElement>('.bp-card-menu-button')!;
const openMenus = () => document.querySelectorAll('.bp-card-menu');

afterEach(() => {
  // Closes any menu left open, since the open menu is shared across cards.
  document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
  document.body.innerHTML = '';
});

function attach(card: ItemCard, onSelect = vi.fn()): void {
  const items: CardMenuItem[] = [{ label: (target) => `Exclude ${target.id}`, onSelect }];
  attachCardMenu(card, items);
}

it('opens a menu of the card\'s actions without following the thumbnail link', () => {
  const card = createCard(1);
  attach(card);
  const click = new MouseEvent('click', { bubbles: true, cancelable: true });
  menuButton(card).dispatchEvent(click);

  expect(click.defaultPrevented).toBe(true);
  expect(menuButton(card).getAttribute('aria-expanded')).toBe('true');
  expect([...openMenus()].map((menu) => menu.textContent)).toEqual(['Exclude 1']);
});

it('runs the chosen action for its card and closes the menu', () => {
  const card = createCard(1);
  const onSelect = vi.fn();
  attach(card, onSelect);
  menuButton(card).click();

  document.querySelector<HTMLButtonElement>('.bp-card-menu__item')!.click();
  expect(onSelect).toHaveBeenCalledWith(card);
  expect(openMenus()).toHaveLength(0);
  expect(menuButton(card).getAttribute('aria-expanded')).toBe('false');
});

it('closes with Escape, a click elsewhere, or its own button again', () => {
  const card = createCard(1);
  attach(card);

  menuButton(card).click();
  document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
  expect(openMenus()).toHaveLength(0);

  menuButton(card).click();
  document.body.click();
  expect(openMenus()).toHaveLength(0);

  menuButton(card).click();
  menuButton(card).click();
  expect(openMenus()).toHaveLength(0);
  expect(menuButton(card).getAttribute('aria-expanded')).toBe('false');
});

it('keeps one menu open at a time across cards', () => {
  const first = createCard(1);
  const second = createCard(2);
  attach(first);
  attach(second);

  menuButton(first).click();
  menuButton(second).click();
  expect([...openMenus()].map((menu) => menu.textContent)).toEqual(['Exclude 2']);
  expect(menuButton(first).getAttribute('aria-expanded')).toBe('false');
});

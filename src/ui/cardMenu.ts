import type { ItemCard } from '@/src/booth/card';
import { createBrandMark } from './brandMark';
import { MESSAGES } from './messages';
import './cardMenu.css';

export interface CardMenuItem {
  label: (card: ItemCard) => string;
  onSelect: (card: ItemCard) => void;
}

let openMenu: { menu: HTMLElement; button: HTMLElement } | null = null;

function closeOpenMenu(): void {
  if (!openMenu) return;
  openMenu.menu.remove();
  openMenu.button.setAttribute('aria-expanded', 'false');
  openMenu = null;
}

let globalListenersInstalled = false;

function installGlobalListeners(): void {
  if (globalListenersInstalled) return;
  globalListenersInstalled = true;
  document.addEventListener('click', (event) => {
    if (openMenu && !openMenu.menu.contains(event.target as Node)) closeOpenMenu();
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') closeOpenMenu();
  });
}

function buildMenu(card: ItemCard, items: readonly CardMenuItem[]): HTMLElement {
  const menu = document.createElement('ul');
  menu.className = 'bp-card-menu';
  menu.setAttribute('role', 'menu');
  for (const item of items) {
    const entry = document.createElement('li');
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'bp-card-menu__item';
    button.setAttribute('role', 'menuitem');
    button.textContent = item.label(card);
    button.addEventListener('click', (event) => {
      event.stopPropagation();
      closeOpenMenu();
      item.onSelect(card);
    });
    entry.append(button);
    menu.append(entry);
  }
  return menu;
}

/** Adds a hover "B+" icon button to the card that opens a menu of extension actions. */
export function attachCardMenu(card: ItemCard, items: readonly CardMenuItem[]): void {
  installGlobalListeners();
  // Anchor to the thumbnail: card roots can include grid gutters, which offsets the button.
  const host = card.thumbnail;
  host.classList.add('bp-card-menu-anchor');
  card.element.classList.add('bp-card');

  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'bp-card-menu-button';
  button.setAttribute('aria-label', MESSAGES.cardMenuLabel);
  button.setAttribute('aria-haspopup', 'menu');
  button.setAttribute('aria-expanded', 'false');
  button.append(createBrandMark());

  button.addEventListener('click', (event) => {
    // Keep BOOTH's card click/tracking handlers from firing.
    event.preventDefault();
    event.stopPropagation();
    const wasOpenHere = openMenu?.button === button;
    closeOpenMenu();
    if (wasOpenHere) return;
    const menu = buildMenu(card, items);
    host.append(menu);
    button.setAttribute('aria-expanded', 'true');
    openMenu = { menu, button };
  });

  host.append(button);
}

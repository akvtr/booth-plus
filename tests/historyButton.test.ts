import { afterEach, expect, it } from 'vitest';
import { mountHistoryButton } from '@/src/features/historyButton';

// Lets the mutation observer react first, then the frame it schedules the placement in run.
const afterReplacement = async () => {
  await new Promise((resolve) => setTimeout(resolve, 0));
  await new Promise((resolve) => requestAnimationFrame(() => resolve(undefined)));
};

// The header's icon row as observed on 2026-12-05, trimmed to what the button is placed by.
function renderHeaderIcons(): HTMLAnchorElement {
  const row = document.createElement('div');
  row.innerHTML = '<div class="notifications"></div><a href="https://accounts.booth.pm/wish_lists"></a>';
  document.body.append(row);
  return row.querySelector('a')!;
}

const historyLink = () =>
  document.querySelector('booth-plus-history-button')?.shadowRoot?.querySelector<HTMLAnchorElement>('a');

let unmount: () => void = () => {};

afterEach(() => {
  unmount();
  document.body.innerHTML = '';
});

it('places a link to the history page left of the heart icon', () => {
  const wishListLink = renderHeaderIcons();
  unmount = mountHistoryButton();

  expect(wishListLink.previousElementSibling?.tagName).toBe('BOOTH-PLUS-HISTORY-BUTTON');
  expect(historyLink()?.href).toBe('https://booth.pm/history');
  expect(historyLink()?.getAttribute('aria-label')).toBe('閲覧履歴');
});

it('adds nothing where the header icons are missing, and appears once they render', async () => {
  unmount = mountHistoryButton();
  expect(document.querySelector('booth-plus-history-button')?.isConnected ?? false).toBe(false);

  const wishListLink = renderHeaderIcons();
  await afterReplacement();
  expect(wishListLink.previousElementSibling?.tagName).toBe('BOOTH-PLUS-HISTORY-BUTTON');
});

it('comes back when the header is re-rendered without it', async () => {
  renderHeaderIcons();
  unmount = mountHistoryButton();
  document.body.innerHTML = '';

  const wishListLink = renderHeaderIcons();
  await afterReplacement();
  expect(wishListLink.previousElementSibling?.tagName).toBe('BOOTH-PLUS-HISTORY-BUTTON');
});

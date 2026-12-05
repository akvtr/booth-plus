import { afterEach, expect, it } from 'vitest';
import { MARKET_LIST_PAGE } from '@/src/booth/selectors';
import { mountSidePanel } from '@/src/features/quickPreview/sidePanel';
import { startWideLayout } from '@/src/features/wideLayout';

// Markup of a search page as observed on 2026-12-05, trimmed to what the selectors use.
function renderSearchPage(): void {
  document.body.innerHTML = `
    <main>
      <div class="flex justify-center gap-24">
        <div class="w-[176px] hidden screen5:block my-16" id="sidebar"></div>
        <div id="results">
          <div class="container">
            <div class="l-row l-market-grid">
              <div class="l-col market-items"><div><ul class="l-cards-5cols"><li class="item-card"></li></ul></div></div>
            </div>
          </div>
        </div>
      </div>
    </main>`;
}

let stop: () => void = () => {};

afterEach(() => {
  stop();
  document.body.innerHTML = '';
});

it('finds the layout and its results column by structure', () => {
  renderSearchPage();
  const layout = document.querySelector<HTMLElement>(MARKET_LIST_PAGE.layout)!;
  expect(layout.className).toBe('flex justify-center gap-24');
  expect([...layout.children].filter((child) => child.matches(MARKET_LIST_PAGE.filterSidebar)).map((child) => child.id)).toEqual(['sidebar']);
  expect([...layout.children].filter((child) => child.matches(MARKET_LIST_PAGE.resultsColumn)).map((child) => child.id)).toEqual(['results']);
});

it('adds its rules until stopped', () => {
  stop = startWideLayout();
  expect(document.documentElement.querySelector(':scope > style')!.textContent).toContain(MARKET_LIST_PAGE.cardList);
  stop();
  expect(document.documentElement.querySelector(':scope > style')).toBeNull();
});

it('mounts the preview panel in the layout and removes it on dispose', () => {
  renderSearchPage();
  const layout = document.querySelector<HTMLElement>(MARKET_LIST_PAGE.layout)!;
  const panel = mountSidePanel(layout);
  expect(layout.lastElementChild!.tagName).toBe('BOOTH-PLUS-PREVIEW-PANEL');
  expect(panel.body.textContent).toContain('Space');
  panel.dispose();
  expect(layout.querySelector('booth-plus-preview-panel')).toBeNull();
});

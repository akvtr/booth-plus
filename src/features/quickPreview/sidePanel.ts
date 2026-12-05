import { PREVIEW_PANEL_TAG } from '@/src/features/wideLayout';
import { MESSAGES } from '@/src/ui/messages';
import previewStyles from './quickPreview.css?inline';
import panelStyles from './sidePanel.css?inline';

export interface SidePanel {
  // Where the preview content goes.
  body: HTMLElement;
  // false while the window is too narrow for the panel; previews then open as a dialog.
  isShown(): boolean;
  dispose(): void;
}

/** Mounts the preview panel in the slot the wide layout keeps on the right of a list page. */
export function mountSidePanel(layout: HTMLElement): SidePanel {
  const host = document.createElement(PREVIEW_PANEL_TAG);
  const shadow = host.attachShadow({ mode: 'open' });
  const style = document.createElement('style');
  style.textContent = previewStyles + panelStyles;
  const panel = document.createElement('div');
  panel.className = 'panel';
  panel.setAttribute('role', 'region');
  panel.setAttribute('aria-label', MESSAGES.previewPanelLabel);
  const body = document.createElement('div');
  body.className = 'body';
  const hint = document.createElement('p');
  hint.className = 'message';
  hint.textContent = MESSAGES.previewPanelHint;
  body.append(hint);
  panel.append(body);
  shadow.append(style, panel);
  layout.append(host);

  return {
    body,
    // The wide layout's media queries decide, so the breakpoint lives in one place.
    isShown: () => host.isConnected && getComputedStyle(host).display !== 'none',
    dispose: () => host.remove(),
  };
}

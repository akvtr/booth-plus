/** Creates an element with the given properties and children. */
export function element<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  properties: Partial<HTMLElementTagNameMap[K]> = {},
  children: (Node | string)[] = [],
): HTMLElementTagNameMap[K] {
  const created = Object.assign(document.createElement(tag), properties);
  created.append(...children);
  return created;
}

/**
 * Calls place now, and again whenever the page changes while isPlaced() is false, at most once per
 * frame. BOOTH renders its header with React, which can mount after us or re-render without our element.
 * Returns a function that stops watching the page.
 */
export function keepPlaced(place: () => void, isPlaced: () => boolean): () => void {
  place();
  let placeScheduled = false;
  const observer = new MutationObserver(() => {
    if (isPlaced() || placeScheduled) return;
    placeScheduled = true;
    requestAnimationFrame(() => {
      placeScheduled = false;
      place();
    });
  });
  observer.observe(document.body, { childList: true, subtree: true });
  return () => observer.disconnect();
}

const SVG_NAMESPACE = 'http://www.w3.org/2000/svg';

/** Creates a decorative SVG icon from path definitions; the control around it carries the accessible name. */
export function svgIcon(viewBox: string, pathDefinitions: readonly string[], className?: string): SVGSVGElement {
  const svg = document.createElementNS(SVG_NAMESPACE, 'svg');
  if (className !== undefined) svg.setAttribute('class', className);
  svg.setAttribute('viewBox', viewBox);
  svg.setAttribute('aria-hidden', 'true');
  for (const definition of pathDefinitions) {
    const path = document.createElementNS(SVG_NAMESPACE, 'path');
    path.setAttribute('d', definition);
    svg.append(path);
  }
  return svg;
}

/** Creates a custom element whose open shadow root starts with the given styles, keeping them apart from the page's. */
export function createShadowHost(tag: string, styles: string): { host: HTMLElement; shadow: ShadowRoot } {
  const host = document.createElement(tag);
  const shadow = host.attachShadow({ mode: 'open' });
  shadow.append(element('style', { textContent: styles }));
  return { host, shadow };
}

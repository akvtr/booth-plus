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

/** Creates a custom element whose open shadow root starts with the given styles, keeping them apart from the page's. */
export function createShadowHost(tag: string, styles: string): { host: HTMLElement; shadow: ShadowRoot } {
  const host = document.createElement(tag);
  const shadow = host.attachShadow({ mode: 'open' });
  shadow.append(element('style', { textContent: styles }));
  return { host, shadow };
}

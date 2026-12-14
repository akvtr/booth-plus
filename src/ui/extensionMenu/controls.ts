import { element } from '@/src/ui/dom';

export function linkButton(label: string, onClick: () => void): HTMLButtonElement {
  const button = element('button', { type: 'button', className: 'link-button', textContent: label });
  button.addEventListener('click', onClick);
  return button;
}

export function externalLink(properties: Partial<HTMLAnchorElement>): HTMLAnchorElement {
  return element('a', { target: '_blank', rel: 'noopener', ...properties });
}

export function checkbox(label: string, checked: boolean, onChange: (checked: boolean) => void): HTMLLabelElement {
  const input = element('input', { type: 'checkbox', checked });
  input.addEventListener('change', () => onChange(input.checked));
  return element('label', { className: 'checkbox' }, [input, label]);
}

/** One button per option, with the selected one pressed. */
export function optionButtons<T extends string>(
  options: readonly T[],
  selected: T,
  labels: Readonly<Record<T, string>>,
  onSelect: (option: T) => void,
): HTMLButtonElement[] {
  return options.map((option) => {
    const button = element('button', { type: 'button', textContent: labels[option] });
    button.setAttribute('aria-pressed', String(option === selected));
    button.addEventListener('click', () => onSelect(option));
    return button;
  });
}

/** The error in a list to spread among a section's children; empty when there is none. */
export function errorMessage(text: string): HTMLElement[] {
  return text ? [element('p', { className: 'error', textContent: text })] : [];
}

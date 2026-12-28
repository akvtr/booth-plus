import { MESSAGES } from '@/src/ui/messages';

export interface Bar {
  label: string;
  value: number;
}

export interface BarChartOptions {
  selectedIndex?: number;
  // Makes every bar a button; the chart is static without it.
  onSelect?: (index: number) => void;
}

/**
 * Renders a single-series bar chart into an element styled by purchaseTotalPanel.css.
 * Each bar names its amount in a tooltip on hover or focus and in its accessible name.
 * A focused bar keeps the focus when the chart is rendered again.
 */
export function renderBarChart(container: HTMLElement, bars: readonly Bar[], options: BarChartOptions = {}): void {
  const maxValue = Math.max(0, ...bars.map((bar) => bar.value));
  const plot = document.createElement('div');
  plot.className = 'plot';
  plot.classList.toggle('has-selection', options.selectedIndex !== undefined);
  const tooltip = document.createElement('div');
  tooltip.className = 'tooltip';
  tooltip.hidden = true;

  bars.forEach((bar, index) => {
    const column = document.createElement(options.onSelect ? 'button' : 'div');
    column.className = 'column';
    const valueText = MESSAGES.chartBarValue(bar.label, bar.value);
    column.setAttribute('aria-label', valueText);
    if (options.onSelect) {
      (column as HTMLButtonElement).type = 'button';
      column.setAttribute('aria-pressed', String(index === options.selectedIndex));
      column.addEventListener('click', () => options.onSelect!(index));
    } else {
      column.tabIndex = 0;
    }

    const track = document.createElement('span');
    track.className = 'track';
    if (bar.value > 0) {
      const fill = document.createElement('span');
      fill.className = 'bar-fill';
      fill.style.height = `${(bar.value / maxValue) * 100}%`;
      track.append(fill);
    }
    const label = document.createElement('span');
    label.className = 'label';
    label.textContent = bar.label;
    column.append(track, label);

    const showTooltip = () => {
      tooltip.textContent = valueText;
      tooltip.hidden = false;
      tooltip.style.left = `${column.offsetLeft + column.offsetWidth / 2}px`;
    };
    column.addEventListener('pointerenter', showTooltip);
    column.addEventListener('focus', showTooltip);
    column.addEventListener('pointerleave', () => (tooltip.hidden = true));
    column.addEventListener('blur', () => (tooltip.hidden = true));
    plot.append(column);
  });

  plot.append(tooltip);
  const { activeElement } = container.getRootNode() as Document | ShadowRoot;
  const focusedIndex = [...container.querySelectorAll('.column')].findIndex((column) => column === activeElement);
  container.replaceChildren(plot);
  if (focusedIndex >= 0) plot.querySelectorAll<HTMLElement>('.column')[focusedIndex]?.focus({ preventScroll: true });
}

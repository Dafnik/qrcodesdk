import {type JSX, render} from '@solidjs/web';
import {flush} from 'solid-js';

const mounted: (() => void)[] = [];

/**
 * Renders `code` into a new container in the document and flushes its effects, so image and
 * canvas output is already appended when this returns. `cleanup` disposes every mounted root.
 */
export function mount(code: () => JSX.Element): HTMLDivElement {
  const container = document.createElement('div');
  document.body.append(container);
  const dispose = render(code, container);
  mounted.push(() => {
    dispose();
    container.remove();
  });
  flush();
  return container;
}

export function cleanup(): void {
  for (const dispose of mounted.splice(0)) dispose();
}

export function renderedElement<TElement extends Element>(
  container: ParentNode,
  selector: string,
): TElement {
  const element = container.querySelector(selector);

  if (!element) {
    throw new Error(`Expected ${selector} to be rendered`);
  }

  return element as TElement;
}

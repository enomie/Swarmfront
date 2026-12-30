/** The few things the interface does with elements. */

/** a new element at the end of `parent` */
export const addElement = <K extends keyof HTMLElementTagNameMap>(
  parent: HTMLElement, name: K, className = '', text = '',
): HTMLElementTagNameMap[K] => {
  const node = document.createElement(name);
  if (className) node.className = className;
  node.textContent = text;
  parent.append(node);
  return node;
};

/** the name of a control, for screen readers and as its tooltip */
export const label = (node: HTMLElement, text: string): void => {
  node.setAttribute('aria-label', text);
  node.title = text;
};

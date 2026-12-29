import closeIcon from '../icons/x.svg?raw';
import { onLocaleChange, t, type TextKey } from './i18n';
import { PAGES, type PageId } from './pages';

/** what a page can do: key and action pairs, and plain tips */
export interface MenuContent {
  /** the page the menu is on */
  page: PageId;
  controls: { title: TextKey; rows: [TextKey, TextKey][] }[];
  tips: TextKey[];
}

const add = <K extends keyof HTMLElementTagNameMap>(parent: HTMLElement, name: K, text = ''): HTMLElementTagNameMap[K] => {
  const node = document.createElement(name);
  node.textContent = text;
  parent.append(node);
  return node;
};

export function createMenu({ page, controls, tips }: MenuContent) {
  const panel = add(document.body, 'section');
  panel.className = 'menu';
  panel.hidden = true;

  const close = (): void => void (panel.hidden = true);

  onLocaleChange(() => {
    panel.replaceChildren();
    panel.setAttribute('aria-label', t('toolbar.menu'));
    const button = add(panel, 'button');
    button.type = 'button';
    button.className = 'toolbar-button menu-close';
    button.innerHTML = closeIcon;
    button.setAttribute('aria-label', t('menu.close'));
    button.title = t('menu.close');
    button.addEventListener('click', close);
    add(panel, 'h2', t('menu.pages'));
    const nav = add(panel, 'nav');
    for (const { id, href, label } of PAGES) {
      const link = add(nav, 'a', t(label));
      link.href = href;
      if (id === page) link.setAttribute('aria-current', 'page');
    }
    add(panel, 'h2', t('menu.controls'));
    for (const { title, rows } of controls) {
      add(panel, 'h3', t(title));
      const list = add(panel, 'dl');
      for (const [key, action] of rows) {
        add(list, 'dt', t(key));
        add(list, 'dd', t(action));
      }
    }
    add(panel, 'h2', t('menu.tips'));
    const list = add(panel, 'ul');
    for (const tip of tips) add(list, 'li', t(tip));
  });

  window.addEventListener('keydown', (event) => {
    if (event.code === 'Escape') close();
  });

  return {
    toggle(): void {
      panel.hidden = !panel.hidden;
    },
    isOpen: (): boolean => !panel.hidden,
  };
}

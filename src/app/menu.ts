import closeIcon from '../icons/x.svg?raw';
import { addElement, label } from './dom';
import { onLocaleChange, t, type TextKey } from './i18n';

/** what the menu lists: key and action pairs, and plain tips */
export interface MenuContent {
  controls: { title: TextKey; rows: [TextKey, TextKey][] }[];
  tips: TextKey[];
}

export function createMenu({ controls, tips }: MenuContent) {
  const panel = addElement(document.body, 'section', 'menu');
  panel.hidden = true;

  const close = (): void => void (panel.hidden = true);

  onLocaleChange(() => {
    panel.replaceChildren();
    panel.setAttribute('aria-label', t('toolbar.menu'));
    const button = addElement(panel, 'button', 'toolbar-button menu-close');
    button.type = 'button';
    button.innerHTML = closeIcon;
    label(button, t('menu.close'));
    button.addEventListener('click', close);
    addElement(panel, 'h2', '', t('menu.controls'));
    for (const { title, rows } of controls) {
      addElement(panel, 'h3', '', t(title));
      const list = addElement(panel, 'dl');
      for (const [key, action] of rows) {
        addElement(list, 'dt', '', t(key));
        addElement(list, 'dd', '', t(action));
      }
    }
    addElement(panel, 'h2', '', t('menu.tips'));
    const list = addElement(panel, 'ul');
    for (const tip of tips) addElement(list, 'li', '', t(tip));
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

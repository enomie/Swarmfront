import closeIcon from '../icons/x.svg?raw';
import { onLocaleChange, t, type TextKey } from './i18n';

/** key and action pairs, and plain tips */
const CONTROLS: { title: TextKey; rows: [TextKey, TextKey][] }[] = [
  {
    title: 'menu.on-foot',
    rows: [
      ['key.click', 'action.look'],
      ['key.wasd', 'action.walk'],
      ['key.space', 'action.jump'],
      ['key.shift', 'action.run'],
      ['key.left-button', 'action.fire'],
      ['key.right-button', 'action.aim'],
      ['key.weapons', 'action.weapon'],
      ['key.reload', 'action.reload'],
      ['key.lamp', 'action.lamp'],
      ['key.fly', 'action.fly'],
      ['key.escape', 'action.free-mouse'],
    ],
  },
  {
    title: 'menu.flying',
    rows: [
      ['key.wasd', 'action.fly-move'],
      ['key.up-down', 'action.up-down'],
      ['key.shift', 'action.faster'],
      ['key.fly', 'action.land'],
    ],
  },
];
const TIPS: TextKey[] = ['tip.mouse', 'tip.jetpack', 'tip.fall', 'tip.lamp'];

const add = <K extends keyof HTMLElementTagNameMap>(parent: HTMLElement, name: K, text = ''): HTMLElementTagNameMap[K] => {
  const node = document.createElement(name);
  node.textContent = text;
  parent.append(node);
  return node;
};

export function createMenu() {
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
    add(panel, 'h2', t('menu.controls'));
    for (const { title, rows } of CONTROLS) {
      add(panel, 'h3', t(title));
      const list = add(panel, 'dl');
      for (const [key, action] of rows) {
        add(list, 'dt', t(key));
        add(list, 'dd', t(action));
      }
    }
    add(panel, 'h2', t('menu.tips'));
    const tips = add(panel, 'ul');
    for (const tip of TIPS) add(tips, 'li', t(tip));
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

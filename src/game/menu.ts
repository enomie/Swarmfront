import type { MenuContent } from '../app/menu';

export const MENU: MenuContent = {
  page: 'game',
  controls: [{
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
      ['key.view-above', 'action.view-above'],
      ['key.escape', 'action.free-mouse'],
    ],
  }],
  tips: ['tip.mouse', 'tip.jetpack', 'tip.fall', 'tip.lamp'],
};

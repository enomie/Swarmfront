import { addElement } from '../app/dom';
import { onLocaleChange, t } from '../app/i18n';
import ammunitionIcon from '../icons/ammunition.svg?raw';
import jetpackIcon from '../icons/jetpack.svg?raw';
import lampOffIcon from '../icons/lamp-off.svg?raw';
import lampIcon from '../icons/lamp.svg?raw';
import launcherIcon from '../icons/launcher.svg?raw';
import pistolIcon from '../icons/pistol.svg?raw';
import rifleIcon from '../icons/rifle.svg?raw';
import { WEAPONS, type WeaponId } from '../shared/config';
import type { Jetpack } from '../player/jetpack';
import { WEAPON_IDS, type Arsenal } from '../weapon/arsenal';
import { isOutOfAmmo } from '../weapon/magazines';
import './hud.css';

const LOW = 0.2;
const WEAPON_ICONS: Record<WeaponId, string> = { pistol: pistolIcon, rifle: rifleIcon, launcher: launcherIcon };

const element = (parent: HTMLElement, className: string): HTMLElement => addElement(parent, 'div', className);

/** an icon with its translated name for screen readers */
const icon = (parent: HTMLElement, svg: string): HTMLElement => {
  const node = element(parent, 'hud-icon');
  node.innerHTML = svg;
  node.setAttribute('role', 'img');
  return node;
};

/** writing the same text again would still replace the node and lay the page out anew */
const setText = (node: HTMLElement, text: string): void => {
  if (node.textContent !== text) node.textContent = text;
};

/** Helmet visor: crosshair, reload progress and the panels for lamp, jetpack, weapon selection and ammunition. */
export function createHud() {
  const root = element(document.body, 'hud');
  element(root, 'hud-visor');
  element(root, 'hud-center');
  const crosshair = element(root, 'hud-crosshair');
  const guide = element(root, 'hud-guide');
  const ring = element(root, 'hud-reload');
  const warning = element(root, 'hud-warning');
  // below the toolbar
  const lampPanel = element(root, 'hud-panel hud-lamp');
  const lampImage = icon(lampPanel, lampIcon);
  let isLampShownOn = true;
  const nameLamp = (): void => lampImage.setAttribute('aria-label', t(isLampShownOn ? 'hud.lamp-on' : 'hud.lamp-off'));
  // left to right, as they sit at the bottom of the visor
  const dock = element(root, 'hud-dock');
  const jet = element(dock, 'hud-panel hud-jetpack');
  const jetpackImage = icon(jet, jetpackIcon);
  const fuel = element(element(jet, 'hud-tank'), 'hud-fill');
  const list = element(dock, 'hud-panel hud-weapons');
  const weapons = WEAPON_IDS.map((id, i) => {
    const node = element(list, 'hud-weapon');
    element(node, 'hud-key').textContent = String(i + 1);
    return { node, image: icon(node, WEAPON_ICONS[id]) };
  });
  const panel = element(dock, 'hud-panel hud-ammo');
  const magazinesIcon = icon(panel, ammunitionIcon);
  const bars = element(panel, 'hud-magazines');
  const count = element(panel, 'hud-count');
  let magazines: HTMLElement[] = [];
  let shown: WeaponId | null = null;

  /** one bar per magazine of the weapon */
  const build = (id: WeaponId): void => {
    shown = id;
    bars.replaceChildren();
    magazines = Array.from({ length: WEAPONS[id].magazines }, () => element(element(bars, 'hud-magazine'), 'hud-fill'));
  };

  onLocaleChange(() => {
    weapons.forEach(({ image }, i) => image.setAttribute('aria-label', t(`weapon.${WEAPON_IDS[i]!}`)));
    magazinesIcon.setAttribute('aria-label', t('hud.magazines'));
    jetpackImage.setAttribute('aria-label', t('hud.jetpack'));
    nameLamp();
  });

  return {
    /** `x` and `y` are where the weapon points, in pixels from the middle of the screen */
    aim(x: number, y: number, weapon: WeaponId, amount: number): void {
      const isAimed = amount > 0.8;
      crosshair.style.transform = `translate(${x}px, ${y}px)`;
      crosshair.hidden = isAimed && weapon !== 'launcher';
      guide.hidden = !(isAimed && weapon === 'launcher');
    },
    update(arsenal: Arsenal, jetpack: Jetpack, isLampOn: boolean, isVisible: boolean): void {
      // the drawing is swapped only on a change, as it lays the page out anew
      if (isLampOn !== isLampShownOn) {
        isLampShownOn = isLampOn;
        lampImage.innerHTML = isLampOn ? lampIcon : lampOffIcon;
        lampPanel.classList.toggle('is-off', !isLampOn);
        nameLamp();
      }
      const id = arsenal.current;
      const state = arsenal.magazines[id];
      const { roundsPerMagazine, reloadSeconds } = WEAPONS[id];
      if (shown !== id) build(id);
      weapons.forEach(({ node }, i) => node.classList.toggle('is-selected', WEAPON_IDS[i] === id));
      fuel.style.width = `${jetpack.fuel * 100}%`;
      jet.classList.toggle('is-empty', jetpack.fuel < LOW);
      root.hidden = !isVisible;
      const isReloading = state.reloading > 0;
      const isLow = state.loaded <= roundsPerMagazine * LOW;
      setText(count, String(state.loaded));
      root.classList.toggle('is-low', isLow);
      // the loaded magazine first, then the spares
      [state.loaded, ...state.spares].forEach((rounds, i) => {
        magazines[i]!.style.height = `${(rounds / roundsPerMagazine) * 100}%`;
      });
      ring.hidden = !isReloading;
      ring.style.setProperty('--progress', String(1 - state.reloading / reloadSeconds));
      const key = isReloading ? 'hud.reloading' : isOutOfAmmo(state) ? 'hud.out-of-ammo' : null;
      setText(warning, key ? t(key) : '');
    },
  };
}

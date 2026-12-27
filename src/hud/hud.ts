import { onLocaleChange, t } from '../app/i18n';
import ammunitionIcon from '../icons/ammunition.svg?raw';
import jetpackIcon from '../icons/jetpack.svg?raw';
import launcherIcon from '../icons/launcher.svg?raw';
import pistolIcon from '../icons/pistol.svg?raw';
import rifleIcon from '../icons/rifle.svg?raw';
import { SCOPE, scopeGrowth, WEAPONS, type WeaponId } from '../shared/config';
import type { Jetpack } from '../player/jetpack';
import { WEAPON_IDS, type Arsenal } from '../weapon/arsenal';
import scopeFrame from './scope-frame.svg?raw';
import './hud.css';

const LOW = 0.2;
const WEAPON_ICONS: Record<WeaponId, string> = { pistol: pistolIcon, rifle: rifleIcon, launcher: launcherIcon };

const element = (parent: HTMLElement, name: string): HTMLElement => {
  const node = document.createElement('div');
  node.className = name;
  parent.append(node);
  return node;
};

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

/** Helmet visor: crosshair, ammunition, magazines and reload progress. */
export function createHud() {
  const root = element(document.body, 'hud');
  element(root, 'hud-visor');
  element(root, 'hud-center');
  const crosshair = element(root, 'hud-crosshair');
  const scope = element(root, 'hud-scope');
  scope.style.setProperty('--size', String(SCOPE.size));
  scope.innerHTML = scopeFrame;
  const guide = element(root, 'hud-guide');
  const ring = element(root, 'hud-reload');
  const warning = element(root, 'hud-warning');
  const panel = element(root, 'hud-ammo');
  const list = element(panel, 'hud-weapons');
  const weapons = WEAPON_IDS.map((id, i) => {
    const node = element(list, 'hud-weapon');
    node.append(String(i + 1));
    return { node, image: icon(node, WEAPON_ICONS[id]) };
  });
  const count = element(panel, 'hud-count');
  const bars = element(panel, 'hud-magazines');
  const magazinesIcon = icon(panel, ammunitionIcon);
  let magazines: HTMLElement[] = [];
  let shown: WeaponId | null = null;

  /** one bar per magazine of the weapon */
  const build = (id: WeaponId): void => {
    shown = id;
    bars.replaceChildren();
    magazines = Array.from({ length: WEAPONS[id].magazines }, () => element(element(bars, 'hud-magazine'), 'hud-fill'));
  };

  const jet = element(root, 'hud-jetpack');
  const jetpackImage = icon(jet, jetpackIcon);
  const fuel = element(element(jet, 'hud-tank'), 'hud-fill');

  onLocaleChange(() => {
    weapons.forEach(({ image }, i) => image.setAttribute('aria-label', t(`weapon.${WEAPON_IDS[i]!}`)));
    magazinesIcon.setAttribute('aria-label', t('hud.magazines'));
    jetpackImage.setAttribute('aria-label', t('hud.jetpack'));
  });

  return {
    /** `x` and `y` are where the weapon points, in pixels from the middle of the screen */
    aim(x: number, y: number, weapon: WeaponId, amount: number): void {
      const isAimed = amount > 0.8;
      crosshair.style.transform = `translate(${x}px, ${y}px)`;
      scope.style.transform = `translate(${x}px, ${y}px) scale(${scopeGrowth(amount)})`;
      crosshair.hidden = isAimed && weapon !== 'launcher';
      scope.hidden = !(amount > SCOPE.appearsAt && weapon === 'rifle');
      guide.hidden = !(isAimed && weapon === 'launcher');
    },
    update(arsenal: Arsenal, jetpack: Jetpack, isVisible: boolean): void {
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
      const isEmpty = state.loaded === 0 && state.spares.every((rounds) => rounds === 0);
      const key = isReloading ? 'hud.reloading' : isEmpty ? 'hud.out-of-ammo' : null;
      setText(warning, key ? t(key) : '');
    },
  };
}

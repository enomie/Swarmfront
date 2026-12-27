import { t } from '../app/i18n';
import { RIFLE } from '../shared/config';
import type { Jetpack } from '../player/jetpack';
import type { Magazines } from '../weapon/magazines';
import './hud.css';

const LOW = 0.2;

const element = (parent: HTMLElement, name: string): HTMLElement => {
  const node = document.createElement('div');
  node.className = name;
  parent.append(node);
  return node;
};

/** Helmet visor: crosshair, ammunition, magazines and reload progress. */
export function createHud() {
  const root = element(document.body, 'hud');
  element(root, 'hud-visor');
  element(root, 'hud-crosshair');
  const ring = element(root, 'hud-reload');
  const warning = element(root, 'hud-warning');
  const panel = element(root, 'hud-ammo');
  element(panel, 'hud-weapon').textContent = t('rifle');
  const count = element(panel, 'hud-count');
  const bars = element(panel, 'hud-magazines');
  const magazines = Array.from({ length: RIFLE.magazines }, () => element(element(bars, 'hud-magazine'), 'hud-fill'));
  element(panel, 'hud-label').textContent = t('magazines');

  const jet = element(root, 'hud-jetpack');
  element(jet, 'hud-label').textContent = t('jetpack');
  const fuel = element(element(jet, 'hud-tank'), 'hud-fill');

  return {
    update(state: Magazines, jetpack: Jetpack, isVisible: boolean): void {
      fuel.style.width = `${jetpack.fuel * 100}%`;
      jet.classList.toggle('is-empty', jetpack.fuel < LOW);
      root.hidden = !isVisible;
      const isReloading = state.reloading > 0;
      const isLow = state.loaded <= RIFLE.roundsPerMagazine * LOW;
      count.textContent = String(state.loaded);
      root.classList.toggle('is-low', isLow);
      // the loaded magazine first, then the spares
      [state.loaded, ...state.spares].forEach((rounds, i) => {
        magazines[i]!.style.height = `${(rounds / RIFLE.roundsPerMagazine) * 100}%`;
      });
      ring.hidden = !isReloading;
      ring.style.setProperty('--progress', String(1 - state.reloading / RIFLE.reloadSeconds));
      const isEmpty = state.loaded === 0 && state.spares.every((rounds) => rounds === 0);
      const key = isReloading ? 'reloading' : isEmpty ? 'outOfAmmo' : null;
      warning.textContent = key ? t(key) : '';
    },
  };
}

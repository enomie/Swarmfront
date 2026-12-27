import { onLocaleChange, t } from '../app/i18n';
import { WEAPONS, type WeaponId } from '../shared/config';
import type { Jetpack } from '../player/jetpack';
import { WEAPON_IDS, type Arsenal } from '../weapon/arsenal';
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
  const list = element(panel, 'hud-weapons');
  const names = WEAPON_IDS.map(() => element(list, 'hud-weapon'));
  const count = element(panel, 'hud-count');
  const bars = element(panel, 'hud-magazines');
  const magazinesLabel = element(panel, 'hud-label');
  let magazines: HTMLElement[] = [];
  let shown: WeaponId | null = null;

  /** one bar per magazine of the weapon */
  const build = (id: WeaponId): void => {
    shown = id;
    bars.replaceChildren();
    magazines = Array.from({ length: WEAPONS[id].magazines }, () => element(element(bars, 'hud-magazine'), 'hud-fill'));
  };

  const jet = element(root, 'hud-jetpack');
  const jetpackLabel = element(jet, 'hud-label');
  const fuel = element(element(jet, 'hud-tank'), 'hud-fill');

  onLocaleChange(() => {
    names.forEach((node, i) => (node.textContent = `${i + 1} ${t(`weapon.${WEAPON_IDS[i]!}`)}`));
    magazinesLabel.textContent = t('hud.magazines');
    jetpackLabel.textContent = t('hud.jetpack');
  });

  return {
    update(arsenal: Arsenal, jetpack: Jetpack, isVisible: boolean): void {
      const id = arsenal.current;
      const state = arsenal.magazines[id];
      const { roundsPerMagazine, reloadSeconds } = WEAPONS[id];
      if (shown !== id) build(id);
      names.forEach((node, i) => node.classList.toggle('is-selected', WEAPON_IDS[i] === id));
      fuel.style.width = `${jetpack.fuel * 100}%`;
      jet.classList.toggle('is-empty', jetpack.fuel < LOW);
      root.hidden = !isVisible;
      const isReloading = state.reloading > 0;
      const isLow = state.loaded <= roundsPerMagazine * LOW;
      count.textContent = String(state.loaded);
      root.classList.toggle('is-low', isLow);
      // the loaded magazine first, then the spares
      [state.loaded, ...state.spares].forEach((rounds, i) => {
        magazines[i]!.style.height = `${(rounds / roundsPerMagazine) * 100}%`;
      });
      ring.hidden = !isReloading;
      ring.style.setProperty('--progress', String(1 - state.reloading / reloadSeconds));
      const isEmpty = state.loaded === 0 && state.spares.every((rounds) => rounds === 0);
      const key = isReloading ? 'hud.reloading' : isEmpty ? 'hud.out-of-ammo' : null;
      warning.textContent = key ? t(key) : '';
    },
  };
}

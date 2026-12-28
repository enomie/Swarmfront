import RAPIER from '@dimforge/rapier3d-simd-compat';
import { getLocale, onLocaleChange, t } from './app/i18n';
import { createToolbar } from './app/toolbar';
import { createAudio } from './audio/game-audio';
import { createGround } from './game/ground';
import { MENU } from './game/menu';
import { createPlanetWorld } from './game/planet-world';
import { createSoldier } from './game/soldier';
import { createStage } from './game/stage';
import { createViewAbove } from './planet/controls';
import { MAX_TICKS, TICK_SECONDS } from './shared/config';
import { createTicker } from './shared/tick';
import { makeWorldRound } from './shared/up';
import './style.css';

async function start(): Promise<void> {
  makeWorldRound();
  const hint = document.querySelector<HTMLElement>('#hint')!;
  let loading = '';
  onLocaleChange(() => {
    document.title = t('app.title');
    loading = t('app.loading');
    document.documentElement.lang = getLocale();
  });
  createToolbar(MENU);
  const audio = createAudio();
  const ground = createGround();
  const stage = createStage();
  const { renderer, scene, camera } = stage;
  const world = await createPlanetWorld(stage, ground, audio);
  const above = createViewAbove(stage.canvas, ground.start);
  stage.follow(above.camera);
  const soldier = createSoldier(stage, world, ground, audio, () => above.isOn);
  const { walker, input, arsenal } = soldier;
  const { streaming } = world;
  // to compare the two levels of detail at the same place
  if (import.meta.env.DEV) {
    input.onPress((code) => {
      if (code !== 'KeyK') return;
      streaming.grading = streaming.grading === 'fine' ? 'coarse' : 'fine';
    });
    // lets the console and automated checks look at the physics
    const { physics, blasts, plants, plantCells, farPlants, boulders, footprintLog, clouds } = world;
    Object.assign(window, { debug: { walker, input, world: physics, RAPIER, blasts, streaming, plants, plantCells, farPlants, boulders, arsenal, footprintLog, camera, clouds, renderer } });
  }

  const ticker = createTicker();
  const tick = (): void => {
    world.tick(walker.position);
    soldier.tick(TICK_SECONDS);
  };
  let last = performance.now();
  renderer.setAnimationLoop((now: number) => {
    // no more than the ticks can follow
    const seconds = Math.min(MAX_TICKS * TICK_SECONDS, (now - last) / 1000);
    last = now;
    const blend = ticker.advance(seconds, tick);
    soldier.frame(seconds, blend);
    world.update(seconds, camera.position);
    const view = above.isOn ? above.camera : camera;
    if (above.isOn) above.update();
    world.show(seconds, view, walker.position, above.isOn);
    const isBuilt = streaming.progress >= 1;
    // while developing, the other grading is named so the two are not mixed up
    const grading = import.meta.env.DEV && streaming.grading === 'fine' ? 'LOD fine' : '';
    renderer.clear();
    renderer.render(scene, view);
    if (!above.isOn) soldier.render();
    // while developing, the draw calls of the whole frame are shown against the budget
    const draws = import.meta.env.DEV ? `${renderer.info.render.drawCalls} draws` : '';
    hint.hidden = isBuilt && !grading && !draws;
    hint.textContent = [isBuilt ? '' : `${loading} ${Math.round(streaming.progress * 100)} %`, grading, draws].join(' ').trim();
  });
}

void start();

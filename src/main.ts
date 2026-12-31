import RAPIER from '@dimforge/rapier3d-simd-compat';
import { watchDeviceLoss } from './app/device-loss';
import { getLocale, onLocaleChange, t } from './app/i18n';
import { createToolbar } from './app/toolbar';
import { createAudio } from './audio/game-audio';
import { createGround } from './game/ground';
import { logLateBuilds } from './game/late-builds';
import { createMeasuring, isMeasuringWanted } from './game/measuring';
import { MENU } from './game/menu';
import { createPreparation } from './game/preparation';
import { createPlanetWorld } from './game/planet-world';
import { createSoldier } from './game/soldier';
import { createStage } from './game/stage';
import { createMapView } from './map/map-view';
import { MAX_TICKS, TICK_SECONDS } from './shared/config';
import { meter } from './measure/vendor/meter';
import { createTicker } from './shared/tick';
import './measure/vendor/display.css';
import './style.css';

async function start(): Promise<void> {
  // from the first job on, so those of building the world are seen
  meter.isOn = isMeasuringWanted();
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
  const { renderer, camera, present } = stage;
  watchDeviceLoss(renderer);
  const world = await createPlanetWorld(stage, ground, audio);
  const map = createMapView(renderer, stage.canvas);
  stage.follow(map.camera);
  const soldier = createSoldier(stage, world, ground, audio, () => map.isOn);
  const { walker, input, arsenal } = soldier;
  const { streaming } = world;
  input.onPress((code) => {
    if (code === 'KeyM') map.toggle(walker.position);
  });
  const measuring = meter.isOn ? createMeasuring(stage, input, {
    walker, clock: world.clock,
    isBuilt: () => world.prepared === 1,
    isMapOn: () => map.isOn,
    setClouds: world.setClouds,
  }) : null;
  // lets the console and automated checks look at the game
  const debug = {};
  // to compare the two levels of detail at the same place
  if (import.meta.env.DEV) {
    input.onPress((code) => {
      if (code !== 'KeyK') return;
      streaming.grading = streaming.grading === 'fine' ? 'coarse' : 'fine';
    });
    const { physics, blasts, plants, plantCells, farPlants, boulders, footprintLog, clouds } = world;
    Object.assign(debug, { walker, input, world: physics, RAPIER, blasts, streaming, plants, plantCells, farPlants, boulders, arsenal, footprintLog, camera, clouds, renderer });
  }
  if (measuring) Object.assign(debug, { benchmark: measuring.benchmark, meter: measuring.meter });
  if (Object.keys(debug).length > 0) Object.assign(window, { debug });

  // nothing is played before all is prepared; until then the frames run unseen behind the cover
  const cover = document.createElement('div');
  cover.className = 'cover';
  document.body.prepend(cover);
  const preparation = createPreparation([() => world.prepared, () => map.prepared, audio.prepared], () => {
    map.warmUp();
    world.warmUp();
    soldier.warmUp();
  });
  let isReady = false;

  const ticker = createTicker();
  let ticks = 0;
  const tick = (): void => {
    const at = meter.start();
    world.tick(walker.position);
    if (isReady) soldier.tick(TICK_SECONDS);
    meter.stop('tick', at);
    ticks++;
  };
  /** the measurements and the loading text share one corner */
  const note = document.createElement('div');
  hint.replaceChildren(note);
  let last = performance.now();
  renderer.setAnimationLoop((now: number) => {
    const whole = meter.start();
    // no more than the ticks can follow
    const elapsed = (now - last) / 1000;
    const seconds = Math.min(MAX_TICKS * TICK_SECONDS, elapsed);
    last = now;
    measuring?.begin();
    ticks = 0;
    const givenUp = ticker.givenUp;
    const blend = ticker.advance(seconds, tick);
    meter.add('frame', elapsed * 1000);
    meter.add('ticksPerFrame', ticks);
    meter.add('givenUp', (elapsed - seconds + ticker.givenUp - givenUp) * 1000);
    let at = meter.start();
    // the time of the match stands still while it is prepared
    const played = isReady ? seconds : 0;
    soldier.frame(played, blend);
    meter.stop('view.soldier', at);
    at = meter.start();
    world.update(played, camera.position);
    meter.stop('view.effects', at);
    at = meter.start();
    world.pass(played);
    // the world is left as it is while the map is open; the clouds are drawn in here and measured apart as well
    if (map.isOn) map.update(world.clock.timeOfDay);
    else world.show(walker.position, played);
    meter.stop('view.world', at);
    if (!isReady && preparation.step(seconds)) {
      isReady = true;
      // what was pressed while loading does not count
      input.endTick();
      cover.remove();
      if (import.meta.env.DEV) logLateBuilds(renderer);
    }
    const isBuilt = isReady && streaming.progress >= 1;
    const share = isReady ? streaming.progress : preparation.share;
    // while developing, the other grading is named so the two are not mixed up
    const grading = import.meta.env.DEV && streaming.grading === 'fine' ? 'LOD fine' : '';
    at = meter.start();
    renderer.autoClear = true;
    meter.pass('world', () => (map.isOn ? renderer.render(map.scene, map.camera) : world.draw()));
    renderer.autoClear = false;
    if (!map.isOn) soldier.render();
    present();
    meter.stop('render', at);
    meter.stop('cpu', whole);
    // reads the counts of this frame; its own cost is left out of the cpu time
    measuring?.end(elapsed);
    const text = [isBuilt ? '' : `${loading} ${Math.floor(share * 100)} %`, grading].join(' ').trim();
    if (note.textContent !== text) note.textContent = text;
    const display = measuring?.display() ?? null;
    if (display && display.parentElement !== hint) hint.append(display);
    if (!display && hint.childElementCount > 1) hint.lastElementChild!.remove();
    hint.hidden = !text && !display;
  });
}

void start();

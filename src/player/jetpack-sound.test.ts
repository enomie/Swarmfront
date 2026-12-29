import { describe, expect, it } from 'vitest';
import { JETPACK } from '../shared/config';
import { createJetpack } from './jetpack';
import { createJetpackSound } from './jetpack-sound';

function setup() {
  const log: string[] = [];
  let isReady = true;
  const sound = createJetpackSound({
    play(name, options) {
      if (!isReady) return null;
      log.push(options?.loop ? `loop ${name}` : name);
      return { setPosition: () => {}, set: () => {}, stop: () => log.push(`stop ${name}`) };
    },
  });
  const jetpack = createJetpack();
  return { log, sound, jetpack, setReady: (value: boolean) => (isReady = value) };
}

const nearlyEmpty = JETPACK.sputterSeconds / JETPACK.burnSeconds / 2;

describe('jetpack sound', () => {
  it('is silent without thrust', () => {
    const { log, sound, jetpack } = setup();
    sound.update(jetpack);
    expect(log).toEqual([]);
  });

  it('ignites, holds the thrust and cuts out', () => {
    const { log, sound, jetpack } = setup();
    jetpack.isThrusting = true;
    sound.update(jetpack);
    sound.update(jetpack);
    jetpack.isThrusting = false;
    sound.update(jetpack);
    sound.update(jetpack);
    expect(log).toEqual(['jetpackIgnite', 'loop jetpackThrust', 'stop jetpackThrust', 'jetpackCutout']);
  });

  it('sputters shortly before the fuel runs out', () => {
    const { log, sound, jetpack } = setup();
    jetpack.isThrusting = true;
    sound.update(jetpack);
    jetpack.fuel = nearlyEmpty;
    sound.update(jetpack);
    jetpack.isThrusting = false;
    sound.update(jetpack);
    expect(log.slice(2)).toEqual(['stop jetpackThrust', 'loop jetpackSputter', 'stop jetpackSputter', 'jetpackCutout']);
  });

  it('starts the thrust once the sound is ready', () => {
    const { log, sound, jetpack, setReady } = setup();
    jetpack.isThrusting = true;
    setReady(false);
    sound.update(jetpack);
    setReady(true);
    sound.update(jetpack);
    expect(log).toEqual(['loop jetpackThrust']);
  });

  it('cuts out when switched off from outside', () => {
    const { log, sound, jetpack } = setup();
    jetpack.isThrusting = true;
    sound.update(jetpack);
    sound.update(jetpack, false);
    expect(log.at(-1)).toBe('jetpackCutout');
  });
});

import { LOOK_SPEED } from '../shared/config';

/** Keyboard state and mouse look. Click locks the mouse; dragging looks around without a lock. */
export function createInput(canvas: HTMLElement, isLooking: () => boolean = () => true) {
  const keys = new Set<string>();
  /** pressed since the last tick, so a short tap between two ticks is not lost */
  const taps = new Set<string>();
  let isClicked = false;
  const presses: ((code: string) => void)[] = [];
  const wheels: ((step: number) => void)[] = [];
  let lastWheel = 0;
  const look = { yaw: 0, pitch: 0 };
  let isDragging = false;
  let isButtonDown = false;
  let isAimButtonDown = false;
  /** share of the normal look speed, lower while aiming */
  let sensitivity = 1;
  /** what a benchmark holds down, apart from what is really pressed */
  const scripted = new Set<string>();
  let isScriptFiring = false;
  /** some embedded views never grant the lock; the button then fires while dragging */
  let isLockRefused = false;

  window.addEventListener('keydown', (event) => {
    if (event.code === 'Space') event.preventDefault();
    keys.add(event.code);
    taps.add(event.code);
    if (!event.repeat) for (const listener of presses) listener(event.code);
  });
  window.addEventListener('keyup', (event) => keys.delete(event.code));
  window.addEventListener('blur', () => {
    keys.clear();
    taps.clear();
  });
  const refuse = (): void => void (isLockRefused = true);
  document.addEventListener('pointerlockerror', refuse);
  // mouse events: a second button held at the same time sends no pointerdown
  canvas.addEventListener('mousedown', (event) => {
    if (!isLooking()) return;
    isDragging = true;
    if (document.pointerLockElement === canvas || isLockRefused) {
      if (event.button === 0) isButtonDown = isClicked = true;
      if (event.button === 2) isAimButtonDown = true;
      return;
    }
    // the click that locks the mouse does not fire
    void Promise.resolve(canvas.requestPointerLock()).catch(refuse);
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());
  window.addEventListener('mouseup', (event) => {
    if (event.button === 0) isButtonDown = false;
    if (event.button === 2) isAimButtonDown = false;
    if (event.buttons === 0) isDragging = false;
  });
  window.addEventListener('blur', () => (isDragging = isButtonDown = isAimButtonDown = false));
  canvas.addEventListener(
    'wheel',
    (event) => {
      event.preventDefault();
      // one step per gesture, trackpads send many small events
      if (event.deltaY === 0 || event.timeStamp - lastWheel < 180) return;
      lastWheel = event.timeStamp;
      for (const listener of wheels) listener(Math.sign(event.deltaY));
    },
    { passive: false },
  );
  window.addEventListener('pointermove', (event) => {
    if (!isLooking() || (!isDragging && document.pointerLockElement !== canvas)) return;
    look.yaw -= event.movementX * LOOK_SPEED * sensitivity;
    look.pitch = Math.max(-1.5, Math.min(1.5, look.pitch - event.movementY * LOOK_SPEED * sensitivity));
  });

  return {
    look,
    isFiring: (): boolean => isButtonDown || isClicked || isScriptFiring,
    /** holds keys and the trigger as if pressed; called with nothing it lets go */
    script(codes: readonly string[] = [], isFiring = false): void {
      scripted.clear();
      for (const code of codes) scripted.add(code);
      isScriptFiring = isFiring;
    },
    isAiming: (): boolean => isAimButtonDown,
    setSensitivity: (share: number): void => void (sensitivity = share),
    isDown: (code: string): boolean => keys.has(code) || taps.has(code) || scripted.has(code),
    /** the simulation has seen the taps */
    endTick(): void {
      taps.clear();
      isClicked = false;
    },
    isShift: (): boolean => keys.has('ShiftLeft') || keys.has('ShiftRight'),
    /** 1, 0 or -1 from two opposing keys */
    axis: (positive: string, negative: string): number =>
      Number(keys.has(positive) || scripted.has(positive)) - Number(keys.has(negative) || scripted.has(negative)),
    onWheel: (listener: (step: number) => void): void => void wheels.push(listener),
    onPress: (listener: (code: string) => void): void => void presses.push(listener),
  };
}

export type Input = ReturnType<typeof createInput>;

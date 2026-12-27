import { LOOK_SPEED } from '../shared/config';

/** Keyboard state and mouse look. Click locks the mouse; dragging looks around without a lock. */
export function createInput(canvas: HTMLElement) {
  const keys = new Set<string>();
  const presses: ((code: string) => void)[] = [];
  const look = { yaw: 0, pitch: 0 };
  let isDragging = false;

  window.addEventListener('keydown', (event) => {
    if (event.code === 'Space') event.preventDefault();
    keys.add(event.code);
    if (!event.repeat) for (const listener of presses) listener(event.code);
  });
  window.addEventListener('keyup', (event) => keys.delete(event.code));
  window.addEventListener('blur', () => keys.clear());
  canvas.addEventListener('pointerdown', () => {
    isDragging = true;
    // refused in some embedded views; dragging still works there
    void Promise.resolve(canvas.requestPointerLock()).catch(() => undefined);
  });
  window.addEventListener('pointerup', () => (isDragging = false));
  window.addEventListener('pointermove', (event) => {
    if (!isDragging && document.pointerLockElement !== canvas) return;
    look.yaw -= event.movementX * LOOK_SPEED;
    look.pitch = Math.max(-1.5, Math.min(1.5, look.pitch - event.movementY * LOOK_SPEED));
  });

  return {
    look,
    isDown: (code: string): boolean => keys.has(code),
    isShift: (): boolean => keys.has('ShiftLeft') || keys.has('ShiftRight'),
    /** 1, 0 or -1 from two opposing keys */
    axis: (positive: string, negative: string): number => Number(keys.has(positive)) - Number(keys.has(negative)),
    onPress: (listener: (code: string) => void): void => void presses.push(listener),
  };
}

export type Input = ReturnType<typeof createInput>;

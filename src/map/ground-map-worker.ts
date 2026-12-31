import { MAP } from '../shared/config';
import { CUBE_SIDES, paintSide } from './ground-map';

CUBE_SIDES.forEach((_, side) => {
  const pixels = paintSide(side, MAP.sidePixels);
  self.postMessage({ side, pixels }, { transfer: [pixels.buffer] });
});

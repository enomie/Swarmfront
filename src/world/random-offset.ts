import type { Vector3 } from 'three';

/** a random point of the unit cube around zero; normalized it is a random direction */
export const randomOffset = <V extends Vector3>(out: V): V => out.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5) as V;

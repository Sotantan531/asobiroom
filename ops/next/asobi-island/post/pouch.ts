import { prefix } from '../storage';
import { satchel } from './walk.mjs';

export const pouch = satchel(
  {
    getItem: (key) => localStorage.getItem(key),
    setItem: (key, value) => localStorage.setItem(key, value),
  },
  prefix,
);

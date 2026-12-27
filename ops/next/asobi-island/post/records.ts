import { games } from '../mini/catalog';
import { marks } from './bridge';
import { extend } from './postbook.mjs';
import { type District, jst } from './flight.mjs';
export const letters = extend(marks);
export const districts: District[] = [0, 1, 2];
export const ledger = (district: District, day = jst()) => letters.progress(district, games, day);
export const allBooks = (day = jst()) => districts.map((n) => ledger(n, day));

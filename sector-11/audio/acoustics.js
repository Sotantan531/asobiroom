import { random } from './wave.js';

// RT60 (s), first-order reflection path lengths (m), high-frequency
// absorption, wet send, wind and rain gain at the listening position.
// Derive the discrete reflections from path length / speed of sound, then
// diffuse them into a stereo tail. Exterior reflections are farther apart.
export const rooms = {
  nave:  {rt:4.1, paths:[5,12,19,22,32,43,46], air:.45, wet:.54, wind:.012, rain:.015},
  arcade:{rt:2.43,paths:[2.4,4.8,7.2,11,22,32,37], air:.48, wet:.44, wind:.016, rain:.023},
  room:  {rt:.81, paths:[2,3.2,4.5,7,9,14], air:.82, wet:.23, wind:.006, rain:.009},
  shelf: {rt:1.75, paths:[4,8,11,15,24,29], air:.78, wet:.34, wind:.009, rain:.014},
  crypt: {rt:2.12, paths:[2.1,3.9,6,12,19,24], air:.68, wet:.46, wind:.004, rain:.001},
  tower: {rt:2.61, paths:[4,7,10,18,23,39], air:.49, wet:.45, wind:.042, rain:.022},
  court: {rt:1.19, paths:[7,17,25,38,63], air:.38, wet:.16, wind:.032, rain:.047},
};
const aliases = {
  nave:'nave', altar:'nave', choir:'nave', westLoft:'nave', eastLoft:'nave', entry:'nave',
  procession:'arcade', east:'arcade', cloister:'arcade', apse:'arcade',
  court:'court', outside:'court', library:'shelf', reading:'shelf', tall:'shelf',
  belfry:'tower', tower:'tower', ossuary:'crypt', chapel:'crypt', seal:'crypt',
  escape:'crypt', works:'crypt', cellar:'crypt', undercroft:'crypt',
};
export function acoustics(map) {
  const names = new Map(map?.rooms?.map(room => [room.id, aliases[room.id] || aliases[room.sound] || room.sound]));
  return listener => {
    if (!listener) return 'nave';
    if (listener.y < -2) return 'crypt';
    const name = names.get(listener.room) || aliases[listener.room];
    return Object.hasOwn(rooms, name) ? name : 'room';
  };
}

export function impulse(name, rate) {
  const room = rooms[name], rand = random('reverb' + name);
  const channels = [];
  const n = Math.ceil(room.rt * rate);
  const start = Math.floor(rate * room.paths[0] / 343);
  const fall = Math.exp(-Math.log(1000) / n);
  const high = Math.exp(-Math.log(1000) / (n * (1 - .67 * room.air)));
  const lp = 1 - Math.exp(-2 * Math.PI * 2270 / rate);
  for (let ear = 0; ear < 2; ear++) {
    const out = new Float32Array(n);
    let low = 0, level = .9, treble = .85, energy = 0;
    for (let i = start; i < n; i++) {
      const v = rand() * 2 - 1;
      low += lp * (v-low);
      const diffuse = low*level + (v-low)*treble*(1-.41*room.air);
      out[i] = diffuse * Math.min(1,(i-start) / (rate * .045));
      level *= fall;
      treble *= high;
      energy += out[i]*out[i];
    }
    const scale = .65 / Math.sqrt(energy);
    for (let i = start; i < n; i++) out[i] *= scale;
    room.paths.forEach((path,i) => {
      const isNear = (i + ear) % 2 === 0;
      const index = Math.floor(rate * (path / 343 + (isNear ? 0 : .00048) + rand()*.00018));
      const value = (.28 / (1 + i*.27)) * (isNear ? 1 : .74);
      out[index] += (i%3 ? -1 : 1)*value;
      out[index+1] += value*.43;
    });
    channels.push(out);
  }
  return {rate, channels};
}

import { stoneFoot, shoe, scrape, fracture, breath, heartbeat } from './footsteps.js';
import { bell, chain, hinge, latch, pipes, ratchet, relic, slam } from './mechanisms.js';
import { drip, grains, gust, paper, rain, rumble, shower, thunder, wind } from './weather.js';
import { impulse } from './acoustics.js';

const sounds = {
  windL:() => wind(0), windR:() => wind(1), rainL:() => rain(0), rainR:() => rain(1),
  bell, entrance:() => hinge(true), slam, chain, stone:() => scrape(false),
  drag:() => scrape(true), settle:() => fracture(false), crush:() => fracture(true),
  hinge:() => hinge(false), latch:() => latch(false), key:() => latch(true),
  ratchet, relic, breath, heartbeat, thunder, rumble, drip, gust, shower, pipes,
  dust:() => grains('dust'), candle:() => grains('candle'),
  page:() => paper('page'), book:() => paper('book'), curtain:() => paper('curtain'),
};
for (let i = 0; i < 6; i++) sounds['stone'+i] = () => stoneFoot(i);
for (const material of ['stone','wood','wet','stairs','carpet']) {
  for (let i = 0; i < 3; i++) sounds[material + '-' + i] = () => shoe(material,i);
}
export const samples = Object.keys(sounds);
export const render = (name, rate) => name.startsWith('ir-') ? impulse(name.slice(3),rate) : sounds[name]();

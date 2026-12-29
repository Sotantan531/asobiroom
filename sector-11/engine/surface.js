// UV repeat, tint and surface class. Colour and AO are stored linearly in
// the mesh. Surface class selects a layer of the texture array in the PBR pass.
const definitions = {
  flags:    [0, 'b6b8ba', 4.28,4.28],
  stair:    [0, 'c6c3bf', 3.62,3.62],
  course:   [1, 'b5ada3', 3.56,3.56],
  vault:    [1, '948c82', 2.65,2.89],
  damp:     [1, '9b9a8c', 2.89,2.97],
  stone:    [2, 'b6ada1', 1.85,1.85],
  mould:    [2, 'c5b9a6', 1.48,1.48],
  shade:    [2, '6f6963', 1.45,1.45],
  basalt:   [2, '453e38', 1.39,1.39],
  check:    [3, 'dcddde', 4.45,4.45],
  oak:      [4, '865237', 1.19,1.34],
  wood:     [4, '68422e', 1.21,1.27],
  heart:    [4, '42291f', 1.13,1.46],
  iron:     [5, '544e49', 1.22,1.22],
  brass:    [5, 'ce9551', 1.26,1.26],
  gild:     [5, 'f5c777', 1,1],
  steel:    [5, '9b9386', 1,1],
  velvet:   [6, '85373d', .78,.78],
  linen:    [6, 'af9c82', .78,.78],
  runner:   [7, 'eee9e3', 1,1],
  pane:     [8, 'ffffff', 1,1],
  glass:    [9, 'ffbf6d', .45,.45],
  crystal:  [26,'efe9cf', .4,.4],
  glaze:    [10,'aac6e7', 1,1],
  daylight: [30,'dea878',1,1],
  letter:   [28,'bb945d',1,1],
  curtain:  [29,'713338',1,1],
  binding:  [27,'87483b',1,1],
  paper:    [11,'dfca9f', .48,.48],
  leather:  [12,'7d4232', .73,.64],
  wet:      [13,'a1a7aa', 3.73,3.73],
  marble:   [14,'d8d3c2', 1.49,1.49],
  bone:     [15,'d7c6a3', .87,.87],
  wax:      [16,'ffe2af', .36,.36],
  ceramic:  [17,'dcccc1', .82,.82],
  moss:     [18,'657347', .66,.66],
  bark:     [18,'584c43', .74,.91],
  water:    [19,'587884', 3.82,3.82],
  spray:    [31,'819aaf', .474,.474],
  seal:     [20,'dbc89e', .54,.54],
  inlay:    [21,'f5c271', .42,.42],
  window:   [22,'c9d4fb',1,1],
  hunter:   [23,'f3edde',1.23,1.23],
  ink:      [24,'321f18',1,1],
  chart:    [32,'e5c493',1,1],
  coping:   [33,'b9b3a4',.834,.834],
  vellum:   [25,'fed7a0',1,1],
};
export const linear = hex => {
  const r = parseInt(hex,16);
  return [r >> 16,(r >> 8)&255,r&255].map(x=>Math.round(255*(x/255)**2.2));
};
export const palette = Object.fromEntries(Object.entries(definitions).map(([name,[id,hex,u,v]]) =>
  [name, {id, rgb:linear(hex), u:1/u, v:1/v}]));
export function finish(name, tint=1) {
  const p=typeof name==='string'?palette[name]:name;
  if(!p)throw Error('Unknown material '+name);
  if(tint===1)return p;
  return {...p,rgb:typeof tint==='string'?linear(tint):p.rgb.map((n,k)=>Math.min(255,n*(tint[k]??tint)))};
}

export const stones=['flags','ashlar','marble','check','oak','alloy','linen','runner'];

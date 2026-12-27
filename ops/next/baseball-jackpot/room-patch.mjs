// Two cabinets share this DEV room. An earlier integration in the same
// build is accepted only if each of the exact hook replacements is intact.
const room='labs/jackpot/room.js';
const changes=[
  ["  const db = durable('asobiroom.' + game.id + '.career.v1', fx.notify);",
   "  const db = (game.expansion?.ledger ?? durable)('asobiroom.' + game.id + '.career.v1', fx.notify, state => valid(state, game));"],
  ["  const live = () => !clock.paused", "  const live = () => !expansion?.open() && !clock.paused"],
  ["    if (phase === 'ending' && game.finalChord) return game.finalChord",
   "    if (phase === 'ending') expansion?.finish(s);\n    if (phase === 'ending' && game.finalChord) return game.finalChord"],
  ["    game.history(zone, state, totals);",
   "    game.history(zone, state, totals);\n    expansion?.history?.(zone,state);"],
  ["    game.rules(zone, s);","    game.rules(zone, s);\n    expansion?.rules?.(zone);"],
  ["      art.logo($('logo'));","      art.logo($('logo'));\n      expansion?.title?.();"],
  ["  room?.connect({\n    active: () => !['intro', 'ending'].includes(phase),\n    notice: () => (db.failed ?",
   "  const expansion = game.expansion?.attach({game, room, clock, audio, notify:fx.notify, past:()=>past});\n  room?.connect({\n    active: () => expansion?.playing() || !['intro', 'ending'].includes(phase),\n    notice: () => expansion?.warning() || (db.failed ?"]
];
export function roomPatch(job,files){
  const already=files[room]?.includes('const expansion = game.expansion?.attach');
  for(const [needle,text] of changes){
    if(already)job.edit(room,text,text);
    else job.edit(room,needle,text);
  }
}

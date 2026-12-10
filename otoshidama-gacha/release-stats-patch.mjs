// Apply only to an isolated staging copy of the current asobiroom-stats module.
// This file does not deploy or modify any database. Verify staging/admin first.
export function patchOtoshidamaStats(source) {
 const changes=[
 ["'new-year-jump': 'new_year_jump_play'","'otoshidama-gacha': 'otoshidama_gacha_play', 'new-year-jump': 'new_year_jump_play'",1],
 ["const GAMES = new Set(['new-year-jump'","const GAMES = new Set(['otoshidama-gacha', 'new-year-jump'",1],
 ["'new_year_jump_play','kyudo_play'","'otoshidama_gacha_play','new_year_jump_play','kyudo_play'",2],
 ["'new-year-jump': totals.new_year_jump_play || 0","'otoshidama-gacha': totals.otoshidama_gacha_play || 0, 'new-year-jump': totals.new_year_jump_play || 0",1]
 ];
 if(source.includes("otoshidama_gacha_play"))throw Error('Already patched; review current source');
 for(const [old,next,count] of changes){if(source.split(old).length-1!==count)throw Error('Unexpected source: '+old);source=source.replaceAll(old,next)}
 return source;
}

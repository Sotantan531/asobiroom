// Refresh the authenticated rail preview. Distinguish the retired 10-question
// game in the DEV listing and remove only its stale link to production.
// All other resources come from the current asobiroom-dev deployment.
export function updateRail(source, build, bytes, updated) {
  const previous = '297824d68c8eab9a7d0ff4586f7fcbf55e4d09ef'
  if (
    !/^[0-9a-f]{40}$/.test(build) ||
    !Number.isSafeInteger(bytes) ||
    bytes <= 0 ||
    !/^\d{4}-\d\d-\d\dT[\d:.]+Z$/.test(updated)
  )
    throw Error('check revision')
  const route = "if(u.hostname===RENEWAL_HOST && p.startsWith('/dev/treasure-rail/')){"
  const once = (str, anchor) => {
    if (str.split(anchor).length !== 2) throw Error('review portal anchor ' + anchor.slice(0, 75))
    return str.indexOf(anchor)
  }
  const i = once(source, route)
  const gate = source.indexOf('if(!ok)return page(')
  if (gate < 0 || gate >= i || !source.includes("import railPreview from './treasure-rail.mjs'"))
    throw Error('review authentication')
  const before = "if(!res.ok||res.headers.get('X-Preview-Build')!=='" + previous + "')"
  const j = once(source, before)
  if (i >= j || !source.slice(i, j).includes("if(!['GET','HEAD'].includes(req.method))"))
    throw Error('check order')
  const row =
    "{id:'treasure-rail',title:'トロッコアドベンチャー',genre:'二択クイズ・1人｜1問7.5秒、雑学クイズ5問で宝物庫へ',href:'/dev/treasure-rail/',devStatus:'fix'}"
  const nextRow = row
    .replace('トロッコアドベンチャー', '2択ラッシュ')
    .replace('雑学クイズ5問で宝物庫へ', 'トロッコで駆け抜ける雑学5問')
  // Preserve the private ten-question build, but drop its production link.
  const register = "byId.set('treasure-rail',portalOnly.find(g=>g.id==='treasure-rail'));"
  const archived = `
  const ten = byId.get('choice-ten');
  if (ten) byId.set('choice-ten',{...ten,title:'旧2択ラッシュ（10問版）',genre:'クイズ｜本番公開停止中',devStatus:'dev'});`
  const oldLink = JSON.stringify(JSON.stringify({ 'choice-ten': '/choice-ten/play.html' })).slice(2, -2) + ','
  const cover = 'src="/dev/treasure-rail/tile.webp?v=' + previous.slice(0, 12) + '"'
  const info = (date, changes, size, revision) =>
    JSON.stringify(
      JSON.stringify({ 'treasure-rail': { updated: date, changes, bytes: size, revision } }),
    ).slice(2, -2)
  const old = info(
    '2026-12-31T18:31:38.749Z',
    '野球とボウリングの距離、曲の中で猫が鳴く回数など、ひと目で選べる雑学を919問追加。計算や専門知識が必要な問題など869問を外し、全1,250問に入れ替えました。1回の冒険で写真付きの問題が3〜4問登場します。',
    8730364,
    previous,
  )
  for (const key of [row, cover, old, register, oldLink]) once(source, key)
  return source
    .replace(before, before.replace(previous, build))
    .replace(row, nextRow)
    .replace(register, register + archived)
    .replace(oldLink, '')
    .replace(cover, 'src="/dev/treasure-rail/tile.webp?v=' + build.slice(0, 12) + '"')
    .replace(
      old,
      info(
        updated,
        '「2択ラッシュ」に改名。最近のヒット曲やカラオケの定番で、曲名やフレーズを何回歌うか当てる問題など75問を追加。全1,325問。',
        bytes,
        build,
      ),
    )
}

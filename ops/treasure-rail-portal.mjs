// Patch this game's existing authenticated row and accepted revision only.
// All other resources come from the current asobiroom-dev deployment.
export function updateRail(source, build, bytes, updated) {
  const previous = '1516b39297b376c372c7f38da64186985144b8d3'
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
    "{id:'treasure-rail',title:'トロッコアドベンチャー',genre:'二択クイズ・1人｜5秒で選び、分岐の先の黄金神殿へ',href:'/dev/treasure-rail/',devStatus:'fix'}"
  const cover = 'src="/dev/treasure-rail/tile.webp?v=' + previous.slice(0, 12) + '"'
  const info = (date, changes, size, revision) =>
    JSON.stringify(
      JSON.stringify({ 'treasure-rail': { updated: date, changes, bytes: size, revision } }),
    ).slice(2, -2)
  const old = info(
    '2026-12-29T19:16:49.935Z',
    '最終問題は財宝の扉まで一本橋をゆっくり渡ります。通常走行を高速で一定にし、冒険のBGMと上下逆方向に伸びる鎖を加えました。',
    3684004,
    previous,
  )
  for (const key of [row, cover, old]) once(source, key)
  return source
    .replace(before, before.replace(previous, build))
    .replace(cover, 'src="/dev/treasure-rail/tile.webp?v=' + build.slice(0, 12) + '"')
    .replace(
      old,
      info(
        updated,
        'レールの継ぎ目とカーブで視点が揺れます。失敗すると溶岩や川に浮かび、神殿では地下牢に落下。立体文字と衝撃音でゲームオーバーを演出します。',
        bytes,
        build,
      ),
    )
}

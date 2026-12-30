// Patch this game's existing authenticated row and accepted revision only.
// All other resources come from the current asobiroom-dev deployment.
export function updateRail(source, build, bytes, updated) {
  const previous = '1b3fb1ab1e1074019ad21e1afcb97ef3c5459a84'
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
    '2026-12-30T05:12:21.962Z',
    '鎖の出題板とカウント、正解の光を一新。カーブに火花が散り、川底で石の封印が割れ、宝箱から金貨が飛び出します。',
    3719193,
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
        '洞窟と密林では落ちるときだけ崖が現れます。溶岩への落下と川の滝を描き直し、ゲームオーバーに新しいジングルを加えました。',
        bytes,
        build,
      ),
    )
}

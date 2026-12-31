// Patch this game's existing authenticated row and accepted revision only.
// All other resources come from the current asobiroom-dev deployment.
export function updateRail(source, build, bytes, updated) {
  const previous = '1e237c19d68aacef0d92333039fd07a00d29d736'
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
  const nextRow = row.replace('5秒で選び、分岐の先の黄金神殿へ', '1問7.5秒、密林か氷山を抜けて宝物庫へ')
  const cover = 'src="/dev/treasure-rail/tile.webp?v=' + previous.slice(0, 12) + '"'
  const info = (date, changes, size, revision) =>
    JSON.stringify(
      JSON.stringify({ 'treasure-rail': { updated: date, changes, bytes: size, revision } }),
    ).slice(2, -2)
  const old = info(
    '2026-12-31T12:06:46.541Z',
    '密林で崖を離れてから着水するまでを2.06秒に延長しました。赤と金の立体ロゴに替え、左下には今の問題が金色、正解済みの問題が赤く光る5つのランプを付けました。',
    8138713,
    previous,
  )
  for (const key of [row, cover, old]) once(source, key)
  return source
    .replace(before, before.replace(previous, build))
    .replace(row, nextRow)
    .replace(cover, 'src="/dev/treasure-rail/tile.webp?v=' + build.slice(0, 12) + '"')
    .replace(
      old,
      info(
        updated,
        '氷の城の壁に気泡やひびを入れ、床に窓の光が映るようにしました。出発時の急降下は少し短くし、最高速度はそのままです。密林と氷山は冒険ごとに抽選。最終問題は宝箱か雪玉から登場。新作1,000問を加えて全1,200問、5カウントで7.5秒です。',
        bytes,
        build,
      ),
    )
}

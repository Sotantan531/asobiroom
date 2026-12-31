// Patch this game's existing authenticated row and accepted revision only.
// All other resources come from the current asobiroom-dev deployment.
export function updateRail(source, build, bytes, updated) {
  const previous = 'ccd9e0759a068d129b9305f09ee75ace76f13617'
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
    '2026-12-31T09:04:01.893Z',
    '落下中の「ヒューッ」という風切り音を高くしました。洞窟・密林・神殿それぞれの落下時間に合わせて、着地するまで音程が下がります。',
    7683461,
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
        '密林で崖を離れてから着水するまでを2.06秒に延長しました。赤と金の立体ロゴに替え、左下には今の問題が金色、正解済みの問題が赤く光る5つのランプを付けました。',
        bytes,
        build,
      ),
    )
}

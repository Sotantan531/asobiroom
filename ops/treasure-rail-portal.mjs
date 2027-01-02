// Refresh only the authenticated rail preview and its DEV listing.
export function updateRail(source, build, bytes, updated) {
  const previous = '4b6cc0afd80d15e49194fbcc444d50aca8da8613'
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
    "{id:'treasure-rail',title:'2択ラッシュ',genre:'二択クイズ・1人｜5カウント＋ブザー3回、トロッコで進む雑学5問',href:'/dev/treasure-rail/',devStatus:'fix'}"
  const cover = 'src="/dev/treasure-rail/tile.webp?v=' + previous.slice(0, 12) + '"'
  const info = (date, changes, size, revision) =>
    JSON.stringify(
      JSON.stringify({ 'treasure-rail': { updated: date, changes, bytes: size, revision } }),
    ).slice(2, -2)
  const old = info(
    '2027-01-01T20:23:37.000Z',
    '選択肢が飛び出す瞬間に音が駆け上がります。正解すると赤と金の文字が光り、鎖をかけた板に答えの解説が出ます。洞窟の石の門、密林の木々、氷壁のつらら、神殿と氷の城の回廊も作り込みました。',
    8910679,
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
        '左右の選択肢が正面を向いたまま、奥からまっすぐゆっくり大きくなります。札が止まってから5カウントが始まります。',
        bytes,
        build,
      ),
    )
}

// Refresh only the authenticated rail preview and its DEV listing.
export function updateRail(source, build, bytes, updated) {
  const previous = 'a6e3e0dc16b1b65a8ab74bc34d8f76c578aeef22'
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
    '2027-01-01T14:23:22.000Z',
    'カウントの数字が短い電子音とともに現れ、手前に広がって消えます。カーブの後は太鼓の一打で曲が止まり、崖から落ちると着地に向かって風切り音が強まります。',
    9019538,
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
        '選択肢が飛び出す瞬間に音が駆け上がります。正解すると赤と金の文字が光り、鎖をかけた板に答えの解説が出ます。洞窟の石の門、密林の木々、氷壁のつらら、神殿と氷の城の回廊も作り込みました。',
        bytes,
        build,
      ),
    )
}

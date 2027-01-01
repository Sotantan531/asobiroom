// Refresh only the authenticated rail preview and its DEV listing.
export function updateRail(source, build, bytes, updated) {
  const previous = '0221ae26ae83a8a9d30213bf892d90ff55de4427'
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
    '2027-01-01T04:57:03.000Z',
    '出発時の急降下を調整。暗い坑道をゆっくり進んだあと、風切り音とともに縦穴を加速しながら下り、溶岩のすぐ上を駆け抜けます。',
    8944054,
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
        '分岐の通路を狭くし、選んだレールに沿ってグッと曲がるようにしました。崖を飛び出すと視点が下を向き、破片と一緒に溶岩や川、氷の湖へ落ちていきます。',
        bytes,
        build,
      ),
    )
}

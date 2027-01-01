// Refresh only the authenticated rail preview and its DEV listing.
export function updateRail(source, build, bytes, updated) {
  const previous = '28590a992cd15e31ed47709b49118efaa13d9e5e'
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
    "{id:'treasure-rail',title:'2択ラッシュ',genre:'二択クイズ・1人｜1問7.5秒、トロッコで駆け抜ける雑学5問',href:'/dev/treasure-rail/',devStatus:'fix'}"
  const nextRow = row.replace('1問7.5秒、トロッコで駆け抜ける雑学5問', '5カウント＋ブザー3回、トロッコで進む雑学5問')
  const cover = 'src="/dev/treasure-rail/tile.webp?v=' + previous.slice(0, 12) + '"'
  const info = (date, changes, size, revision) =>
    JSON.stringify(
      JSON.stringify({ 'treasure-rail': { updated: date, changes, bytes: size, revision } }),
    ).slice(2, -2)
  const old = info(
    '2026-12-31T23:25:56.632Z',
    '「2択ラッシュ」に改名。最近のヒット曲やカラオケの定番で、曲名やフレーズを何回歌うか当てる問題など75問を追加。全1,325問。',
    8939630,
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
        'カウントが奥から現れ、手前に大きく広がって消えるように。電子音で5カウントを知らせ、そのあとのブザーが3回鳴り終わるまで選べます。',
        bytes,
        build,
      ),
    )
}

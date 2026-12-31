// Patch this game's existing authenticated row and accepted revision only.
// All other resources come from the current asobiroom-dev deployment.
export function updateRail(source, build, bytes, updated) {
  const previous = 'cfe9860808d1d547eb56eba11129bec0287c445d'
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
    "{id:'treasure-rail',title:'トロッコアドベンチャー',genre:'二択クイズ・1人｜1問7.5秒、密林か氷山を抜けて宝物庫へ',href:'/dev/treasure-rail/',devStatus:'fix'}"
  const nextRow = row.replace('1問7.5秒、密林か氷山を抜けて宝物庫へ', '1問7.5秒、雑学クイズ5問で宝物庫へ')
  const cover = 'src="/dev/treasure-rail/tile.webp?v=' + previous.slice(0, 12) + '"'
  const info = (date, changes, size, revision) =>
    JSON.stringify(
      JSON.stringify({ 'treasure-rail': { updated: date, changes, bytes: size, revision } }),
    ).slice(2, -2)
  const old = info(
    '2026-12-31T15:16:24.431Z',
    '氷の城の壁に気泡やひびを入れ、床に窓の光が映るようにしました。出発時の急降下は少し短くし、最高速度はそのままです。密林と氷山は冒険ごとに抽選。最終問題は宝箱か雪玉から登場。新作1,000問を加えて全1,200問、5カウントで7.5秒です。',
    8277876,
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
        '野球とボウリングの距離、曲の中で猫が鳴く回数など、ひと目で選べる雑学を919問追加。計算や専門知識が必要な問題など869問を外し、全1,250問に入れ替えました。1回の冒険で写真付きの問題が3〜4問登場します。',
        bytes,
        build,
      ),
    )
}

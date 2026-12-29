// Update only this game's existing authenticated gateway and portal row.
// Input must be the live DEV source, with all sibling modules kept byte-identical.
export function updateRail(source, build, bytes, updated) {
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
  const start = once(source, '    // Begin preview treasure-rail')
  const end = once(source, '    // End preview treasure-rail') + '    // End preview treasure-rail'.length
  const before =
    "if(!res.ok||res.headers.get('X-Preview-Build')!=='5e6b91e12929bd77aa3e2621cfeec3b29f20baf1')"
  if (
    start <= i ||
    once(source, before) < end ||
    !source.slice(i, start).includes("if(!['GET','HEAD'].includes(req.method))")
  )
    throw Error('check order')
  // The previous overlay is already included in express/ with its original save formats.
  let result = source.slice(0, start) + source.slice(end)
  result = result.replace(before, "if(!res.ok||res.headers.get('X-Preview-Build')!=='" + build + "')")
  const row =
    "{id:'treasure-rail',title:'トロッコラッシュ！',genre:'二択クイズ・1人｜5つの分岐を走り抜けよう',href:'/dev/treasure-rail/',devStatus:'dev'}"
  const anchor = 'const byId = new Map([...portalOnly,...games].map(g=>[g.id,g]));'
  const cover = 'src="/dev/treasure-rail/tile.webp"'
  const info = JSON.stringify(
    JSON.stringify({
      'treasure-rail': {
        updated: '2026-12-27T23:06:10.641Z',
        changes:
          '星図の特急で路線を選び、橋が崩れたら線路をつなごう。5匹の星の仲間と日替わり問題や交代リレー。',
        bytes: 1700749,
        revision: '7407e3eb6747b5c757fdf71ec1fdbb17231d723d',
      },
    }),
  ).slice(2, -2)
  for (const needle of [row, cover, anchor, info]) once(result, needle)
  return result
    .replace(
      row,
      "{id:'treasure-rail',title:'トロッコアドベンチャー',genre:'二択クイズ・5問連続正解で黄金神殿へ｜星図の特急は1〜4人',href:'/dev/treasure-rail/',devStatus:'fix'}",
    )
    .replace(anchor, anchor + "\n  byId.set('treasure-rail',portalOnly.find(g=>g.id==='treasure-rail'));")
    .replace(cover, 'src="/dev/treasure-rail/tile.webp?v=' + build.slice(0, 12) + '"')
    .replace(
      info,
      JSON.stringify(
        JSON.stringify({
          'treasure-rail': {
            updated,
            changes:
              '一人称で溶岩洞窟から黄金神殿へ。第4問の落下と救出、太陽の扉を追加。星図の特急と練習も遊べます。',
            bytes,
            revision: build,
          },
        }),
      ).slice(2, -2),
    )
}

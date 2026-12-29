import {gems} from './ride.mjs'
const shapes={
  map:'M3 5L9 3L15 6L21 4V19L15 21L9 18L3 20Z M9 3V18 M15 6V21',
  star:'M12 2L15 8.5L22 9.5L17 14L18.5 21.5L12 18L5.5 21.5L7 14L2 9.5L9 8.5Z',
  clock:'M6 3H18 M6 21H18 M7 3V6C7 10 12 10 12 12C12 14 7 14 7 18V21 M17 3V6C17 10 12 10 12 12C12 14 17 14 17 18V21',
  train:'M5 15V6Q5 3 8 3H16Q19 3 19 6V15Q19 17 17 17H7Q5 17 5 15 M6 10H18 M7 21L10 17 M17 21L14 17 M9 13H10 M14 13H15',
  film:'M3 4H21V20H3Z M8 4V20 M16 4V20 M8 12H16 M3 9H8 M3 15H8 M16 9H21 M16 15H21',
  book:'M3 5Q6 2 12 6Q18 2 21 5V19Q17 17 12 20Q7 17 3 19Z M12 6V20',
  repair:'M4 5H20 M4 12H20 M4 19H20 M8 3V21 M16 3V21',
  path:'M2 18H7Q12 18 12 13V11Q12 6 17 6H21 M18 3L21 6L18 9',
  day:'M3 6H21V20H3Z M3 10H21 M7 3V8 M17 3V8 M8 15H10 M14 15H16',
  arrow:'M4 12H19 M13 6L19 12L13 18',
}
export const icon=name=>`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${shapes[name]}"/></svg>`
const pair=inside=>[-1,1].map(s=>`<g transform="translate(40 0)scale(${s} 1)">${inside}</g>`).join('')
const ears=[
  '<path d="M6 30Q12 8 28 11Q32 28 20 39" fill="#16ceaa"/><path d="M13 26Q18 18 23 18Q22 26 15 30Z" fill="#b6fff4" stroke="none"/>',
  '<path d="M4 32L28 8Q34 24 25 43Z" fill="#fa8d25"/><path d="M11 30L25 17L20 35Z" fill="#481e44" stroke="none"/>',
  '<path d="M5 34Q2 3 18 4Q31 7 19 36Z" fill="#b3dffc"/><path d="M10 27Q11 9 16 11Q21 10 16 30Z" fill="#ed85ac" stroke="none"/>',
  '<path d="M0 28L12 6L16 21L23 11L25 39Z" fill="#ffbc36"/>',
  '<path d="M20 46Q39 33 36 48Q30 63 19 62Z" fill="#8c76e1"/>'
]
const highlights=[
  '<path d="M8 38Q30 46 22 58Q14 63 9 48Z" fill="#0c9a95"/>',
  '<path d="M5 44Q18 50 31 39L26 51L32 55L9 60Z" fill="#fff1d8" stroke="none"/>',
  '<ellipse cx="18" cy="51" rx="5.7" ry="3" fill="#eb86a2" stroke="none"/>',
  '<path d="M20 33L34 28L28 37L36 40L21 49" fill="#f06838"/>',
  '<path d="M0 22Q0 9 12 11Q8 19 0 22" fill="#93f7ff"/>',
]
const nose=[
  '<path d="M33 47L40 43L47 47L40 53Z" fill="#ffb435"/>',
  '<path d="M36 48Q40 45 44 48L40 52Z" fill="#133141"/>',
  '<path d="M36 47Q40 45 44 47L40 51Z" fill="#ef77a0"/><path d="M34 51Q38 56 40 51Q42 56 46 51"/>',
  '<ellipse cx="40" cy="50" rx="13" ry="7" fill="#ffdc9e"/><path d="M34 49H35 M45 49H46"/>',
  '<path d="M34 49Q40 56 46 49" stroke="#272741" stroke-width="2.5"/>'
]
export function face(i){
  const back=i===3?'':ears[i],front=i===3?ears[i]:''
  return `<svg class="stFriend" viewBox="0 0 80 80" aria-hidden="true">
    <g stroke="#152d4b" fill="none" stroke-width="2.6">
    ${pair(back)}<path fill="${gems[i]}" d="M40 20Q61 20 66 39Q75 66 40 68Q5 66 14 39Q19 20 40 20Z"/>
    ${pair(front)}<path d="M21 52Q40 33 59 52Q63 65 40 65Q17 65 21 52" fill="#fffbec" stroke="none"/>
    ${pair(highlights[i])}
    ${pair('<ellipse cx="13.5" cy="41" rx="4.3" ry="6" fill="#192137" stroke="none"/><circle cx="12.1" cy="39" r="1.6" fill="white" stroke="none"/>')}
    ${nose[i]}
    </g></svg>`
}
const points=[[25,57],[100,27],[174,55],[250,26],[324,55]]
export function chart(rows=[],next=-1){
  const route=points.map(([x,y])=>x+','+y).join(' ')
  const lights=points.map(([x,y],i)=>{
    const row=rows[i],shine=row?.ok||row?.fixed||i===next
    const star=row?.ok?'M0 -12L3 -4L12 -4L5 2L8 11L0 6L-8 11L-5 2L-12 -4L-3 -4Z':
      row?.fixed?'M-10 0H10 M-6 -7L-6 7 M6 -7L6 7':'M0 -10L9 0L0 10L-9 0Z'
    return `<g transform="translate(${x} ${y})">
      ${i===next?'<circle class="stPulse" r="21" fill="none" stroke="#ffdc72" stroke-width="2.2"/>':''}
      <circle r="15.5" stroke="${shine?'#ffd87a':'#6d879b'}" fill="#102039" stroke-width="2.2"/>
      <path d="${star}" stroke="${row?.fixed?'#ffda7c':gems[i]}" fill="${shine?gems[i]:'none'}" stroke-width="1.8"/>
    </g>`
  }).join('')
  const line=(points,color,w,dash='')=>`<polyline points="${points}" fill="none" stroke-width="${w}" stroke="${color}" ${dash}/>`
  return `<svg class="stChart" viewBox="0 0 350 80" aria-hidden="true">${line(route,'#704728',10)}
    ${line(route,'#f8ca85',7)}${line(route,'#263e56',4)}
    ${line(route,'#e8b25e',5,'stroke-dasharray="2 7"')}${lights}</svg>`
}

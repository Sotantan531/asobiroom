// Hand-drawn tokens share a round stone, two eyes and a moving accent.
const face=[
// Greeting paw, return arrow, sparkle, ribbon, flag, hourglass.
  '<path d="M34 13V5m6 11 6-7M38 21l8-1"/><path d="M8 34 3 27l2-5 6 4"/>',
  '<path d="M38 35c9-9 8-23-3-29-6-4-14-4-20-1m3 6-5-6 6-4"/>',
  '<path d="M37 2l2 8 7 3-7 2-2 7-3-7-7-2 7-3z" fill="#ffd169"/>',
  '<path d="M22 14C5 11 10 1 16 4l6 8 7-8c6-3 10 8-7 10z" fill="#fe8a80"/>',
  '<path d="M33 25V3l12 5-12 4" fill="#f9ae43"/><path d="M5 12h6M7 5l4 4"/>',
  '<path d="M32 4h13c0 9-6 8-6 11s6 2 6 10H32c0-8 5-7 5-10s-5-3-5-11z" fill="#c2ecf2"/>'
];
const colors=['#8ad7c6','#9ac9fb','#ffc765','#f69891','#cbb2f1','#f8ddb0'];
export function stone(node,id){
  if(!face[id])return;
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('viewBox','0 0 48 48');
  svg.setAttribute('aria-hidden','true');
  // Only the six static paths above are inserted into the SVG.
  svg.innerHTML='<g fill="none" stroke="#193743" stroke-linecap="round" stroke-linejoin="round" stroke-width="2.35">'+
    '<ellipse cx="21" cy="38" rx="16" ry="4" fill="#163d32" opacity=".22" stroke="none"/>'+
    '<path d="M5 29C5 7 36 7 37 29c1 15-33 15-32 0z" fill="'+colors[id]+'"/>'+
    '<path d="M12 21l4-3" stroke="#fff"/><path d="'+(id===5?'M13 30h4m8 0h4':'M15 27v2m12-2v2')+'"/>'+
    '<path d="'+(id===5?'M19 34h4':'M18 32q3 3 6 0')+'"/>'+face[id]+'</g>';
  node.prepend(svg);
}

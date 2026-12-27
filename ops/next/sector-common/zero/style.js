export const skin=`
dialog.zero-play {
  width:min(1536px,100vw); height:min(1000px,100dvh); max-height:none; margin:auto; padding:0;
  border:1px solid #435957; border-radius:3px; overflow:auto; color:#e9e4d7; background:#0c1d20;
  --paper:#ede8da; --dim:#b4c9c5; --mint:#87ebcc; --gold:#f2ce8d; --line:#45625d;
  --accent:#e6bd7a; --dark:#071416; --page:clamp(14px,2.4vw,34px);
}
dialog.zero-play>.body,dialog.zero-play>.top,.zero [hidden] {display:none!important}
.zero {min-height:100%;height:100%;display:grid;grid-template-rows:auto 1fr;font:15px/1.65 system-ui,sans-serif;letter-spacing:.022em;
  padding:max(0px,env(safe-area-inset-top)) max(0px,env(safe-area-inset-right)) max(0px,env(safe-area-inset-bottom)) max(0px,env(safe-area-inset-left))}
.zero :is(button,input) {font:inherit;color:inherit}
.zero :is(h1,h2,h3,h4,p,small,strong,time,b) {line-height:inherit;padding:0;margin:0;display:block}
.zero p,.zero h2,.zero h3 {text-align:left}
.zero .eyebrow {color:var(--gold);font:600 12px/1.46 monospace;letter-spacing:.16em}
.zero button {
  border-radius:4px;border:1px solid var(--line);background:#123136;min-height:46px;min-width:0;
  font:600 14px/1.45 system-ui;letter-spacing:.025em;padding:8px 13px;touch-action:manipulation;
  box-shadow:inset 0 1px 0 #fff1;transition:background .14s,border-color .14s,box-shadow .14s;
}
.zero button:disabled {color:#94aba7;cursor:default;background:#15272a;border-color:#334b48;box-shadow:none}
.zero button:focus-visible {outline:3px solid #efffd6;outline-offset:-4px}
.zero button.primary:not(:disabled) {color:#21190f;background:#eac385;border-color:#f8ddab;box-shadow:inset 0 1px 0 #fff6}
.zero button:active:not(:disabled) {box-shadow:inset 0 0 0 3px #0003}
@media(hover:hover){
  .zero button:hover:not(:disabled) {background:#244749;border-color:#84aca0}
  .zero button.primary:hover:not(:disabled) {background:#f4d59d}
}
.zero .frame {
  display:flex;align-items:center;gap:7px;padding:9px var(--page);border-bottom:1px solid var(--line);background:#0b1a1d;
}
.zero .frame h2 {display:flex;align-items:center;gap:12px;flex:1;color:#f8e6c3;
  font:600 clamp(18px,2vw,28px)/1.22 "Yu Mincho",serif;letter-spacing:.12em;white-space:nowrap}
.zero .frame h2 b {font:normal 1.2em/1.16 Georgia,serif;letter-spacing:0;color:#e3b46d}
.zero .frame button {min-height:40px;background:#0e2427;font-size:13px;padding:6px 12px}
.zero .frame button[aria-pressed="true"] {color:var(--mint)}
.zero .deck {display:grid;grid-template-columns:1fr clamp(366px,34vw,494px);min-height:0}
.zero .finder {position:relative;touch-action:none;overflow:hidden;background:#020a0b;user-select:none;cursor:grab;min-width:0}
.zero .finder:active {cursor:grabbing}
.zero .finder canvas {display:block;position:absolute;inset:0;width:100%;height:100%;touch-action:none}
.zero .finder::after {position:absolute;inset:0;content:"";pointer-events:none;background:radial-gradient(ellipse at center,transparent 48%,#0209079c 100%)}
.zero .finder .loc {position:absolute;z-index:1;left:15px;top:15px;color:#f1eada;
  background:#071415d4;border:1px solid #54736894;border-left:3px solid var(--accent);padding:6px 11px;
  font:700 14px/1.44 "Yu Mincho",serif;letter-spacing:.11em;pointer-events:none}
.zero .finder .medium {position:absolute;z-index:2;top:15px;right:14px;padding:5px 10px;
  color:var(--dim);background:#051716ee;font:12px/1.4 system-ui;pointer-events:none}
.zero .finder button {position:absolute;z-index:2;top:50%;background:#102328cb;border:1px solid #9cbab588;
  color:#ebd5ae;font:normal 32px/1.18 Georgia,serif;padding:0;width:46px;min-height:64px;transform:translateY(-50%)}
.zero .finder .prev {left:14px}
.zero .finder .next {right:14px}
.zero .casepanel {display:flex;flex-direction:column;padding:var(--page);border-left:1px solid #4f665e;
  background:#0c1d20;overflow-y:auto;overscroll-behavior:contain}
.zero .console {margin:auto 0}
.zero .console h3 {font:700 clamp(22px,2.3vw,32px)/1.44 "Yu Mincho",serif;letter-spacing:.05em;margin:5px 0 10px}
.zero .console .lead {line-height:1.82;color:#cbd7cf;font-size:15px}
.zero .row {display:flex;gap:7px;margin-top:10px;align-items:stretch}
.zero .row>* {flex:1}
.zero .row button span {display:block;color:var(--dim);font-size:12px;font-weight:500}
.zero .row button.step {font:600 22px/1.38 Georgia,serif}
.zero .row button.step:enabled {background:#19413c;color:#b9f4dc;border-color:#4a8c7c}
.zero .row button.step:enabled:hover {border-color:var(--mint)}
.zero .pipes {display:grid;grid-template-columns:repeat(5,1fr);gap:6px;margin:20px 0 8px}
.zero .pipes button {position:relative;display:flex;flex-direction:column;align-items:center;gap:3px;
  padding:9px 0;background:#09171a;border-color:#3c5756;color:var(--dim);font:600 12px/1.45 monospace}
.zero .pipes button b {font:700 25px/1.21 Georgia,serif;color:var(--paper)}
.zero .pipes button.ok b {color:var(--mint)}
.zero .pipes button[aria-pressed="true"] {color:var(--gold);background:#44361f;border-color:#e6be7f}
.zero .pipes button[aria-pressed="true"] b {color:var(--gold)}
.zero .pipes button.ok::after {content:"";position:absolute;right:4px;top:4px;width:5px;height:5px;border-radius:100%;background:var(--mint)}
.zero .reading {font:600 15px/1.58 system-ui;color:var(--gold)}
.zero .ticker {font:500 13px/1.58 system-ui;color:var(--mint);margin:14px 0 0;white-space:pre-line}
.zero .ticker:empty {display:none}
.zero .ticker.error {color:#ffb991}
.zero .tape {padding:12px 10px;display:grid;grid-template-columns:2.5em 1fr;align-items:center;gap:9px 7px;
  margin:12px 0;color:#b6cec8;background:#071619;font:600 13px/1.43 system-ui}
.zero .track {display:grid;grid-template-columns:repeat(8,1fr);gap:4px}
.zero .track i {display:block;aspect-ratio:1;height:auto;max-height:27px;position:relative;background:#0d2529;border:1px solid #334442}
.zero .track i.active {border:2px solid #ffd38d}
.zero .track i.mark::after {content:"";position:absolute;inset:18%;border-radius:50%;background:var(--gold)}
.zero .track.current i.mark::after {background:var(--mint)}
.zero .track.current i.pending {border-style:dotted;border-color:#83a199;background:transparent}
.zero .handbook {position:absolute;inset:0;z-index:4;background:#020909d5;padding:18px;display:flex;overflow:auto;overscroll-behavior:contain}
.zero .handbook article {padding:clamp(16px,3vw,31px);border:1px solid #58746d;background:#0f2529;margin:auto;width:min(480px,100%)}
.zero .handbook h3 {font:700 23px/1.42 "Yu Mincho",serif;margin:3px 0 13px}
.zero .handbook p {margin:0 0 15px;color:#d2ddd5;white-space:pre-line}
.zero .handbook button {width:100%}
.zero .status {margin-top:21px;padding-top:11px;border-top:1px solid #38514e;display:flex;align-items:center;justify-content:space-between;gap:6px;color:#a2bab4;font-size:12px}
.zero .status span:last-child {color:var(--gold)}
.zero .finish .lead {white-space:pre-line;line-height:2.0}
.zero .finish .row {flex-wrap:wrap}
.zero .finish button {flex-basis:100%}
.zero .finish .row button.skip {background:none;border:none;box-shadow:none;color:#b1c7c2;text-decoration:underline}
@media(max-width:810px) and (orientation:portrait),(max-width:550px) {
  .zero .deck {display:grid;grid-template-columns:1fr;grid-template-rows:minmax(194px,1fr) min-content;min-height:100%}
  .zero .finder {min-height:194px}
  .zero .casepanel {border-left:0;border-top:1px solid #506b61;overflow-y:visible;padding:14px var(--page)}
  .zero .frame {padding:7px 10px;gap:5px}
  .zero .frame button {padding:6px 9px;font-size:12px}
  .zero .frame h2 {font-size:19px;letter-spacing:.06em;gap:6px}
  .zero .console h3 {font-size:22px;margin:2px 0 4px}
  .zero .console .lead {font-size:14px;line-height:1.64}
  .zero .pipes {margin:10px 0 5px}
  .zero .pipes button {padding:7px 0;gap:1px}
  .zero .pipes button b {font-size:22px}
  .zero .status {margin-top:11px;padding-top:8px}
  .zero .ticker {margin-top:8px}
  .zero .tape {margin:8px 0;padding:9px 8px;gap:5px}
  .zero .track i {max-height:21px}
}
@media(max-height:710px),(max-width:365px) {
  .zero .frame {padding:4px 7px;gap:4px}
  .zero .frame h2 {font-size:17px;letter-spacing:0;gap:4px}
  .zero .frame button {padding:4px 8px;min-height:38px;font-size:12px}
  .zero .casepanel {padding:10px 12px}
  .zero .finder .loc {font-size:12px;top:8px;left:8px;padding:4px 7px}
  .zero .finder .medium {top:8px;right:8px;padding:3px 6px}
  .zero .finder button {min-height:45px;width:39px}
  .zero .finder .prev {left:6px}
  .zero .finder .next {right:6px}
  .zero .console .eyebrow {font-size:11px;line-height:1.3}
  .zero .console h3 {font-size:19px;line-height:1.32;margin:1px 0 4px}
  .zero .console .lead {font-size:13px;line-height:1.5}
  .zero .pipes {margin:7px 0 4px;gap:4px}
  .zero .pipes button {padding:4px 0;gap:1px;line-height:1.2}
  .zero .pipes button b {font-size:20px}
  .zero .reading {font-size:13px}
  .zero .row {gap:5px;margin-top:6px}
  .zero .row button {padding:4px;min-height:39px;font-size:13px}
  .zero .row button.step {font-size:18px;line-height:1.2}
  .zero .row button span {font-size:11px}
  .zero .tape {margin:6px 0;padding:6px;gap:5px}
  .zero .track i {max-height:17px}
  .zero .ticker {margin-top:6px;font-size:12px}
  .zero .status {margin-top:6px;padding-top:5px;font-size:11px}
  .zero .finish .lead {line-height:1.67}
  .zero .finish .row button {flex-basis:auto}
}
@media(max-height:530px) and (orientation:landscape){
  .zero .deck {grid-template-columns:1fr clamp(273px,43vw,375px)}
  .zero .casepanel {padding:7px 10px}
  .zero .console .eyebrow {display:none}
  .zero .console h3 {font-size:17px;margin:0 0 2px}
  .zero .console .lead {font-size:12px}
  .zero .pipes {margin:4px 0}
  .zero .pipes button {padding:3px 0;min-height:40px}
  .zero .reading {font-size:12px}
  .zero .row {margin-top:4px}
  .zero .row button {font-size:12px}
  .zero .row button.step {font-size:15px}
  .zero .ticker {margin-top:5px}
  .zero .frame {padding:1px 10px}
  .zero .status {border:0;padding:0}
  .zero .finish .lead {line-height:1.6}
}
@media(max-height:600px) and (orientation:portrait) {
  .zero .deck {grid-template-rows:minmax(173px,1fr) min-content}
  .zero .finder {min-height:173px}
  .zero .casepanel {padding-block:7px}
}
@media(min-width:551px) and (max-height:345px) and (orientation:landscape){
  .zero .status {position:absolute;left:calc(112px + env(safe-area-inset-left));top:calc(4px + env(safe-area-inset-top));
    margin:0;gap:0;display:grid;line-height:1.45}
}
@media(prefers-reduced-motion:reduce){.zero button{transition:none}}
`;

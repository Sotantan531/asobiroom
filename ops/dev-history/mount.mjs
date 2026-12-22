// Pure build step. Takes the current protected analytics source, never its
// credentials, and replaces only the play history handler and its client branch.
import { monitorHistory } from './history-client.mjs';

export function mountHistory(source) {
  const start = 'export async function history(req,env){';
  const end = '\n}\n';
  const script = 'export function liveScript(){return new Response(';
  function unique(marker) {
    const pos = source.indexOf(marker);
    if (pos < 0 || source.indexOf(marker, pos + 1) !== -1)
      throw Error('Unexpected analytics module. Inspect current DEV before updating.');
    return pos;
  }
  const first = unique(start);
  const last = source.indexOf(end, first) + end.length;
  const client = unique(script) + script.length;
  const old = source.slice(first, last);
  if (
    last <= first ||
    last >= client ||
    !old.includes('FROM community_events') ||
    !old.includes("shell(req,'history'") ||
    !source.slice(client).startsWith('"\\n(()=>{') ||
    source.includes('./play-history.mjs')
  ) {
    throw Error('History entry point changed. Reconcile before deploying.');
  }
  const binding = "import { historyView } from './play-history.mjs';\n";
  const handler =
    'export function history(req,env){\n  return historyView(req,env,{H,GAMES,esc,fmt,opts,safeName,kpi,box,empty,badge,av,shell,filterBox});\n}\n';
  const prefix = "if(document.body.dataset.page==='history'){(" + monitorHistory.toString() + ')()}else ';
  return (
    binding +
    source.slice(0, first) +
    handler +
    source.slice(last, client) +
    JSON.stringify(prefix) +
    '+' +
    source.slice(client)
  );
}

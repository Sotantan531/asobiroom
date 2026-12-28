const svg=d=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+d+'"/></svg>';
export function layout(change,source){
  const page=change('index.html');
  page('    <link rel="stylesheet" href="./style.css" />',`    <link rel="stylesheet" href="./style.css" />
    <link rel="stylesheet" href="/dev/refresh/next/medal-pusher/entrance.css" />
    <link rel="stylesheet" href="/dev/refresh/next/medal-pusher/hall.css" />`);
  page('            \'ボールを手前に落とすと',`            '左の角度は Q・W、右は E・R。Shift と同時で10°ずつ調整。通常台や今月の台で記念メダルを集め、遊園地で好きな刻印を選べます。',
            'ナイトパレードは18枚。左右の目標角に合わせて、3秒ごとに変わる水色の穴を狙います。投入の約0.62秒後に射出した角度で判定。',
            'ボールを手前に落とすと`);
  page('時間制限なし。無料で何度でも補充できます。','通常台は時間制限なし。無料で何度でも補充できます。');
  page('          <p id="loadMessage"',`          <div class="night-actions">
            <button id="paradeGate" disabled>${svg('M19 17A9 9 0 0 1 7 4A9 9 0 1 0 19 17M17 3V11M13 7H21')}パレード</button>
            <button id="parkGate" disabled>${svg('M20 9A8 8 0 1 1 4 9A8 8 0 0 1 20 9M5 22L12 9L19 22M12 2V9M4 9H20M6 4L12 9L18 4')}遊園地<span id="medalOwned"></span></button>
          </div>
          <p id="loadMessage"`);
  for(const [k,v] of [['Score','回収'],['Supply','手持ち'],['Balls','ボール']]){
    page(v+'</span><strong', '<span id="counter'+k+'">'+v+'</span></span><strong');
  }
  page('<div id="status" role="status"></div>',`<div id="status" role="status"></div>
        <div id="checkpoint" hidden><span id="act"></span>
          <div id="timeLeft"><i></i></div><span id="hole"></span></div>
        <div id="notice" role="status" hidden></div>
        <div id="starter" role="status" hidden></div>`);
  for(const side of ['L','R']){
    page('<span>'+(side==='L'?'左':'右')+'レール</span>',`<span class="normalRail">${side==='L'?'左':'右'}レール</span>
            <span class="litRail" id="target${side}" hidden></span>`);
    page('<input id="aim'+side+'"',`<div class="arc"><i hidden></i><input id="aim${side}"`);
    page((side==='L'?'左':'右')+'レールの角度" />',(side==='L'?'左':'右')+'レールの角度" /></div>');
  }
  page('>成績\n          </button>', '><span id="showLabel">成績</span>\n          </button>');
  page('          <p class="tally">回収 <b id="tally">0</b> 枚</p>',`          <p class="tally"><span id="earnedLabel">回収</span><b id="tally">0</b><span id="unitLabel">枚</span></p>`);
  page('          <button id="resume"',`          <p id="newAwards"></p>
          <div id="arrival" role="status" hidden></div>
          <button id="resume"`);
  page('          <p id="saveInfo"',`          <div id="souvenirs">
            <button id="lookBack" hidden>リプレイ</button>
            <button id="print" hidden>写真を作る</button>
            <button id="visit" hidden>記念メダル</button>
            <button id="invite" hidden>挑戦状</button>
            <button id="monthly" hidden>月間リーグ</button>
          </div>
          <details id="report" hidden>
            <summary>区間ごとの角度と得点</summary>
            <p id="hint"></p>
            <table><caption>各区間の最高の射出と指定穴</caption>
              <thead><tr><th>区間</th><th>左レール</th><th>右レール</th><th>穴</th></tr></thead>
              <tbody id="reportBody"></tbody>
            </table>
            <p id="pickedUp"></p>
          </details>
          <div id="atRoom"></div>
          <p id="saveInfo"`);
  page('      <section id="error" hidden>', source('panels.html')+'      <section id="error" hidden>');
}

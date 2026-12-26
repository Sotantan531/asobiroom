from pathlib import Path
import json
games=[
('hanabi','花火の仕掛け人','夜空の光る玉が輪の中心に重なる瞬間、その列をタップ。45秒で何連続決められる？','左から  A・S・D  または  1・2・3','NIGHT BLOOM   /   45 SEC','#141330','#ffce72'),
('koori','流氷ペンギン便','上下左右にスワイプ！ 氷山か端まで滑って魚を全部集め、赤い旗で止まろう。全12面。','矢印で移動　R やり直し　H ヒント','ICE POST   /   12 STAGES','#072e4d','#86f9ea'),
('sushi','すし屋の名人','注文を左から覚え、隠れたら同じ順でお皿をタップ。3回ミスする前に全12組に出そう！','上段は左から 1・2・3　下段は 4・5・6','SUSHI BAR   /   12 ORDERS','#103e39','#ffe1a3')]
out={}
for row in games:
 h=Path('index.html').read_text()
 for k,v in zip('id title desc keys tag bg accent'.split(),row):h=h.replace('@'+k,v)
 i=row[0]
 h=h.replace('src="./'+i+'.js"></script><script src="./shell.js">','>'+Path(i+'.js').read_text()+'\n'+Path('shell.js').read_text())
 Path(i+'.html').write_text(h)
 out[i]=h
Path('trio.mjs').write_text('export default '+json.dumps(out,ensure_ascii=False)+';')

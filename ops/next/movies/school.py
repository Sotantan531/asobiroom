"""既存の解答集と正規の判定を用いて、調査船・星継ぎ鉄道・クイズを撮る。"""
import datetime
import json
from holiday import ready


def game_view(s,seed):
    # The portal bar uses 56 px at this size. Keep all prompts and buttons
    # inside the game viewport, with the same scale across the four titles.
    p=s.setup(896,560,clock=True,seed=seed)
    s.clip=(0,56,896,504)
    return p


def quiz(s):
    anchor='const changed=skin!==m.index;'
    s.src.patch('next/quiz/runner.js',anchor,
        anchor+'window.__movieQuiz={index:m.index,key:item.key,prompt:q.q};')
    p=game_view(s,105522)
    s.goto()
    door=p.locator('#studioDoor')
    ready(p,door)
    door.click(force=True)
    ctrl=lambda label:p.locator('[data-quiz] #'+label)
    start=ctrl('options').locator('button.primary')
    ready(p,start)
    ctrl('stage').locator('canvas').nth(1).wait_for(state='attached')
    p.clock.fast_forward(300)
    start.click(force=True)
    p.clock.fast_forward(70)
    assert ctrl('frame').get_attribute('data-screen')=='play'
    rush=s.name=='choice-ten'
    offsets=[12,46,81] if rush else [8,28,48,71]
    def touch(i):
        if i not in offsets:return
        info=p.evaluate('__movieQuiz')
        words=ctrl('answers').locator('button')
        key=info['key']
        slot=key
        if not rush and i!=offsets[-1]:
            slot=next(index for index in range(words.count())
                      if index!=key and words.nth(index).is_enabled())
        item=words.nth(slot)
        assert item.is_enabled(),(info,i)
        name=item.locator('span').inner_text()
        item.click(force=True)
        judge=ctrl('answerText').inner_text()
        s.note('答えを押す',play=info,answer=name,ruling=judge[:76])
        want_miss=not rush and i==offsets[-1]
        assert '正解' in judge and ('不正解' in judge)==want_miss,judge
    s.collect(105 if rush else 111,p.clock.fast_forward,touch)


def train(s):
    html=s.src.files['next/five-bomber/index.html']
    bank=json.JSONDecoder().raw_decode(html.split('const bank=')[1])[0]
    answers={q['q']:[a['term'] for a in q['answers']] for q in bank}
    p=game_view(s,8100)
    s.goto()
    start=p.locator('#railStart')
    ready(p,start)
    start.click(force=True)
    p.clock.fast_forward(160)
    ready(p,p.locator('#railWord'))
    question=p.text_content('#railQuestion')
    words=answers[question][:5]
    assert len(set(words))==5
    s.note('星継ぎ鉄道の出発',question=question)
    def answer(i):
        turn=i//23
        part=i%23
        if turn>=5:return
        f=p.locator('#railWord')
        if part==4:
            assert f.is_enabled()
            f.fill(words[turn])
        if part==11:
            f.press('Enter')
            s.note('車両をつなぐ',n=turn+1,word=words[turn])
    s.collect(122,p.clock.fast_forward,answer)
    p.clock.fast_forward(1400)
    assert p.locator('#railReplay').is_visible()
    s.note('5語連結',words=words)


def dive(s):
    source='next/zero-dive/voyage.js'
    anchor="const question=h('h2','',q.q);"
    s.src.patch(source,anchor,anchor+'window.__movieQuestion={text:q.q,zeros:q.zeros};')
    p=game_view(s,414)
    # 12/26 uses a three-zero conversion and reaches the wreck on step five.
    p.clock.set_system_time(datetime.datetime(2026,12,26,7,0,tzinfo=datetime.timezone.utc))
    s.goto('#survey')
    part=lambda key:p.locator('#researchVessel #'+key)
    press=lambda key:part(key).click(force=True)
    ready(p,part('daily'))
    advance=p.clock.fast_forward
    for _ in range(50):
        advance(48)
        if '3D' in part('quality').inner_text():break
    assert '3D' in part('quality').inner_text()
    press('daily')
    ready(p,part('submit'))
    def correct():
        press('submit')
        ready(p,part('advance'))
        assert '正解！' in part('panel').inner_text()
    for i in range(4):
        q=p.evaluate('__movieQuestion')
        for j in range(q['zeros']):p.keyboard.press('0')
        correct()
        press('advance')
    for _ in range(10):advance(90)
    q=p.evaluate('__movieQuestion')
    s.note('深海調査の5問目',**q)
    n=q['zeros']
    def inputs(i):
        if i in range(8,8+7*n,7):
            p.keyboard.press('0')
        if i==39:
            correct()
            s.note('正解して次の海域へ',solution=part('solution').inner_text())
        if i==65:
            press('studyLife')
            assert part('console').get_attribute('data-page')=='photo'
            s.note('海底カメラを構える')
        if i==80:press('focus0')
        if i==90:
            press('shutter')
            assert part('console').get_attribute('data-page')=='caught'
            s.note('撮影成功',name=part('panel h2').inner_text())
    assert n==3,q
    s.collect(117,advance,inputs)


def clip(s):
    return {'choice-ten':quiz,'dobon-quiz':quiz,'five-bomber':train,'zero-dive':dive}[s.name](s)

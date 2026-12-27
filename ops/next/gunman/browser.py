"""Only isolated DEV builds and ephemeral browser profiles."""
import os,sys,re,json
from pathlib import Path
from qa import run,matrix
from playwright.sync_api import expect

url='/dev/refresh/gunman.html'
key='asobiroom:next:save:gunman-express:v1'
book='asobiroom:next:v1:gunman'
el=lambda p,s:p.locator('#westernExpress').locator(s)
def press(p,k,m=False):
    node=el(p,'#'+k)
    (node.tap if m else node.click)()
def read(p,k):
    return el(p,'#'+k).inner_text()
def get(p,k=key):
    return p.evaluate('key=>JSON.parse(localStorage.getItem(key))',k)
def ready(p,name):
    el(p,'#line[data-page='+name+']').wait_for()
def launch(t,size=(390,844),route='',**kw):
    p=t.launch(url+route,w=size[0],h=size[1],**kw)
    if route:p.locator('#westernExpress').wait_for()
    else:p.locator('#expressStart').wait_for()
    return p
def dims(p,name):
    rows=p.locator('#westernExpress').evaluate("""node=>{
      const r=node.shadowRoot;
      const list=[...r.querySelectorAll('#screening,#panel,#action,#range,#desk,#sign,#project,.rail,#line,button,#score,#stat,.brand')];
      return list.filter(n=>n.offsetWidth&&n.scrollWidth>n.clientWidth+2)
        .map(n=>[n.id,n.className,n.innerText.slice(0,50),n.clientWidth,n.scrollWidth]);
    }""")
    assert not rows,(name,rows)
def matrix_test(t):
    for w,h in matrix:
        p=launch(t,(w,h))
        m=max(w,h)<=1024
        tag=f'{w}x{h}-'
        t.snap(p,tag+'old')
        b=p.locator('#expressStart')
        (b.tap if m else b.click)()
        ready(p,'menu')
        dims(p,'menu')
        t.snap(p,tag+'menu')
        press(p,'choose',m);ready(p,'stations');dims(p,'stations')
        t.snap(p,tag+'stations')
        press(p,'board',m);ready(p,'play');dims(p,'play')
        t.snap(p,tag+'range')
        b=el(p,'#pads button').nth(1)
        (b.tap if m else b.click)()
        expect(el(p,'#advance')).to_be_visible()
        dims(p,'miss')
        t.snap(p,tag+'miss')
        press(p,'leave',m)
        ready(p,'menu')
        assert get(p)['partial'][0]['shots'][0]['lane']==1
        print(tag,'classic > menu > route > shot > preserve PASS')
        p.context.close()
def gl_test(t):
    for w,h in [(1366,768),(390,844),(844,390)]:
        p=launch(t,(w,h),'#express',reduce=False)
        ready(p,'menu')
        expect(el(p,'#quality')).to_contain_text('3D',timeout=22000)
        t.snap(p,f'{w}-gl-menu')
        press(p,'quality');press(p,'quality')
        expect(el(p,'#quality')).to_contain_text('3D',timeout=22000)
        press(p,'board')
        expect(el(p,'#cue')).to_contain_text('FIRE',timeout=18000)
        # Separate the photo run from the timed input. Saving a PNG on
        # SwiftShader may take longer than the entire three second window.
        p.wait_for_timeout(170)
        p.keyboard.press('g')
        el(p,'#advance').wait_for()
        first=read(p,'cue')
        assert 'ms' in first,(w,first)
        print(w,first)
        t.snap(p,f'{w}-gl-land')
        press(p,'advance')
        expect(el(p,'#cue')).to_contain_text('FIRE',timeout=18000)
        t.snap(p,f'{w}-gl-fire')
        press(p,'leave')
        press(p,'rangeGuide');press(p,'swap')
        expect(el(p,'#quality')).to_contain_text('3D',timeout=22000)
        press(p,'train')
        expect(el(p,'#cue')).to_contain_text('FIRE',timeout=18000)
        t.snap(p,f'{w}-gl-switch')
        p.context.close()
def main():
    cmd=sys.argv[4]
    with run(webgl=cmd=='gl',arena=cmd in ('online','flow')) as t:
        if cmd=='matrix':matrix_test(t)
        elif cmd=='gl':gl_test(t)
        else:checks(t,cmd)

def fire(p,quick=False):
    expect(el(p,'#sign')).to_have_attribute('data-step','go',timeout=10000)
    p.wait_for_timeout(147 if quick else 302)
    i=el(p,'#pads').evaluate("""n=>{
      const mark=n.getRootNode().querySelector('#cue').textContent.trim().slice(-1)
      return [...n.querySelectorAll('b')].findIndex(b=>b.textContent===mark)
    }""")
    assert i!=-1
    if p.viewport_size['width']==390 and not quick:el(p,'#pads button').nth(i).tap()
    else:p.keyboard.press('fgh'[i])
    return i
def train(t):
    a=launch(t,(390,844),'#express')
    ready(a,'menu')
    press(a,'board',True)
    fire(a)
    press(a,'advance',True)
    el(a,'#pads button').nth(1).tap()
    expect(el(a,'#cue')).to_have_text('おてつき')
    a.reload()
    press(a,'resume',True)
    assert read(a,'progress')=='3 / 5'
    for j in range(3):
        assert fire(a)==1
        press(a,'advance',True)
    ready(a,'result')
    print('results',read(a,'panel'))
    assert get(a)['stars'][0]==2 and get(a,book)['n']==1
    t.snap(a,'result-resume')
    press(a,'playback')
    el(a,'#takes button').nth(0).click();press(a,'freeze');press(a,'angle')
    dims(a,'replay')
    t.snap(a,'replay-close')
    press(a,'movie')
    expect(a.locator('[data-next-modal] video')).to_be_visible(timeout=16000)
    a.locator('[data-next-modal] video').evaluate('(v)=>v.play()')
    a.wait_for_timeout(510)
    assert a.locator('[data-next-modal] video').evaluate('(v)=>v.videoWidth>0&&v.currentTime>0')
    t.snap(a,'film')
    a.locator('[data-next-modal] .close').click()
    press(a,'leave')
    press(a,'sendLink')
    field=a.locator('[data-next-modal] input[readonly]')
    link=field.input_value()
    assert link.startswith(t.origin+url+'#ch=')
    a.locator('[data-next-modal] .close').click()
    b=launch(t,(1366,768),'#'+link.split('#',1)[1])
    ready(b,'invite')
    source=get(a)['history'][0]
    assert format(sum(1100-x['ms'] if x['ms']>100 and x['ms']<860 else 0 if x['ms']<100 else 240 for x in source['shots']),',') in read(b,'panel')
    press(b,'accept')
    fire(b)
    b.wait_for_function('k=>!!localStorage.getItem(k)',arg=key)
    same=get(b)['partial'][0]
    assert same['seed']==source['seed'] and same['station']==source['station']
    b.context.close()
    press(a,'travel')
    fire(a)
    press(a,'leave')
    press(a,'month');press(a,'race')
    for j in range(5):
        idx=fire(a,True)
        print('monthly',j,idx,read(a,'cue'))
        press(a,'advance')
    ready(a,'result')
    t.snap(a,'month-result')
    press(a,'send')
    action(a,'この得点で参加する').click()
    expect(a.locator('[data-next-modal] .score')).to_contain_text('1 位')
    t.snap(a,'month-participated')
    action(a,'この月の参加を取り消す').click()
    action(a,'取り消しを確定').click()
    expect(a.locator('[data-next-modal] .log')).to_contain_text('取り消しました')
    a.context.close()
    print('resume, film, link, monthly score verification, withdrawal PASS')
def action(p,text):
    return p.locator('[data-next-modal]').get_by_role('button',name=text,exact=True)
def online(t):
    a,b=[launch(t,wh,'#express') for wh in [(1366,768),(390,844)]]
    for p in [a,b]:
        press(p,'match')
        action(p,'ランダム対戦').click()
    for p in [a,b]:
        expect(action(p,'準備完了')).to_be_visible(timeout=20000)
    t.snap(a,'match')
    host,guest=(a,b) if action(a,'対戦開始').count() else (b,a)
    for p in [host,guest]:action(p,'準備完了').click()
    action(host,'対戦開始').click()
    for i in range(2):
        for p in [host,guest]:
            expect(el(p,'#advance')).to_have_text('構える')
            press(p,'advance')
        guest.keyboard.press('Space')
        expect(el(guest,'#cue')).to_have_text('おてつき')
        print('round',i,read(guest,'cue'))
        if not i:
            guest.reload()
            press(guest,'match')
            action(guest,'この部屋に復帰').click()
            expect(el(guest,'#cue')).to_have_text('おてつき')
        fire(host,True)
        expect(el(host,'#score')).to_contain_text('あなた '+str(i+1))
    for p in [host,guest]:
        expect(p.locator('[data-next-modal] .score')).to_have_text('対戦結果')
        t.snap(p,'won-'+str(p.viewport_size['width']))
        p.wait_for_function('k=>!!localStorage.getItem(k)',arg=book)
        data=get(p,book)
        assert data['n']==1 and data['best']['quickdraw']['score']==(2 if p==host else 0)
    action(host,'同じメンバーで再戦').click()
    expect(action(guest,'準備完了')).to_be_visible()
    action(host,'退出・終了').click()
    action(host,'部屋を解散').click()
    for p in [host,guest]:
        p.locator('[data-next-modal] .close').click()
        ready(p,'menu')
    print('two independent contexts, auto pairing, full reload, 2:0, rematch, disband PASS')
def checks(t,cmd):
    if cmd=='online':online(t)
    elif cmd=='flow':train(t)
    else:more(t,cmd)


def classic(t):
    legacy="""if(!localStorage.getItem('gunman-client')){
      localStorage.setItem('gunman-client','"old-client"');
      localStorage.setItem('gunman-mute','true');
      localStorage.setItem('gunman-name','"旧名"');
      localStorage.setItem('gunman-best-survival','25');
      localStorage.setItem('gunman-best-reaction','117.2');
      localStorage.setItem('asobiroom:next:save:gunman-express:v1','{"v":8,"future":"keep"}');
    }"""
    a=launch(t,(1366,768),init=legacy)
    assert not any('/next/gunman/' in u for u in t.visits)
    a.click('button[data-mode=practice]')
    for j in range(5):
        expect(a.locator('#arena')).to_have_attribute('data-phase','go',timeout=10000)
        a.wait_for_timeout(206)
        a.keyboard.press('Space')
        expect(a.locator('#next')).to_be_visible()
        if j<4:a.click('#next')
    assert a.locator('#times span').count()==5
    assert '中央値' in a.inner_text('#timing') and '117.2' in a.inner_text('#submitStatus')
    assert not [x for x in t.visits if '/_offline' in x or '/next/league' in x]
    t.snap(a,'classic-timing')
    a.click('#resultHome')
    for m in ['cpu','aim','survival','local']:
        a.click('button[data-mode='+m+']')
        if m=='local':a.keyboard.press('KeyJ')
        else:a.keyboard.press('Space')
        expect(a.locator('#result')).to_be_visible(timeout=7500)
        a.click('#resultHome')
    a.click('#expressStart')
    press(a,'board')
    expect(el(a,'#cue')).to_contain_text('FIRE',timeout=10000)
    a.evaluate('AsobiRoom.pause()')
    a.keyboard.press('KeyG')
    assert not el(a,'#advance').is_visible()
    a.evaluate('AsobiRoom.resume()')
    assert read(a,'cue')=='構えろ。'
    fire(a)
    assert get(a)=={'v':8,'future':'keep'}
    press(a,'leave')
    press(a,'leave')
    for k,v in [('client','old-client'),('mute',True),('name','旧名'),('best-survival',25),('best-reaction',117.2)]:
        assert get(a,'gunman-'+k)==v,(k,v)
    assert a.locator('#menu').is_visible()
    print('practice x5, CPU/aim/survival/local, selective loading, pause on bell, five keys and corrupt future schema PASS')
    a.context.close()
def line_test(t):
    p=launch(t,(1366,768),'#express',reduce=False)
    for i in range(6):
        press(p,'board' if not i else 'travel')
        for j in range(5):
            fire(p,True)
            press(p,'advance')
        ready(p,'result')
        print('stop',i,read(p,'panel')[:56])
        if i in (2,5):t.snap(p,'stop-'+str(i+1))
        p.wait_for_function('([k,n])=>JSON.parse(localStorage.getItem(k))?.stars?.[n]>0',arg=[key,i],timeout=15000)
        d=get(p)
        assert d['best'][i]['station']==i
    p.reload()
    ready(p,'menu');press(p,'choose')
    t.snap(p,'all-stations')
    print('actual six stops x five automatic and manual key shots, stars',get(p)['stars'])
    assert len(get(p)['history'])==6
    p.context.close()
    for part in ['feint','switch']:
        q=launch(t,(320,568),'#study-'+part)
        ready(q,'practice')
        press(q,'train')
        for i in range(5):
            q.keyboard.press('g')
            press(q,'advance')
        ready(q,'result')
        assert get(q)==None and get(q,book)==None
        press(q,'continue');el(q,'a').click()
        assert q.url.endswith('/guides/gunman/index.html')
        q.context.close()
        print(part,'unranked drill, return PASS')
def more(t,cmd):
    if cmd=='classic':classic(t)
    if cmd=='line':line_test(t)

if __name__=='__main__':main()

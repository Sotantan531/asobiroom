"""Authenticated local DEV. Exercise entry points, layout, gallery and training."""
from portal_fixture import sample, cases, mount, activate, state, start, step, wait, click, quick, shot, fire

phones=[(320,568),(375,667),(390,844),(393,852),(430,932)]
sizes=[(1920,1080),(1440,900),(1366,768),(768,1024),(1024,768),*phones,*[(h,w) for w,h in phones]]


def resize(p,w,h):
    p.set_viewport_size(dict(width=w,height=h))
    p.evaluate("()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve())))")
    p.evaluate("()=>{if(window.kt&&!document.querySelector('dialog').open)kt.step(0)}")


def layout(p,out,name):
    issues=[]
    for w,h in sizes:
        resize(p,w,h)
        rows=p.evaluate("""()=>{
          const dialog=document.querySelector('dialog');
          const a=dialog.open?document.querySelector('article:not([hidden])'):document.querySelector('main');
          const defects=[];
          if(!a)throw Error('Not visible');
          for(const parent of [document.documentElement,document.body,...dialog.open?[dialog,a]:[a]]){
            if(parent.scrollWidth>parent.clientWidth+1)
              defects.push([parent.id||parent.tagName,parent.scrollWidth,parent.clientWidth]);
          }
          const controls=[...a.querySelectorAll('button,input,select,summary,a,h1,h2,.turntable')]
            .map(node=>({node,rect:node.getBoundingClientRect(),
              label:node.id||node.textContent.trim().slice(0,25)||node.getAttribute('aria-label')}))
            .filter(item=>item.rect.width>0&&item.rect.height>0);
          const measured=document.createElement('canvas').getContext('2d');
          controls.forEach(({node,rect:r,label},n)=>{
            if(r.left<-1||r.right>innerWidth+1)defects.push(['bounds',label,r.left,r.right]);
            if(node.tagName==='SELECT'){
              const style=getComputedStyle(node);
              measured.font=[style.fontWeight,style.fontSize,style.fontFamily].join(' ');
              const text=node.selectedOptions[0]?.text||'';
              const needed=measured.measureText(text).width+parseFloat(style.paddingLeft)+parseFloat(style.paddingRight)+14;
              if(needed>node.clientWidth+1) defects.push(['select',text,Math.ceil(needed),node.clientWidth]);
            }
            if(node.matches('#keys button')){
              // The legacy ::after intentionally grows the hit target by 5%.
              // Check the rendered kana itself without shrinking that target.
              const glyph=document.createRange();
              glyph.selectNodeContents(node);
              const pos=glyph.getBoundingClientRect();
              if(pos.left<r.left-1||pos.right>r.right+1)defects.push(['kana',label,pos.width,r.width]);
            }
            else if(node.tagName==='BUTTON'&&node.scrollWidth>node.clientWidth+2)
              defects.push(['text',label,node.scrollWidth,node.clientWidth]);
            for(const other of controls.slice(n+1)){
              const q=other.rect;
              if(Math.min(r.right,q.right)>Math.max(r.left,q.left)+3 && Math.min(r.bottom,q.bottom)>Math.max(r.top,q.top)+3)
                defects.push(['clash',label,other.label]);
            }
          });
          return defects;
        }""")
        if rows: issues.append((w,h,rows))
        if (w,h) in [(1440,900),(390,844),(320,568),(568,320)]:
            p.evaluate("document.querySelector('dialog').scrollTop=0")
            shot(p,out,name+'-'+str(w))
    print('UI',name,len(sizes),'screens','issues',issues[:8],flush=True)
    return issues


def views(browser,root,out):
    failures={}
    with sample(browser,root,out) as (p,_):
        def inspect(name):
            rows=layout(p,out,name)
            if rows:failures[name]=rows
            resize(p,390,844)
        inspect('menu')
        p.locator('#mode').select_option('5')
        inspect('crew')
        activate(p,'daily')
        inspect('daily')
        click(p,'#atlas-back')
        activate(p,'study')
        quick(p,'.word-row summary')
        p.locator('.word-row .kana-map').first.wait_for()
        inspect('study')
        click(p,'#atlas-back')
        activate(p,'gallery')
        quick(p,'[data-rotate="animate"]')
        inspect('gallery')
        click(p,'#atlas-back')
        activate(p,'study')
        p.locator('.word-form input').fill('ｻｸﾗ 春')
        click(p,'.word-row>button')
        wait(p,'intro');start(p)
        click(p,'#pause')
        quick(p,'#study-help button:nth-child(3)')
        inspect('clue')
        click(p,'#resume')
        fire(p)
        step(p,1500,'result')
        inspect('lesson')
        assert not failures,failures


def dictionary(browser,root,out):
    with sample(browser,root,out) as (p,_):
        activate(p,'study')
        status=p.locator('select[aria-label="出会い・復習"]')
        search=p.locator('.word-form input')
        search.fill('ｶﾞｯｺｳ')
        assert p.locator('[data-id="kt-学校"]').count()==1
        quick(p,'[data-id="kt-学校"] summary')
        p.locator('.kana-map kbd').first.wait_for()
        assert p.locator('[data-id="kt-学校"] kbd').all_text_contents()==['か','゛','っ','こ','う']
        search.fill('××該当なし××')
        assert p.locator('.word-row').count()==0
        click(p,'.word-folio button')
        assert p.locator('.word-row').count()==12 and not search.input_value()
        category=p.locator('select[aria-label="分類"]')
        category.select_option('人物名')
        assert '/ 72' in p.locator('.word-pagers').inner_text()
        click(p,'.word-pagers button:last-child')
        assert '13〜24' in p.locator('.word-pagers').inner_text()
        search.fill('ふじわらのさだいえ')
        quick(p,'.word-row summary')
        p.locator('.word-row .kana-map').first.wait_for()
        assert p.locator('.word-row .kana-map').count()==2
        shot(p,out,'readings')
        category.select_option('')
        status.select_option('today')
        assert not p.locator('.word-row').count()
        status.select_option('all')
        search.fill('サクラ 春')
        assert p.locator('[data-id="kt-桜"]').count()==1
        p.locator('select[aria-label="練習コース"]').select_option('3')
        click(p,'[data-id="kt-桜"]>button')
        wait(p,'intro')
        row=start(p)
        assert row['course']==3 and row['word']=='桜' and row['mission']=='study'
        assert row['lives']==1
        assert p.locator('#pilot').inner_text()=='一時停止でヒント'
        step(p,2800,'play')
        shot(p,out,'lesson-screen')
        click(p,'#pause')
        assert state(p,'pause')['left']==13200
        for i in [1,2,3]:quick(p,'#study-help button:nth-child('+str(i)+')')
        assert p.locator('#study-help kbd').all_text_contents()==['さ','く','ら']
        step(p,23000,'pause')
        shot(p,out,'pause')
        click(p,'#resume')
        assert state(p,'play')['left']==13200
        fire(p,'あ',False)
        fire(p)
        step(p,1500,'result')
        assert 'ヒントあり' in p.locator('#trophies').inner_text()
        assert '未記録' in p.locator('#metrics').inner_text()
        assert not p.evaluate("Object.keys(localStorage).some(k=>k.startsWith('kt.'))")
        click(p,'#retry')
        wait(p,'intro');start(p)
        p.keyboard.type('sakura')
        step(p,1234,'play')
        assert state(p)['input']=='さくら'
        p.keyboard.press('Enter')
        step(p,500,'win');step(p,1500,'result')
        assert '1.23秒' in p.locator('#metrics').inner_text()
        assert '次の復習' in p.locator('#accolades').inner_text()
        click(p,'#result .back')
        activate(p,'study')
        status.select_option('solved')
        assert p.locator('.word-row').count()==1
        assert '段階 1/4' in p.locator('.word-row').inner_text()
        status.select_option('all')
        search.fill('桜')
        click(p,'[data-id="kt-桜"]>button')
        wait(p,'intro');start(p)
        step(p,16000,'hit');step(p,1200,'result')
        assert '時間切れ' in p.locator('#metrics').inner_text()
        click(p,'#result .back')
        activate(p,'study')
        status.select_option('today')
        assert p.locator('.word-row').count()==1
        assert '桜' in p.locator('.word-row').inner_text()


def series(browser,root,out):
    # Five distinct words, using the same physical kana panel and turn clock.
    with sample(browser,root,out,w=844,h=390) as (p,_):
        activate(p,'study')
        click(p,'.word-tutor .orange')
        met=[]
        for n in range(5):
            wait(p,'intro')
            row=start(p)
            assert row['mission']=='study' and row['word'] not in met and row['lives']==1
            met.append(row['word'])
            fire(p)
            step(p,4500 if row['index']==9 else 1500,'result')
            if n<4:click(p,'#accolades button.orange')
        assert not p.locator('#accolades button').count()
        click(p,'#result .back')
        activate(p,'study')
        assert p.locator('.book-total b').all_text_contents()==['5 / 459','5','0','0']
        print('Practised',met,flush=True)


def gallery(browser,root,out):
    # Start with one profile's legacy medals to test retroactive transfer.
    with sample(browser,root,out,w=1024,h=768,touch=False,ready=False) as (p,_):
        p.add_init_script("""{
          if(!localStorage.getItem('kt.records')) localStorage.setItem('kt.records',
            JSON.stringify({0:{clears:1},1:{clears:1},2:{clears:1},3:{clears:1,perfect:1}}))
        }""")
        p.goto(root+mount)
        activate(p,'gallery')
        assert '16 / 16' in p.locator('.gallery-total b').inner_text()
        assert '4 / 16' in p.locator('.gallery-total span').inner_text()
        assert p.locator('canvas:not(.effects)').count()==1 and p.locator('#stage canvas.effects').count()==1
        frame=p.locator('.turntable')
        box=frame.bounding_box()
        p.mouse.move(box['x']+97,box['y']+85)
        p.mouse.down()
        p.mouse.move(box['x']+182,box['y']+103,steps=7)
        p.mouse.up()
        p.keyboard.press('ArrowLeft')
        click(p,'[data-rotate="front"]')
        quick(p,'[data-rotate="animate"]')
        assert p.locator('[data-rotate="animate"]').inner_text()=='動かす'
        worlds=p.locator('select[aria-label="世界"]')
        levels=p.locator('select[aria-label="エリア"]')
        names=set()
        for n in range(16):
            if n%4==0: worlds.select_option(str(n//4))
            levels.select_option(str(n))
            assert not p.locator('.field-note b').inner_text()==''
            for i in range(p.locator('.model-items button').count()):
                p.locator('.model-items button').nth(i).evaluate('b=>b.click()')
                name=p.locator('.specimen-frame h3').inner_text()
                names.add(name)
                p.evaluate('()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r())))')
                if i and n%4==3:quick(p,'[data-rotate="pose"]')
                if (not i and n in (0,7,9,13)) or (i==2 and n==11):shot(p,out,'model-'+str(n))
        assert len(names)==57,sorted(names)
        levels.select_option('14')
        quick(p,'.field-note .orange')
        assert p.evaluate("JSON.parse(localStorage.getItem('kt.atlas.v1.charm')).data===14")
        p.keyboard.press('Escape')
        assert p.locator('#menu').is_visible() and p.locator('#stage>canvas:not(.effects)').count()==1
        p.reload()
        activate(p,'gallery')
        assert '装備中' in p.locator('.field-note').inner_text()
        quick(p,'#atlas-back')
        assert p.locator('#stage>canvas:not(.effects)').count()==1
        quick(p,'#courses button')
        p.wait_for_function("document.querySelector('#stage').dataset.phase==='play'")
        shot(p,out,'after-gallery')
        assert p.locator('#stage canvas:not(.effects)').count()==1
        assert not p.locator('#atlas canvas').count()
        assert not p.evaluate("Object.keys(localStorage).some(k=>k.includes('asobiroom:next'))")
        print('Actual gallery models',len(names),flush=True)


def tour(browser,root,out):
    with sample(browser,root,out,w=390,h=844,calm=True) as (p,_):
        activate(p,'gallery')
        assert p.locator('[data-rotate="animate"]').is_hidden()
        assert '0 / 16' in p.locator('.gallery-total b').inner_text()
        assert p.locator('.model-items button').count()==3
        click(p,'.field-note .orange')
        wait(p,'travel')
        for n in range(3):
            row=start(p)
            assert row['index']==n
            fire(p)
            step(p,1500)
        assert state(p,'travel')['index']==3
        click(p,'#pause');click(p,'#options button.back')
        activate(p,'gallery')
        assert '1 / 16' in p.locator('.gallery-total b').inner_text()
        assert '1 / 16' in p.locator('.gallery-total span').inner_text()
        assert p.locator('.model-items button').count()==4
        assert '桜の折り鶴' in p.locator('.specimen-frame h3').inner_text()
        click(p,'.field-note .orange')
        assert '装備中' in p.locator('.field-note').inner_text()
        quick(p,'#atlas-back');quick(p,'#courses button')
        wait(p,'travel')
        step(p,426,'travel')
        shot(p,out,'wing')
        step(p,1224,'intro')
        step(p,2400,'play')
        fire(p)
        step(p,807,'win')
        shot(p,out,'charm')


if __name__=='__main__':
    cases(dict(views=views,dictionary=dictionary,series=series,tour=tour,gallery=gallery))

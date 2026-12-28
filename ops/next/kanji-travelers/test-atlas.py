"""Route cards, broad filters, focus order, desktop keyboard and link hygiene."""
from portal_fixture import cases,sample,mount,activate,quick,shot,click
from menu_checks import resize


def ports(browser,root,out):
    with sample(browser,root,out,w=1440,h=900,touch=False) as (p,_):
        activate(p,'daily')
        p.evaluate("""()=>{
          for(const node of document.querySelectorAll('#atlas-body button')){
            if(node.textContent==='漢字図鑑') {node.focus();return}
          }
        }""")
        p.keyboard.press('Enter')
        p.locator('.word-form input').wait_for()
        p.keyboard.press('Escape')
        assert p.locator('#menu').is_visible()
        # Traverse actual itinerary permutations using only the wall clock.
        days=p.evaluate("""async()=>{
          const {bank}=await import('./questions.mjs');
          const {itinerary}=await import('./voyages.js');
          const chosen=[],seen=new Set();
          for(let day=21100;day<21180&&seen.size<16;day++){
            const {path}=itinerary(bank,day);
            const keys=path.map((c,n)=>4*c+n);
            if(keys.some(k=>!seen.has(k))){
              chosen.push([day,keys]);
              keys.forEach(k=>seen.add(k));
            }
          }
          return chosen;
        }""")
        cards={}
        for day,keys in days:
            p.evaluate('day=>{Date.now=()=>day*86400000}',day)
            activate(p,'daily')
            rendered=p.evaluate("""()=>{
              const tags=[...document.querySelectorAll('.route-map li canvas')];
              return tags.map(c=>[c.width,c.height,c.toDataURL('image/webp',.75)])
            }""")
            assert len(rendered)==4
            for stage,(w,h,img) in zip(keys,rendered):
                assert w==432 and h==384 and len(img)>2800
                if stage in cards:assert img==cards[stage]
                cards[stage]=img
            shot(p,out,'route-'+str(day))
            click(p,'#atlas-back')
        assert len(set(cards.values()))==len(cards)==16
        print('PASS 16 distinct route illustrations in',len(days),'departures')
        assert not p.evaluate('localStorage.length')
        resize(p,320,568)
        activate(p,'study')
        p.locator('select[aria-label="出会い・復習"]').select_option('missed')
        p.locator('select[aria-label="難度"]').select_option('3')
        p.locator('select[aria-label="分類"]').select_option('旅と乗り物')
        p.locator('.word-form input').fill('吾輩は猫である')
        shot(p,out,'filters')
        assert not p.locator('.word-row').count()
        click(p,'.word-folio button')
        assert p.locator('.word-row').count()==12
        assert all(v==s for v,s in zip(p.locator('.word-form select').evaluate_all('items=>items.map(x=>x.value)'),['all','0','']))


def future(browser,root,out):
    # Invalid future versions and links do not replace local records.
    prior={'kt.history':'["kt-桜","kt-後日"]', 'kt.records':'{"v":11,"next":true}'}
    with sample(browser,root,out,w=320,h=568,ready=False) as (p,_):
        import json
        p.add_init_script('for(const [k,v] of Object.entries('+json.dumps(prior)+'))localStorage.setItem(k,v)')
        p.goto(root+mount+'?test=1#ch=notAValidCode')
        p.wait_for_function('!!window.kt')
        assert p.locator('#to-invite').is_hidden()
        activate(p,'study')
        assert p.locator('.atlas-notice').is_visible()
        assert p.locator('.book-total b').all_text_contents()==['1 / 459','0','0','0']
        p.locator('.word-form input').fill('<button>')
        assert not p.locator('.word-row').count()
        assert p.locator('.word-form input').input_value()=='<button>'
        assert p.evaluate('Object.fromEntries(Object.entries(localStorage))')==prior


if __name__=='__main__':
    cases(dict(ports=ports,future=future))

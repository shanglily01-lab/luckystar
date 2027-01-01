"""Run after npm run build. Requires Python Playwright + Chromium. Uses only a temporary database."""
import os, subprocess, tempfile, time, json
from pathlib import Path
from playwright.sync_api import sync_playwright
from urllib.request import urlopen
from socket import socket

with tempfile.TemporaryDirectory() as directory, sync_playwright() as pw:
    with socket() as sock:
        sock.bind(('127.0.0.1',0))
        port=sock.getsockname()[1]
    url='http://127.0.0.1:'+str(port)
    env=dict(os.environ,LUCKYSTAR_DATA_DIR=directory,LUCKYSTAR_PORT=str(port),LUCKYSTAR_HOST='127.0.0.1',LUCKYSTAR_ADMIN_USER='manager',LUCKYSTAR_ADMIN_PASSWORD='test-local-only')
    seed="""import * as s from './server/store.mjs';
    const pending=await s.register({username:'tester',password:'testing-only',email:'test@example.test'});
    const result=await s.activate(pending.token);
    console.log(JSON.stringify(result.snapshot.user.id));"""
    uid=json.loads(subprocess.check_output(['node','--input-type=module','-e',seed],env=env))
    proc=subprocess.Popen(['node','server/start.mjs'],env=env)
    browser=pw.chromium.launch(args=['--enable-unsafe-swiftshader'])
    try:
        for _ in range(60):
            try:
                urlopen(url+'/api/me',timeout=1).close()
                break
            except OSError:time.sleep(.1)
        errors=[]
        def page(width,height):
            p=browser.new_page(viewport=dict(width=width,height=height),is_mobile=width<1000,has_touch=width<1000)
            p.on('pageerror',lambda e: errors.append(str(e)))
            p.set_default_timeout(5500)
            r=p.request.post(url+'/api/auth/login',data=dict(username='tester',password='testing-only'))
            assert r.ok and r.json()['user']['id']==uid
            p.add_init_script("localStorage.setItem('luckystar.profile.v1."+uid+"',JSON.stringify({name:'测试',year:1995,month:6,day:1,hour:2,minute:0,gender:'female',cityId:'beijing'}));")
            p.goto(url)
            p.locator('.map-legend button').first.wait_for()
            return p
        p=browser.new_page(viewport=dict(width=390,height=844))
        p.set_default_timeout(5500)
        p.goto(url)
        p.get_by_role('button',name='注册',exact=True).first.click()
        p.locator('form:has(input[name=username]) button[type=submit]').first.click()
        p.locator('.field-notice').wait_for()
        assert p.locator('input[name=username]').evaluate('e=>document.activeElement===e')
        p.locator('input[name=username]').fill('tester')
        assert not p.locator('.field-notice').count()
        p.close()
        # A direct choice survives purification. A map preview restores the actual interior.
        p=browser.new_page(viewport=dict(width=320,height=568),is_mobile=True,has_touch=True)
        p.set_default_timeout(6000)
        p.goto(url)
        language=p.locator('.language-switch')
        language.click()
        p.get_by_role('button',name='Enter as guest',exact=True).first.wait_for()
        p.reload()
        p.locator('.map-legend button').filter(has_text='Guanyin').wait_for()
        assert p.locator('html').get_attribute('lang')=='en'
        assert p.locator('.bar-row').evaluate('e=>e.scrollWidth<=e.clientWidth+1')
        language.click()
        p.locator('.route-picker button').last.click()
        assert p.locator('.map-legend button').count()==9
        p.locator('.map-legend button').filter(has_text='观音阁').click()
        p.locator('.entry-sign').click()
        p.get_by_role('button',name='入寺 · 往观音阁',exact=True).click()
        p.locator('.scene-guanyin').wait_for()
        art=p.locator('.plaque,[data-verse]')
        original=art.all_text_contents()
        assert len(original)>=3
        language.click()
        assert art.all_text_contents()==original
        assert p.locator('.entry-sign').inner_text()=='Side entrance'
        language.click()
        p.locator('.entry-sign').click()
        p.locator('.route-map').click()
        p.get_by_role('button',name='返回观音阁',exact=True).click()
        p.locator('.scene-guanyin.is-inside').wait_for()
        p.get_by_role('button',name='出阁',exact=True).click()
        p.locator('.route-next').click()
        p.locator('.scene-wenshu').wait_for()
        p.locator('.route-back').click()
        p.locator('.scene-guanyin').wait_for()
        p.locator('.route-map').click()
        p.locator('.route-picker button').first.click()
        p.locator('.map-legend button').filter(has_text='药师殿').click()
        p.locator('.route-next').click()
        p.locator('.scene-road').wait_for()
        p.locator('.route-next').click()
        p.locator('.scene-tower').wait_for()
        p.locator('.route-more').click()
        p.locator('.scene-more').get_by_text('出寺').click()
        p.locator('.decision').get_by_text('继续参礼').click()
        p.locator('.scene-tower').wait_for()
        assert p.evaluate("sessionStorage.getItem('luckystar.washed.guest')")=='1'
        p.locator('.route-more').click()
        p.locator('.scene-more').get_by_text('出寺').click()
        p.locator('.decision').get_by_text('确认出寺').click()
        p.locator('.scene-map').wait_for()
        assert not p.evaluate("sessionStorage.getItem('luckystar.washed.guest')")
        p.close()
        print('Route selection, map return, direct and scenic navigation passed')
        # A guest can enter and pray without a profile or an account.
        p=browser.new_page(viewport=dict(width=390,height=844),is_mobile=True,has_touch=True)
        p.set_default_timeout(6000)
        p.on('pageerror',lambda e:errors.append(str(e)))
        p.goto(url)
        p.get_by_role('button',name='游客入寺').first.click()
        p.locator('.wash-hit').click()
        p.locator('.wash-play').wait_for()
        p.locator('.wash-play').wait_for(state='detached')
        p.locator('.door-center').click()
        p.get_by_role('button',name='往').last.click()
        p.locator('.entry-sign').first.click()
        p.get_by_role('button',name='登录兑换').wait_for()
        p.goto(url)
        p.locator('.map-legend button').nth(3).click()
        p.locator('.entry-sign').first.click()
        p.get_by_role('button',name='合掌礼拜',exact=True).first.click()
        p.get_by_role('button',name='开始礼拜').click()
        p.locator('.hall-rite[data-phase=settle]').wait_for()
        p.locator('.hall-rite').wait_for(state='detached',timeout=30000)
        assert p.evaluate("JSON.parse(sessionStorage.getItem('luckystar.temple.v1.guest')).rites.length===1")
        assert not p.evaluate("localStorage.getItem('luckystar.temple.v1.guest')")
        assert not p.request.get(url+'/api/me').json()['user']
        assert p.request.get(url+'/api/admin/overview').status==401
        with p.expect_response('**/api/visit') as anonymous:
            p.goto(url)
        p.get_by_role('button',name='登录',exact=True).click()
        p.locator('input[name=username]').fill('tester')
        p.locator('input[name=password]').fill('testing-only')
        with p.expect_response('**/api/visit') as authenticated:
            p.locator('form button[type=submit]').first.click()
        assert anonymous.value.json()['receipt']==authenticated.value.json()['receipt']
        p.get_by_label('打开背包').wait_for()
        assert not p.evaluate("localStorage.getItem('luckystar.profile.v1."+uid+"')")
        p.get_by_label('打开香客簿').click()
        p.locator('.account-menu').wait_for()
        p.locator('.account-menu button').first.click()
        p.get_by_role('heading',name='生辰八字',exact=True).wait_for()
        p.goto(url+'/admin')
        p.get_by_role('button',name='登录后台').wait_for()
        assert p.request.post(url+'/api/admin/login',data=dict(username='tester',password='testing-only')).status==401
        assert p.request.post(url+'/api/auth/login',data=dict(username='manager',password='test-local-only')).status==401
        p.close()
        print('Guest tour, optional profile and admin separation passed')
        # Older servers return a full bag without the optional inventory history.
        p=page(390,844)
        snapshot=p.request.get(url+'/api/me').json()
        for field in ('lights','figures','itemUses'):
            snapshot.pop(field,None)
        p.route('**/api/me',lambda route:route.fulfill(json=snapshot))
        p.reload()
        p.get_by_label('打开背包').click()
        p.locator('.goods-row').filter(has_text='清香一炉').get_by_text('前往').click()
        p.locator('.goods-choices button').first.wait_for()
        p.get_by_role('button',name='我的佛龛',exact=True).click()
        p.get_by_role('button',name='使用记录',exact=True).click()
        p.get_by_text('暂无使用记录。').wait_for()
        p.close()
        print('Legacy bag passed')
        def hall(p,i):
            p.get_by_label('打开香客簿').wait_for()
            p.locator('.map-legend button').nth(i).click()
            if not i and p.viewport_size['width']>1000:
                couplet=p.locator('.scene-gate .couplet.right')
                rect=couplet.bounding_box()
                p.mouse.move(rect['x']+rect['width']/2,rect['y']+rect['height']/2)
                p.locator('.couplet[data-reading]').wait_for()
                p.mouse.move(2,2)
                p.locator('.couplet[data-reading]').wait_for(state='detached')
            if i==9 and p.viewport_size['width']>1000:
                scene=p.locator('.scene-dizang').bounding_box()
                for x in (.359,.6418):
                    cx=scene['x']+scene['width']*x
                    cy=scene['y']+scene['height']*.6385
                    for dx,dy in [(15,0),(0,-100),(0,100)]:
                        p.mouse.move(cx+dx,cy+dy)
                        p.locator('.scene-dizang .couplet[data-reading]').wait_for()
                    p.mouse.move(2,2)
                    p.locator('.couplet[data-reading]').wait_for(state='detached')
            p.locator('.entry-sign').first.click()
        for width,height in [(390,844),(1366,768)]:
            p=page(width,height)
            hall(p,0)
            p.locator('.wash-play').wait_for()
            started=time.monotonic()
            assert p.locator('.wash-play').bounding_box()['width'] <= min(width*.60,height*.72,256)+1
            p.wait_for_function("document.querySelector('.wash-play video')?.readyState >= 1",timeout=2000)
            assert p.locator('.wash-play video').evaluate('v=>v.duration===1 && v.videoWidth===360 && v.videoHeight===240')
            print('Wash',width,p.locator('.wash-play').inner_html()[:170])
            p.locator('.wash-play').wait_for(state='detached',timeout=6000)
            elapsed=time.monotonic()-started
            print('Wash elapsed',round(elapsed,2))
            assert .75 <= elapsed < 2
            assert p.evaluate("sessionStorage.getItem('luckystar.washed."+uid+"')")=='1'
            p.locator('.door-center').click(timeout=3000)
            p.get_by_role('button',name='往').last.click(timeout=4000)
            p.locator('.scene-office').wait_for(timeout=5000)
            p.close()
        for width,height in [(320,568),(844,390),(1366,768)]:
            p=page(width,height)
            p.evaluate("sessionStorage.setItem('luckystar.washed."+uid+"','1')")
            for i in ((2,3,4,5,6,7,9,10) if width==1366 else range(1,13)):
                p.goto(url)
                print('Checking',width,i)
                hall(p,i)
                if i in (2,3,4,5,6,7,9,10):
                    assert p.locator('.hall-actions .entry-sign').count()==2
                    for el in p.locator('.hall-actions .entry-sign').all():
                        box=el.bounding_box()
                        assert box['y']>=0 and box['y']+box['height']<=height+1, box
                        el.click(trial=True)
                        assert box['x']>=0 and box['x']+box['width']<=width+1
                if i==1:
                    panel=p.locator('.scene-office .scene-panel')
                    exit_office=p.get_by_role('button',name='出客堂',exact=True)
                    def check_office_exit():
                        bounds=exit_office.bounding_box()
                        assert bounds['y']+bounds['height']<=height+1
                        assert panel.bounding_box()['y']+panel.bounding_box()['height']<=bounds['y']
                        exit_office.click(trial=True)
                    check_office_exit()
                    if width==320:
                        panel.get_by_text('展开',exact=True).click()
                        assert panel.get_attribute('data-expanded')=='true'
                        check_office_exit()
                        panel.get_by_text('还原',exact=True).click()
                    if width<1000:
                        for category in panel.locator('.goods-filter button').all()[1:]:
                            category.click()
                            panel.locator('.goods-row button').last.click(trial=True)
                        panel.get_by_text('全部',exact=True).click()
                        panel.locator('.goods-row button').last.click()
                        p.locator('.goods-confirm').get_by_text('取消').click()
                        assert panel.locator('.panel-body').evaluate('el=>el.scrollWidth<=el.clientWidth+1')
                        panel.locator('.panel-close').click(trial=True)
                    p.locator('.goods-row').filter(has_text='清香一炉').locator('button').first.click()
                    p.get_by_label('增加数量').click()
                    p.locator('.goods-confirm button').last.click()
                    p.locator('.goods-confirm').wait_for(state='detached')
                    exit_office.click()
                    p.locator('.scene-office:not(.is-inside)').wait_for()
                if i==8:
                    p.locator('.tower-cell').first.wait_for(state='attached')
                    assert 0<p.locator('.tower-cell').count()<336
                    cell=p.locator('.tower-cell').first
                    atlas=cell.evaluate('el=>getComputedStyle(el).backgroundImage')
                    assert 'niches-864' in atlas and '.webp' in atlas, atlas
                    p.get_by_label('向左转').click()
                    p.locator('.storeys button').last.click()
                    p.get_by_role('button',name='近观',exact=True).click()
                    p.locator('.tower-levels button').first.click()
                    assert cell.evaluate('el=>getComputedStyle(el).backgroundImage')==atlas
                    exit_tower=p.locator('.tower-controls .tower-exit')
                    assert p.locator('.tower-exit').count()==1
                    box=exit_tower.bounding_box()
                    assert box['y']>=height/2 and box['y']+box['height']<=height+1
                    exit_tower.click()
                    p.locator('.tower-interior').wait_for(state='detached')
            print('Navigation',width,'passed')
            p.close()
        p=page(390,844)
        assert next(i['count'] for i in p.request.get(url+'/api/me').json()['bag'] if i['id']=='incense')==7
        p.evaluate("sessionStorage.setItem('luckystar.washed."+uid+"','1')")
        p.reload()
        p.get_by_label('夜间模式').click()
        hall(p,3)
        p.get_by_role('button',name='合掌礼拜',exact=True).first.click()
        p.get_by_role('button',name='开始礼拜').click()
        p.locator('.hall-rite[data-phase=settle]').wait_for()
        if os.environ.get('SHOW_PREVIEW'):p.screenshot(path='tmp-ritual.jpg')
        p.keyboard.press('Escape')
        assert p.get_by_label('退出礼拜').count()==0
        for title in ['第一拜','第二拜','第三拜']:
            p.locator('.bow-caption [role=status]').filter(has_text=title).wait_for(timeout=8500)
        p.locator('.hall-rite[data-phase=rise]').wait_for(timeout=5000)
        assert p.get_by_role('progressbar',name='礼拜进度').get_attribute('aria-valuenow')=='100'
        p.locator('.hall-rite').wait_for(state='detached',timeout=32000)
        assert p.evaluate("JSON.parse(localStorage.getItem('luckystar.temple.v1."+uid+"')).rites[0].incense")=='合掌礼拜'
        assert p.locator('.hall-rite').count()==0
        p.get_by_role('button',name='供养',exact=True).first.click()
        p.locator('.altar-menu .goods-row').filter(has_text='清水一碗').click()
        p.locator('.offering-rite[open]').wait_for()
        p.keyboard.press('Escape')
        assert p.locator('.offering-rite[open]').count()==1
        p.locator('.offering-rite').wait_for(state='detached',timeout=5000)
        assert p.locator('.altar-menu').count()==0
        assert p.locator('.offering-shelf [data-offer=water]').count()==1
        assert next(i['count'] for i in p.request.get(url+'/api/me').json()['bag'] if i['id']=='water')==2
        leave=p.locator('.hall-actions button[data-primary=true]')
        assert leave.inner_text()=='出殿'
        box=leave.bounding_box()
        assert 0<=box['y']<=p.viewport_size['height']-box['height']
        leave.click()
        p.locator('.scene-mahavira:not(.is-inside) .door-hit').first.wait_for()
        print('Bows and exit passed')
        p.reload()
        p.locator('.map-legend button').nth(4).click()
        p.locator('.yard-censer-wrap').click()
        p.evaluate("""()=>{
          const rite=document.querySelector('.incense-rite');
          window.ritual=[];
          new MutationObserver(()=>window.ritual.push([rite.dataset.step,performance.now()])).observe(rite,{attributes:true,attributeFilter:['data-step']});
        }""")
        p.locator('.incense-bundle').first.click()
        assert p.locator('.incense-rite .rite-leave').count()==0
        assert p.get_by_label('打开香客簿').count()==0 or p.locator('.topbar [aria-label="打开香客簿"]').evaluate('e=>e.inert')
        p.keyboard.press('Escape')
        p.locator('.incense-rite[data-step=bowing]').wait_for(timeout=9000)
        assert p.locator('.incense-rite .meter-heading strong').inner_text()=='第一拜'
        assert 0<int(p.get_by_role('progressbar',name='上香进度').get_attribute('aria-valuenow'))<100
        if os.environ.get('SHOW_PREVIEW'):
            p.wait_for_timeout(1450)
            p.screenshot(path='tmp-incense.jpg')
        p.locator('.incense-rite').wait_for(state='detached',timeout=45000)
        assert next(i['count'] for i in p.request.get(url+'/api/me').json()['bag'] if i['id']=='incense')==6
        events=p.evaluate('window.ritual')
        assert [s for s,t in events].count('bowing')==3
        rests=[events[i+1][1]-t for i,(s,t) in enumerate(events) if s=='still']
        assert len(rests)==2 and all(2900<r<3600 for r in rests), rests
        assert p.locator('.topbar [inert]').count()==0
        print('Incense passed',rests)
        p.reload()
        p.locator('.map-legend button').nth(9).click()
        p.locator('.burner-left').click()
        p.get_by_text('确认焚化 · 纸钱一把',exact=True).click()
        p.locator('.paper-rite .meter-hint').filter(has_text='已入炉 1 / 5').wait_for()
        p.locator('.paper-rite [role=status]').filter(has_text='焚化礼成').wait_for(timeout=12000)
        assert p.get_by_role('progressbar',name='焚化进度').get_attribute('aria-valuenow')=='100'
        assert next(i['count'] for i in p.request.get(url+'/api/me').json()['bag'] if i['id']=='paper')==2
        p.locator('.paper-rite').wait_for(state='detached',timeout=3500)
        p.locator('.scene-dizang:not(.is-inside)').wait_for()
        assert not p.locator('.topbar [inert]').count()
        print('Paper auto-return passed')
        p.reload()
        p.get_by_label('打开香客簿').click()
        p.get_by_text('资料管理 · 备份与恢复').click()
        p.get_by_role('button',name='备份到云端').click()
        p.locator('.decision').get_by_text('确认备份').click()
        p.get_by_text('已备份至本账号').wait_for()
        assert p.request.get(url+'/api/archive').json()['data']['profile']['name']=='测试'
        balance=p.request.get(url+'/api/me').json()['balance']
        p.locator('.feedback-box summary').click()
        p.get_by_label('您的意见').fill('希望增加经文阅读字号选择')
        p.get_by_role('button',name='提交意见').click()
        p.get_by_text('感谢建言，意见已送达。').wait_for()
        assert p.request.get(url+'/api/admin/feedback').status==401
        assert p.request.post(url+'/api/admin/login',data=dict(username='manager',password='test-local-only')).ok
        p.goto(url+'/admin')
        p.get_by_role('button',name='意见箱').click()
        p.get_by_role('button',name='采纳并奖励 50 金币').click()
        p.locator('.decision').get_by_text('采纳并发放').click()
        p.get_by_text('已采纳，50 金币已入账。').wait_for()
        assert p.request.get(url+'/api/me').json()['balance']==balance+50
        p.goto(url)
        p.get_by_label('打开香客簿').click()
        p.locator('.feedback-box summary').click()
        p.get_by_text('已采纳 · +50 金币').wait_for()
        assert p.request.get(url+'/api/ledger').json()[0]['reason']=='意见采纳奖励'
        print('Feedback passed',balance,balance+50)
        p.goto(url+'/admin')
        p.get_by_text('运营管理').click()
        p.get_by_text('数据库备份').click()
        p.get_by_text('立即备份').click()
        p.locator('.decision').get_by_text('确认备份').click()
        p.get_by_text('操作已完成').wait_for()
        assert p.request.get(url+'/api/admin/operations').json()['halls']['mahavira']['bow']==1
        assert not errors,errors
        print('Purchases, journal and operations passed')
        a=browser.new_page(viewport=dict(width=390,height=844))
        a.set_default_timeout(5500)
        a.goto(url+'/admin')
        a.get_by_label('管理员账号').fill('manager')
        a.get_by_label('密码').fill('test-local-only')
        a.get_by_role('button',name='登录后台').click()
        a.get_by_role('button',name='用户管理',exact=True).click()
        a.locator('.user-line').filter(has_text='tester').get_by_text('查看详情').click()
        a.get_by_text('赠供奉牌').click()
        a.get_by_text('赠送供奉牌',exact=True).last.wait_for()
        assert a.locator('.tower-admin select').first.input_value()==uid
        for m in ['1','3','0']:
            a.locator('.tower-admin select').last.select_option(m)
            a.get_by_role('button',name='赠送供奉牌',exact=True).click()
            a.get_by_role('button',name='确认赠送').click()
            a.locator('.tower-admin [role=status]').wait_for()
        print('grants ok')
        p=page(320,568)
        p.evaluate("sessionStorage.setItem('luckystar.washed."+uid+"','1')")
        p.goto(url)
        hall(p,8)
        p.locator('.tower-cell').first.wait_for(state='attached')
        p.locator('.tower-view').wait_for()
        d=p.locator('.shrine-dialog')
        for i in range(2):
            if i: p.get_by_role('button',name='全景',exact=True).click()
            p.get_by_role('button',name='选空龛',exact=True).click()
            assert d.locator('.tower-purpose button').first.get_attribute('aria-pressed')=='true'
            assert '往生' in d.locator('textarea').input_value()
            if not i:
                assert '本人' not in d.locator('select[name=relation]').inner_text()
                d.locator('.tower-purpose button').last.click()
                assert d.locator('select[name=relation]').input_value()=='本人'
                assert d.locator('select[name=hope]').input_value()=='平安'
                d.locator('.tower-purpose button').first.click()
                d.locator('select[name=relation]').select_option('祖母')
            d.locator('.deity-choice button').last.click()
            if not i:
                d.locator('input[name=name]').fill('供奉测试姓名')
                d.locator('input[name=birth]').fill('1999-01')
            else:
                d.get_by_label('供奉者',exact=True).select_option(index=1)
                assert not d.locator('input[name=name]').count()

            assert d.evaluate('el=>el.scrollWidth<=el.clientWidth+1')
            d.locator('.tower-submit').click()
            d.get_by_text('返回塔内').click()
            p.get_by_text('我的供奉',exact=False).first.click()
            assert '供奉测试姓名' not in d.inner_text() and '往生荐亡' in d.inner_text()
            d.locator('.tower-record').last.click()
            if not i:
                d.get_by_text('确认续供',exact=False).click()
                d.get_by_text('返回塔内').click()
            else:
                d.get_by_text('永久供奉').wait_for()
        assert not errors,errors
        print('Tower grants, renewal and anonymous reuse passed')
        d.locator('.tower-close').click()
        p.get_by_role('button',name='全景',exact=True).click()
        before=p.request.get(url+'/api/me').json()['balance']
        a.get_by_label('一个月金币数').fill('10')
        a.locator('.ta-panes form').first.get_by_role('button',name='保存').click()
        a.get_by_text('一个月供奉已调整为 10 金币').wait_for()
        p.get_by_text('我的供奉',exact=False).first.click()
        with p.expect_response(lambda r:r.url.endswith('/api/tower')):
            d.get_by_text('刷新',exact=True).click()
        d.locator('.tower-close').click()
        p.locator('.tower-cell.vacant[tabindex="0"]').first.click()
        assert '¥' not in d.inner_text()
        d.get_by_label('供奉者',exact=True).select_option(index=1)
        d.get_by_text('10 金币',exact=True).click()
        d.locator('.tower-submit').click()
        p.locator('.decision').get_by_text('返回修改').click()
        assert p.request.get(url+'/api/me').json()['balance']==before
        d.locator('.tower-submit').click()
        p.locator('.decision').get_by_text('扣款供奉').click()
        d.get_by_text('返回塔内').click()
        p.get_by_text('我的供奉',exact=False).first.click()
        d.locator('.tower-record').last.click()
        d.get_by_text('确认续供',exact=False).click()
        p.locator('.decision').get_by_text('扣款续供').click()
        d.get_by_text('返回塔内').click()
        assert p.request.get(url+'/api/me').json()['balance']==before-20
        assert not errors,errors
        print('Tower coin payment, cancellation and renewal passed')
    finally:
        browser.close()
        proc.terminate()
        proc.wait()

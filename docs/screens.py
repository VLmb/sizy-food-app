from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 p=b.new_page(viewport={'width':390,'height':844},device_scale_factor=2,color_scheme='dark',has_touch=True)
 p.set_default_timeout(15000)
 p.on('pageerror',lambda e: print(e))
 p.goto('http://127.0.0.1:8242')
 def tab(label):
    p.get_by_role('tab',name=label,exact=True).click()
    p.get_by_text('Sizy Food' if label=='Дневник' else label,exact=True).first.wait_for()
 def click(s):
    if s in ['Добавить еду','Создать продукт','Создать блюдо']:
        p.get_by_role('button',name=s).click()
    else:
        p.get_by_text(s,exact=True).first.click()
 def shot(s):
    p.wait_for_timeout(650)
    p.screenshot(path='../../docs/'+s+'.png')
 def portion(s,n):
    click('Добавить еду')
    click(s)
    click(n)
    p.get_by_text('Записать').first.click()
 try:
    portion('Овсяные хлопья','50')
    portion('Яйцо варёное','2')
    portion('Творог 5%','150')
    click('Добавить еду')
    p.get_by_placeholder('Продукт, штрихкод или «2 банана»').fill('банан')
    p.get_by_placeholder('Продукт, штрихкод или «2 банана»').fill('сырники')
    shot('search')
    p.get_by_placeholder('Продукт, штрихкод или «2 банана»').fill('два средних банана')
    shot('quick')
    p.get_by_placeholder('Продукт, штрихкод или «2 банана»').fill('банан')
    click('Банан')
    click('2')
    shot('portion')
    click('Записать 236 г')
    p.reload()
    p.get_by_text('Банан',exact=True).first.wait_for()
    shot('light')
    p.get_by_role('button',name='Настройки').click()
    click('Тёмное')
    p.get_by_label('Назад').click()
    shot('dark')
    p.get_by_role('button',name='Настройки').click()
    click('Светлое')
    p.get_by_label('Назад').click()
    click('Добавить еду')
    click('Своё блюдо')
    p.get_by_placeholder('Название').fill('Творог с бананом')
    for s,n in [('Творог 5%','200'),('Банан','1')]:
        click('Добавить ингредиент')
        click(s)
        click(n)
        click('В блюдо')
    shot('dish')
    click('Сохранить')
    click('Записать 100 г')
    p.get_by_text('Творог с бананом').wait_for()
    p.context.set_offline(True)
    click('Добавить еду')
    click('Свой продукт')
    for field,value in [('Название','Мой хлеб'),('Ккал','248'),('Белки, г','8'),('Жиры, г','1,5'),('Углеводы, г','49')]:
        p.get_by_label(field,exact=True).fill(value)
    shot('product')
    click('Сохранить')
    click('Записать 100 г')
    p.get_by_text('Мой хлеб').wait_for()
    p.get_by_label('Удалить Мой хлеб').click()
    click('Вернуть Мой хлеб')
    click('Добавить еду')
    p.get_by_placeholder('Продукт, штрихкод или «2 банана»').fill('рис 150 г')
    click('Записать 150 г')
    p.get_by_text('Рис белый варёный').wait_for()
    p.context.set_offline(False)
    p.reload()
    p.get_by_text('Мой хлеб').wait_for()
    p.get_by_text('Рис белый варёный').wait_for()
    tab('Мои')
    click('Создать продукт')
    p.get_by_label('Название').fill('Йогурт с вишней')
    for field,v in [('Белки, г','5'),('Жиры, г','3'),('Углеводы, г','12')]:
        p.get_by_label(field,exact=True).fill(v)
    click('Сохранить')
    p.get_by_text('Йогурт с вишней').wait_for()
    shot('mine')
    click('Блюда')
    shot('recipes')
    click('Творог с бананом')
    p.get_by_text('Состав на 318 г').wait_for()
    p.get_by_label('Назад').click()
    tab('Дневник')
    # Synthetic calendar data exists only in this isolated browser.
    p.evaluate('''() => {
      const d=JSON.parse(localStorage.getItem('food-1'));
      const now=new Date();
      const base=Object.values(d.items)[0];
      for(let i=1;i<now.getDate();i++){
        if(i===4||i===9)continue;
        const day=new Date(now.getFullYear(),now.getMonth(),i,12).toISOString().slice(0,10)
        const id=crypto.randomUUID()
        d.items[id]={...base,id,day,g:250+(i*93)%380}
      }
      localStorage.setItem('food-1',JSON.stringify(d))
    }''')
    p.reload()
    tab('Календарь')
    p.get_by_text('В среднем за день').wait_for()
    shot('calendar')
    p.get_by_label('Прошлый месяц').click()
    p.get_by_label('Следующий месяц').click()
    p.get_by_text('1',exact=True).first.click()
    p.get_by_text('Sizy Food').wait_for()
    p.set_viewport_size({'width':320,'height':650})
    p.emulate_media(reduced_motion='reduce')
    for label in ('Мои','Календарь','Дневник'):
        tab(label)
        p.wait_for_timeout(100)
        assert p.get_by_role('tab',name=label).get_attribute('aria-selected')=='true'
        assert p.evaluate('document.documentElement.scrollWidth <= innerWidth')
        assert p.get_by_role('tab').count()==3
        gear=p.get_by_role('button',name='Настройки')
        box=gear.bounding_box()
        assert box['x']>240 and box['y']<50
        gear.click()
        p.get_by_text('Оформление').wait_for()
        assert not p.get_by_role('tablist').count()
        p.get_by_label('Назад').click()
        assert p.get_by_role('tab',name=label).get_attribute('aria-selected')=='true'
    tab('Календарь')
    click('Добавить еду')
    assert not p.get_by_role('tablist').count()
    p.get_by_label('Назад').click()
    p.get_by_text('В среднем за день').wait_for()
    tab('Мои')
    click('Блюда')
    click('Создать блюдо')
    p.get_by_placeholder('Название').wait_for()
    p.get_by_label('Назад').click()
    p.get_by_text('Творог с бананом').wait_for()
 except:
    print(p.locator('body').inner_text()[:400])
    raise

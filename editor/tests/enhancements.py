"""Targeted browser checks; uses production vendor file unless KATEX_TEST_JS is set."""
import os
from playwright.sync_api import sync_playwright, expect
from browser_acceptance import fixture, library, KEY, check

with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH') or None)
    page=browser.new_page(viewport={'width':1200,'height':800})
    page.on('dialog',lambda d:d.accept())
    data={'schemaVersion':1,'decks':[{'id':'deck-a','title':'Deck A','cards':[{'id':f'c{i}','category':'','question':f'Q{i}','answer':f'A{i}'} for i in range(3)]},{'id':'deck-b','title':'Deck B','cards':[{'id':'other','question':'Other','answer':'B'}]}]}
    import json
    fixture(page,data={KEY:json.dumps(data)})
    # Direct DOM interaction tests (the original suite also exercises physical clicks).
    page.evaluate("document.querySelector('#legacy-help summary').click()")
    assert page.locator('#legacy-help').evaluate('(el)=>el.open')
    page.keyboard.press('Escape'); assert not page.locator('#legacy-help').evaluate('(el)=>el.open')
    check('Legacy help opens and dismisses with Escape')
    page.evaluate("document.querySelectorAll('#cards input')[0].click();document.querySelectorAll('#cards input')[2].click()")
    expect(page.locator('#selection-count')).to_have_text('2 selected'); assert page.locator('#select-all').evaluate('(el)=>el.indeterminate')
    page.evaluate("document.querySelectorAll('#decks button')[1].click()")
    expect(page.locator('#selection-count')).to_have_text('0 selected')
    page.evaluate("document.querySelectorAll('#decks button')[0].click();document.querySelector('#select-all').click()")
    expect(page.locator('#selection-count')).to_have_text('3 selected')
    page.evaluate("document.querySelector('#clear-selection').click()")
    expect(page.locator('#selection-count')).to_have_text('0 selected')
    page.evaluate("document.querySelectorAll('#cards input')[0].click();document.querySelectorAll('#cards input')[2].click();document.querySelector('#delete-selected').click()")
    assert [c['id'] for c in library(page)['decks'][0]['cards']]==['c1']
    assert library(page)['decks'][1]['cards'][0]['id']=='other'
    check('Batch selection is deck-scoped and deletion preserves unselected IDs')
    page.evaluate("document.querySelector('#add-card').click()")
    question=r'Explain \(x^2\).'; answer=r'$$\frac{1}{2}$$ <img src=x> \(\badcommand\)'
    page.evaluate('''([q,a])=>{for(const [id,value] of [['question',q],['answer',a]]){const el=document.getElementById(id);el.value=value;el.dispatchEvent(new Event('input'));}}''',[question,answer])
    engine=page.evaluate('Boolean(window.katex)')
    if engine:
        expect(page.locator('#preview-question math')).to_have_count(1); expect(page.locator('#preview-answer math')).to_have_count(1)
        expect(page.locator('#preview-answer .math-fallback')).to_have_count(1)
    else: expect(page.locator('#preview-question .math-fallback')).to_have_count(1)
    assert page.locator('#preview-answer img').count()==0
    page.evaluate("document.querySelector('#edit-form').requestSubmit()")
    assert library(page)['decks'][0]['cards'][-1]['question']==question
    check('Math preview, literal HTML safety and exact source persistence'+(' (renderer present)' if engine else ' (fallback only)'))
    phone=browser.new_page(viewport={'width':390,'height':844})
    fixture(phone,editor=False,cards=[{'id':'math','question':r'\(x^2\)','answer':r'$$\frac{1}{2}$$'}])
    expect(phone.locator('#content math' if engine else '#content .math-fallback')).to_have_count(1)
    phone.locator('#action').click()
    expect(phone.locator('#side')).to_have_text('Answer')
    expect(phone.locator('#content math' if engine else '#content .math-fallback')).to_have_count(1)
    expect(phone.locator('#question math' if engine else '#question .math-fallback')).to_have_count(1)
    phone.locator('#action').click();expect(phone.locator('#side')).to_have_text('Session complete')
    check('Mobile math question, answer, and completion flow')
    print('Renderer version:',page.evaluate('window.katex?.version??"unavailable"'))
    browser.close()

"""Chromium DOM acceptance tests. Isolated fixture, not a hosted PWA test.
Requires pip install playwright and playwright install chromium, or set CHROMIUM_PATH.
Run from repo root: python editor/tests/browser_acceptance.py
"""
import json, os, re, tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
ROOT = Path(__file__).resolve().parents[2]
KEY = 'learning-deck:editor:library:v1'

def fixture(page, editor=True, data=None, cards=None):
    # Inline the checked-in assets. Mock storage/UUID because about:blank is opaque
    # and is not a secure origin. No network or service-worker assertion here.
    dir = ROOT / 'editor' if editor else ROOT
    html = (dir / 'index.html').read_text()
    html = re.sub(r'<script\b[^>]*src=[^>]*>\s*</script>', '', html)
    html = re.sub(r'<link\b[^>]*>', '', html)
    page.set_content(html)
    page.add_style_tag(content=(dir / ('editor.css' if editor else 'styles.css')).read_text())
    page.evaluate('''data=>{let n=0;const values=new Map(Object.entries(data||{}));Object.defineProperty(window,'localStorage',{configurable:true,value:{getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,String(v)),removeItem:k=>values.delete(k)}});Object.defineProperty(crypto,'randomUUID',{configurable:true,value:()=>`fixture-${++n}-${Math.random().toString(36).slice(2)}`});}''', data)
    page.add_script_tag(content=(ROOT/'deck.js').read_text())
    if cards is not None: page.evaluate('(cards)=>{window.LEARNING_DECK=cards}',cards)
    vendor=Path(os.environ.get('KATEX_TEST_JS',ROOT/'vendor/katex.min.js'))
    if vendor.is_file(): page.add_script_tag(content=vendor.read_text())
    page.add_script_tag(content=(ROOT/'math.js').read_text())
    page.add_script_tag(content=(ROOT/'editor/model.js').read_text())
    page.add_script_tag(content=(ROOT/'sync.js').read_text())
    if editor:
        page.add_script_tag(content=(dir/'publish.js').read_text())
        page.add_script_tag(content=(dir/'editor.js').read_text())
    else:
        page.add_script_tag(content=(ROOT/'review-state.js').read_text())
        page.add_script_tag(content=(ROOT/'app.js').read_text())

def library(page):
    value = json.loads(page.evaluate('(key)=>localStorage.getItem(key)',KEY))
    value.pop('syncBase', None)
    return value

def click(page, selector): page.locator(selector).click()
def fill(page, selector, value): page.locator(selector).fill(value)
def save(page): click(page,'#edit-form button[type=submit]')
def check(label): print('PASS:',label)

def main():
    with sync_playwright() as p:
        path=os.getenv('CHROMIUM_PATH')
        browser=p.chromium.launch(executable_path=path or None)
        context=browser.new_context(viewport={'width':1200,'height':800},accept_downloads=True)
        page=context.new_page(); page.set_default_timeout(4000); errors=[]; page.on('pageerror',lambda error: errors.append(str(error)))
        page.on('dialog',lambda dialog: dialog.accept())
        fixture(page)
        expect(page.locator('#deck-name')).to_have_text('Original deck')
        original_count=page.locator('#cards article').count()
        assert original_count>0
        check('Legacy deck loads and renders')
        click(page,'#add-deck'); fill(page,'#title','Acceptance deck'); save(page)
        expect(page.locator('#deck-name')).to_have_text('Acceptance deck')
        click(page,'#rename-deck'); fill(page,'#title','Renamed deck'); save(page)
        expect(page.locator('#deck-name')).to_have_text('Renamed deck')
        deck_id=library(page)['decks'][1]['id']; check('Create and rename deck')
        click(page,'#add-card'); fill(page,'#question','<img src=x onerror=alert(1)>'); fill(page,'#answer','Answer one'); fill(page,'#category','Testing'); save(page)
        expect(page.locator('#cards .question')).to_have_text('<img src=x onerror=alert(1)>')
        assert page.locator('#cards img').count()==0
        card_id=library(page)['decks'][1]['cards'][0]['id']
        page.get_by_role('button',name='Edit',exact=True).click(); fill(page,'#answer','Answer revised'); save(page)
        assert library(page)['decks'][1]['id']==deck_id and library(page)['decks'][1]['cards'][0]['id']==card_id
        check('Create and edit card, stable IDs, plain-text safety')
        click(page,'#add-card'); fill(page,'#question','Unsaved'); click(page,'#cancel'); assert page.locator('#cards article').count()==1
        check('Cancel does not save')
        backup=library(page); serialized=json.dumps(backup)
        page2=context.new_page(); page2.on('dialog',lambda d:d.accept()); fixture(page2,data={KEY:serialized})
        page2.get_by_role('button',name=re.compile('Renamed deck')).click(); expect(page2.locator('#cards .answer')).to_have_text('Answer revised'); check('Restore saved draft into new document (mock storage)')
        with tempfile.TemporaryDirectory() as t:
            with page.expect_download() as dl: click(page,'#export')
            download=dl.value; download.save_as(Path(t)/'library.json'); assert json.loads((Path(t)/'library.json').read_text())==backup
            with page.expect_download() as dl: click(page,'#legacy')
            dl.value.save_as(Path(t)/'deck.js'); assert (Path(t)/'deck.js').read_text().startswith('window.LEARNING_DECK = ')
            check('JSON and legacy downloads')
            page.locator('#import').set_input_files({'name':'broken.json','mimeType':'application/json','buffer':b'{broken'})
            expect(page.locator('#status')).to_contain_text('Import failed'); assert library(page)==backup
            page.locator('#import').set_input_files({'name':'library.json','mimeType':'application/json','buffer':serialized.encode()})
            expect(page.locator('#status')).to_contain_text('Library imported'); assert library(page)==backup
            check('Import validation and roundtrip')
        page.get_by_role('button',name=re.compile('Renamed deck')).click()
        page.get_by_role('button',name='Delete',exact=True).click(); assert len(library(page)['decks'][1]['cards'])==0
        click(page,'#delete-deck'); assert len(library(page)['decks'])==1 and len(library(page)['decks'][0]['cards'])==original_count
        check('Delete card and deck without altering other decks')
        assert not errors, errors
        phone=context.new_page()
        phone.set_viewport_size({'width':390,'height':844}); fixture(phone,editor=False)
        expect(phone.locator('#action')).to_have_text('Reveal answer'); click(phone,'#action'); expect(phone.locator('#side')).to_have_text('Answer'); click(phone,'#action'); expect(phone.locator('#side')).to_have_text('Question'); expect(phone.locator('#counter')).to_have_text(f'2 / {original_count}')
        check('Mobile-size review reveal/advance regression')
        browser.close()

if __name__=='__main__': main()

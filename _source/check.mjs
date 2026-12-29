import {chromium} from 'playwright';
import {preview} from 'vite';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';

const password=process.env.PREVIEW_PASSWORD;
assert(password,'Set PREVIEW_PASSWORD for the session');
const remote=process.env.PREVIEW_BASE;
const local=remote ? null : await preview({root:'_source',build:{outDir:'..'},preview:{host:'127.0.0.1',port:4175}});
const base=remote || local.resolvedUrls.local[0];
const browser=await chromium.launch({channel:'chrome',headless:true});
await mkdir('review',{recursive:true});

async function check(width,height) {
  const mobile=width===390;
  const page=await browser.newPage({viewport:{width,height},isMobile:mobile,hasTouch:mobile});
  page.setDefaultTimeout(7500);
  const el=css=>page.locator(css);
  const click=async css=>mobile?el(css).tap():el(css).click();
  const checkPhone=async scope=>{
    const link=el(scope+' .call-link');
    assert.ok(await link.isVisible(),scope+' call link');
    assert.equal(await link.getAttribute('href'),'tel:+79151212120');
    const rect=await link.boundingBox();
    assert.ok(rect.x>=0 && rect.x+rect.width<=width && rect.width>=44 && rect.height>=44);
    if(scope!=='header') assert.match(await link.innerText(),/\+7 \(915\) 121-21-20/);
  };
  const shot=name=>page.screenshot({path:'review/'+name+'-'+width+'.png'});
  const checkVoice=async file=>{
    const speaker=file.split('_')[0];
    await el('.portrait.'+speaker+' img').evaluate(i=>i.decode());
    const audio=el('.hint audio');
    await click('.listen');
    if (await audio.count()) {
      assert.equal(await audio.getAttribute('src'),'./media/audio/'+file);
      await page.waitForFunction(()=>document.querySelector('.hint audio')?.currentTime>0);
      assert.equal(await el('.listen').getAttribute('aria-pressed'),'true');
      await click('.listen');
      assert.ok(await audio.evaluate(a=>a.paused && a.currentTime===0));
    } else {
      const name=speaker==='timur'?'Тимура':'Зары';
      assert.equal(await el('.voice-note').innerText(),'Голос '+name+' добавим следующим шагом');
      await page.waitForTimeout(300);
      await shot(file.split('.')[0]);
    }
  };
  const errors=[];
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  page.on('pageerror',e=>errors.push(e.message));
  page.on('response',r=>{if(r.status()>=400)errors.push([r.status(),r.url()])});
  const targets=async()=>{
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'horizontal scroll');
    assert.deepEqual(await el('button:visible, a:visible').evaluateAll(nodes=>nodes.filter(n=>
      n.offsetWidth<44 || n.offsetHeight<44).map(n=>[n.className,n.offsetWidth,n.offsetHeight])),[]);
  };
  await page.goto(base);
  await el('[name=password]').fill(password);
  await click('.gate button');
  await page.waitForFunction(()=>document.querySelector('video')?.currentTime>0);
  await page.evaluate(()=>document.fonts.ready);
  await targets();
  await checkPhone('header');
  assert.equal(await el('header .points').isVisible(),!mobile);
  if(mobile) {
    const icon=el('header .call-icon');
    assert.deepEqual(await icon.evaluate(i=>[i.offsetWidth,i.offsetHeight,getComputedStyle(i).backgroundColor,getComputedStyle(i).color]),
      [40,40,'rgb(248, 244, 236)','rgb(11, 59, 60)']);
    const phone=await icon.boundingBox(), address=await el('.address').boundingBox();
    assert.ok(phone.x>=address.x+address.width);
  }
  assert.equal(await el('.slide').count(),8);
  assert.equal(await el('.current').getAttribute('data-slide'),'0');
  assert.ok(await el('video').evaluate(v=>v.muted && v.loop && v.playsInline && v.videoWidth>0));
  await el('.current + .slide img').evaluate(i=>i.decode());
  assert.equal(await el('.film span').innerText(),'Кто такие Зара и Тимур?');
  await shot('menu');
  if(mobile){
    const plus=await el('.plus').first().boundingBox(), nav=await el('.dock').boundingBox();
    console.log('first button bottom',plus.y+plus.height,'dock top',nav.y);
    assert.ok(plus.y+plus.height<=nav.y);
    const pause=await el('.pause').boundingBox(), dots=await el('.dots').boundingBox();
    assert.ok(pause.y===dots.y && pause.x>=dots.x+dots.width && pause.x+pause.width<=width);
  }
  await click('.pause');
  await page.waitForFunction(()=>document.querySelector('video').paused);
  // Sample the media element after mute/volume, not just its DOM attributes.
  await el('video').evaluate(video=>{
    const ctx=new AudioContext();
    const meter=ctx.createAnalyser();
    ctx.createMediaElementSource(video).connect(meter).connect(ctx.destination);
    const samples=new Float32Array(meter.fftSize);
    window.audioPeak=()=>{
      meter.getFloatTimeDomainData(samples);
      return Math.max(...samples.map(Math.abs));
    };
    document.querySelector('.sound').addEventListener('click',()=>ctx.resume(),{once:true});
  });
  await click('.sound');
  await el('.sound .lucide-volume-2').waitFor();
  await page.waitForFunction(()=>!document.querySelector('video').paused && window.audioPeak()>.001);
  console.log('Audio on',await page.evaluate(()=>window.audioPeak()));
  if(mobile) {
    await page.waitForTimeout(10500);
    assert.equal(await el('.current').getAttribute('data-slide'),'0');
    assert.ok(await el('video').evaluate(v=>!v.paused && !v.muted));
    await shot('sound');
  }
  await click('.sound');
  await el('.sound .lucide-volume-x').waitFor();
  await page.waitForFunction(()=>document.querySelector('video').muted && window.audioPeak()===0);
  if(mobile) {
    const mutedAt=Date.now();
    await el('.current[data-slide="1"]').waitFor({timeout:13500});
    assert.ok(Date.now()-mutedAt>=9000);
    await el('.dots button').first().click();
    await page.waitForTimeout(520);
  }
  await click('.pause');
  await page.waitForFunction(()=>document.querySelector('video').paused);
  if(mobile){
    const cdp=await page.context().newCDPSession(page);
    for(const [type,x] of [['touchStart',280],['touchMove',170],['touchMove',90],['touchEnd',0]]){
      await cdp.send('Input.dispatchTouchEvent',{type,touchPoints:x?[{x,y:200}]:[]});
    }
  } else await click('.next');
  await el('.current[data-slide="1"]').waitFor();
  for(let i=1;i<=7;i++){
    await el('.pages button').nth(i).click();
    await el('.current[data-slide="'+i+'"] img').evaluate(i=>i.decode());
    if(i===2) {await page.waitForTimeout(540);await shot('preorder')}
  }
  await el('.pages button').first().click();
  await page.waitForTimeout(520);
  await click('.film');
  await el('.duo img').evaluateAll(imgs=>Promise.all(imgs.map(i=>i.decode())));
  assert.match(await el('.panel-story p').first().innerText(),/который иногда втайне от неё кладёт гостям подарочный морс 😉$/);
  await page.waitForTimeout(360);
  await shot('story');
  await page.keyboard.press('Escape');
  await click('.address');
  await page.waitForTimeout(360);
  await checkPhone('.panel-delivery');
  await shot('delivery');
  await el('[name=address]').fill('Тестовый адрес');
  await click('form .primary');
  await el('dialog').waitFor({state:'detached'});
  assert.match(await el('.address').innerText(),/Тестовый адрес/);
  const nav=mobile?'.dock ':'header ';
  await click(nav+'.offers');
  await checkVoice('zara_promo_1.mp3');
  await click('.dismiss');
  await click('.offer:last-child');
  await click('.close');
  await click(mobile?'.dock button:nth-child(2)':'.points');
  await el('.portrait.timur img').evaluate(i=>i.decode());
  await targets();
  await page.waitForTimeout(350);
  await shot('points');
  await checkVoice('timur_points_1.mp3');
  await click('.dismiss');
  await click('.close');
  await el('input[type=search]').fill('тыквой');
  assert.equal(await el('.product').count(),1);
  await el('input[type=search]').fill('');
  await el('.categories button').first().click();
  assert.equal(await el('.product').count(),6);
  await el('.product-open').first().click();
  await el('.thumbs button').last().click();
  await el('.detail-photo img').evaluate(i=>i.decode());
  await click('.close');
  await el('.categories button').last().click();
  assert.equal(await el('.product').count(),3);
  const mors='.product-open[aria-label="Клюквенный морс"]';
  const portrait=el(mors+' .drink-art img');
  await portrait.evaluate(i=>i.decode());
  assert.equal(await portrait.getAttribute('src'),'./media/banners/timur.png');
  assert.equal(await el(mors+' .gift-badge').textContent(),'Подарок от 3 000 ₽');
  await page.waitForTimeout(480);
  await shot('drinks');
  await click(mors);
  await el('.detail-photo .drink-art img').evaluate(i=>i.decode());
  await page.waitForTimeout(350);
  await shot('cranberry');
  await click('.add');
  await checkVoice('timur_drink_1.mp3');
  await click('.dismiss');
  await click(nav+'.bag');
  await checkVoice('zara_cart_1.mp3');
  await click('.dismiss');
  await el('.line .drink-art img').evaluate(i=>i.decode());
  await click('.line .stepper button:first-child');
  await click('.close');
  await el('.categories button').nth(2).click();
  assert.equal(await el('.product').count(),1);
  await el('.categories button').nth(1).click();
  assert.equal(await el('.product').count(),7);
  await page.waitForTimeout(550);
  await shot('catalog');
  await el('.product-open').first().click();
  await el('.variants button').last().click();
  await el('.detail-photo img').evaluate(i=>i.decode());
  await page.waitForTimeout(350);
  await targets();
  await shot('product');
  assert.match(await el('.add').innerText(),/950/);
  await click('.add');
  await checkVoice('zara_first_pie_1.mp3');
  await click('.dismiss');
  await click('.product:first-child .stepper button:last-child');
  await el('.portrait.zara img').evaluate(i=>i.decode());
  assert.match(await el('.hint').innerText(),/Два сытных пирога/);
  await page.waitForTimeout(350);
  await shot('tip');
  await checkVoice('zara_two_savory_1.mp3');
  await click('.dismiss');
  await click('.product:nth-child(2) .plus');
  await click('.dismiss');
  await click(nav+'.bag');
  await checkVoice('timur_cart_1.mp3');
  assert.match(await el('.sum').innerText(),/3\s400/);
  await click('.line:nth-of-type(1) .stepper button:first-child');
  assert.match(await el('.sum').innerText(),/2\s450/);
  await checkVoice('timur_near_gift_1.mp3');
  await targets();
  await page.waitForTimeout(380);
  await shot('cart');
  await click('.close');
  await page.evaluate(()=>window.scrollTo({top:document.body.scrollHeight,behavior:'instant'}));
  await checkPhone('footer');
  const contact=await el('footer .call-link').boundingBox();
  assert.ok(contact.y+contact.height<=(mobile?(await el('.dock').boundingBox()).y:height));
  await shot('footer');
  await page.reload();
  await el('.stage').waitFor();
  assert.deepEqual(errors,[]);
  console.log(width,'passed');
  await page.close();
}
try {
  await check(390,844);
  await check(1440,900);
} finally {
  await browser.close();
  await local?.close();
}

import assert from 'node:assert/strict';
import {readFile,readdir} from 'node:fs/promises';
import {chromium} from 'playwright';
import {preview} from 'vite';

const password=process.env.PREVIEW_PASSWORD;
assert(password,'Set PREVIEW_PASSWORD for the session');
const copy=await readFile('_source/COPY.md','utf8');
const texts=new Map([...copy.matchAll(/^((?:timur|zara)_[a-z_]+_\d+\.mp3): (.+)$/gm)].map(([,file,text])=>[file,text]));
const files=(await readdir('media/audio')).filter(f=>f.endsWith('.mp3')).sort();
assert.equal(texts.size,23);
assert.deepEqual(files,[...texts.keys()].sort());

const live=process.env.PREVIEW_BASE;
const server=live?null:await preview({root:'_source',build:{outDir:'..'},preview:{host:'127.0.0.1',port:4178}});
const browser=await chromium.launch({channel:'chrome',headless:true});
try {
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  const errors=[], heard=new Set();
  page.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text())});
  page.on('pageerror',err=>errors.push(err.message));
  page.on('response',r=>{if(r.status()>=400)errors.push([r.status(),r.url()])});
  page.setDefaultTimeout(9500);
  const el=css=>page.locator(css);
  const tap=css=>el(css).tap();
  await page.clock.install();
  await page.goto(live||server.resolvedUrls.local[0]);
  await el('[name=password]').fill(password);
  await tap('.gate button');
  await tap('.pause');
  async function verify(stem) {
    const file=stem+'.mp3';
    const who=file.split('_')[0];
    const audio=el('.hint audio');
    assert.equal(await audio.getAttribute('src'),'./media/audio/'+file);
    assert.equal(await el('.hint p').textContent(),texts.get(file));
    const portrait=el('.hint .portrait img');
    assert.equal(await portrait.getAttribute('src'),'./media/banners/'+who+'.png');
    await portrait.evaluate(img=>img.decode());
    assert.ok(await audio.evaluate(a=>a.paused && a.currentTime===0 && !a.autoplay));
    if(heard.has(file)) return;
    await tap('.listen');
    await page.waitForFunction(()=>document.querySelector('.hint audio')?.currentTime>.08);
    assert.equal(await el('.listen').getAttribute('aria-pressed'),'true');
    const seconds=await audio.evaluate(a=>{a.playbackRate=4;return a.duration});
    assert.ok(Number.isFinite(seconds) && seconds>0,file);
    await page.waitForFunction(()=>document.querySelector('.hint audio')?.ended);
    await el('.listen[aria-pressed=false]').waitFor();
    assert.ok(await audio.evaluate(a=>!a.error && a.currentTime>=a.duration-.05));
    heard.add(file);
    console.log(file,seconds.toFixed(2)+'s');
  }
  const minus='.product .stepper button:first-child';
  const plus='.product .stepper button:last-child';
  const first=['zara_first_pie_1','zara_first_pie_2','timur_first_pie_1'];
  for(const name of first) {
    await el('.plus').first().tap();
    await verify(name);
    await tap(minus);
  }
  await el('.plus').first().tap();
  await verify(first[0]);
  const savory=['zara_two_savory_1','timur_two_savory_1','zara_two_savory_2'];
  const gifts=['timur_gift_unlocked_1','zara_gift_unlocked_1'];
  for(let i=0;i<3;i++){
    await tap(plus);
    await verify(savory[i]);
    await page.clock.fastForward(8800);
    await verify(gifts[i%2]);
    await tap(minus);
  }
  await tap(minus);
  await el('.categories button').first().tap();
  const near=['timur_near_gift_1','timur_near_gift_2','zara_near_gift_1'];
  for(let i=0;i<3;i++){
    await el('.plus').last().tap();
    await verify(i===1?'timur_combo_1':'zara_combo_1');
    await page.clock.fastForward(8800);
    await verify(near[i]);
    await tap(minus);
  }
  for(const [index,names] of [[2,['zara_sweet_1','timur_sweet_1']],[3,['timur_drink_1','zara_drink_1']]]){
    await el('.categories button').nth(index).tap();
    for(const name of [...names,names[0]]){
      await el('.plus').first().tap();
      await verify(name);
      await tap(minus);
    }
  }
  for(const [button,names] of [
    ['button:nth-child(2)',['timur_points_1','zara_points_1']],
    ['.offers',['zara_promo_1','timur_promo_1']],
    ['.bag',['zara_cart_1','timur_cart_1']]
  ]) {
    if(button==='.bag') {
      await el('.categories button').nth(1).tap();
      await el('.plus').first().tap();
      await tap('.dismiss');
    }
    for(const name of [...names,names[0]]){
      await tap('.dock '+button);
      await verify(name);
      await tap('.close');
    }
  }
  // Change the selected drink while the first recording is playing.
  await el('.categories button').last().tap();
  await el('.plus').first().tap();
  await tap('.listen');
  const previous=await el('.hint audio').elementHandle();
  await page.waitForFunction(a=>a.currentTime>0,previous);
  await tap(plus);
  await tap('.listen');
  await page.waitForFunction(()=>document.querySelector('.hint audio')?.currentTime>0);
  assert.ok(await previous.evaluate(a=>a.paused && a.currentTime===0));
  await tap('.dismiss');
  assert.deepEqual([...heard].sort(),files);
  assert.deepEqual(errors,[]);
  console.log(heard.size,'recordings passed, including rotation and interruption');
} finally {
  await browser.close();
  await server?.close();
}

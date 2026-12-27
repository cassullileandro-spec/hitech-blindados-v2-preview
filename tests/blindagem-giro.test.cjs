const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');
const source = fs.readFileSync(path.join(root, 'assets/blindagem-v3.js'), 'utf8');
const html = fs.readFileSync(path.join(root, 'blindagem.html'), 'utf8');
const keys = ['vidros','portas','opaca','unioes','pneus','mecanismos'];
const framePath = n => `assets/media/showroom-03/giro-quadros/${String(n).padStart(4,'0')}.webp?v=20261218`;
const flush = () => new Promise(resolve => setImmediate(resolve));
async function finishMotion(s, promise) {
  let done = false;
  const tracked = promise.finally(() => { done = true; });
  for (let i = 0; i <= 32 && !done; i++) { await flush(); if (!done) s.paint(i * 100); }
  await tracked;
}

class Element {
  constructor() {
    this.listeners = {}; this.attrs = {}; this.style = {}; this.dataset = {};
    this.hidden = false; this.disabled = false; this.textContent = ''; this.animations = 0;
    const classes = new Set();
    this.classList = {add:value => classes.add(value), remove:value => classes.delete(value), contains:value => classes.has(value)};
  }
  addEventListener(type, fn) { (this.listeners[type] ||= []).push(fn); }
  fire(type, data={}) { return Promise.all((this.listeners[type] || []).map(fn => fn({preventDefault(){}, ...data}))); }
  setAttribute(name, value) { this.attrs[name] = value; }
  getAttribute(name) { return this.attrs[name]; }
  set src(value) { this.attrs.src = value; }
  get src() { return this.attrs.src; }
  focus() { this.focused = true; }
  animate() { this.animations++; return {cancel(){}}; }
  setPointerCapture(id) { this.capture = id; }
  getBoundingClientRect() { return {top:0,left:0,width:this.width || 1000,height:560}; }
  scrollIntoView() {}
}
function setup(t, {width=1920, defer='', failures=new Set(), reduced=false}={}) {
  const nodes = Object.fromEntries(['stage','image','spin','camera','cut','previousCut','drag','pins','panel','content','status','hint','play','retry','count'].map(key => [key,new Element()]));
  const actions = Object.fromEntries(['previous','next','play','home','retry','close','previous-detail','next-detail'].map(key => [key,key === 'play' || key === 'retry' ? nodes[key] : new Element()]));
  Object.entries(actions).forEach(([key,node]) => {node.dataset.action=key;});
  const parts = [...keys,...keys].map(key => { const item=new Element(); item.dataset.part=key; return item; });
  const articles = keys.map(key => {
    const article=new Element(); article.hidden=true; article.dataset.detail=key;
    article.dataset.cutClip=html.match(new RegExp(`data-detail="${key}" data-cut-clip="([^"]+)"`))[1];
    article.querySelector=() => ({textContent:key}); return article;
  });
  nodes.panel.querySelectorAll=() => articles;
  nodes.stage.querySelectorAll=selector => selector === '[data-part]' ? parts : selector === '[data-action]' ? Object.values(actions) : [actions.previous,actions.next,actions.play];
  const selectors={'.tour-frame':'image','.tour-spin':'spin','.tour-camera':'camera','.tour-cut':'cut','.tour-cut-previous':'previousCut','.tour-drag':'drag','.tour-pins':'pins','.tour-detail':'panel','.tour-panel-content':'content','.tour-status':'status','#tour-hint':'hint','[data-action="play"]':'play','[data-action="retry"]':'retry','.tour-detail-count':'count'};
  nodes.stage.querySelector=selector => nodes[selectors[selector]];
  nodes.image.src='assets/media/showroom-03/visao-geral.webp?v=20261218';
  nodes.spin.src=framePath(1); nodes.spin.hidden=true; nodes.cut.hidden=true; nodes.previousCut.hidden=true; nodes.panel.hidden=true;
  nodes.drag.width=width;
  const requests=[], pending=new Map(), frames=new Map(), timers=new Set(); let id=0;
  class Image {
    set src(src) {
      requests.push(src);
      const complete=() => failures.has(src) ? this.onerror() : this.onload();
      if(src===defer) pending.set(src,complete); else Promise.resolve().then(complete);
    }
  }
  const document = new Element(), window = new Element(), preference = new Element();
  document.querySelector=() => nodes.stage; preference.matches=reduced;
  vm.runInNewContext(source, {document,window,matchMedia:() => preference,Image,
    setTimeout:(fn,ms) => {const timer=setTimeout(fn,ms);timers.add(timer);return timer;},
    clearTimeout:timer => {timers.delete(timer);clearTimeout(timer);},
    requestAnimationFrame:fn => {frames.set(++id,fn);return id;},
    cancelAnimationFrame:id => frames.delete(id),
    IntersectionObserver:class { constructor(fn) {this.callback=fn;} observe() {} }
  });
  t.after(() => timers.forEach(clearTimeout));
  return {nodes,actions,parts,articles,requests,failures,preference,document,window,frames,
    paint:(now=0) => {for(const [key,fn] of [...frames]) {frames.delete(key);fn(now);}},
    release:() => {const done=pending.get(defer);defer='';done();},
    down:(x,y=100) => nodes.drag.fire('pointerdown',{isPrimary:true,button:0,pointerId:1,clientX:x,clientY:y}),
    move:(x,y=100) => nodes.drag.fire('pointermove',{pointerId:1,clientX:x,clientY:y,cancelable:true}),
    up:(x,y=100) => nodes.drag.fire('pointerup',{pointerId:1,clientX:x,clientY:y})};
}

test('prepares only the 217 frames of the 270-degree arc and keeps the latest drag while loading',async t => {
  const s=setup(t,{defer:framePath(217)}); await flush();
  assert.equal(s.requests.filter(url=>url.includes('/giro-quadros/')).length,217);
  assert.equal(s.nodes.pins.hidden,false);
  await s.down(400); await s.move(300); await s.move(200); s.paint();
  assert.equal(s.nodes.spin.hidden,true); assert.equal(s.actions.next.disabled,true);
  s.release(); await flush();
  assert.equal(s.nodes.spin.hidden,false); assert.equal(s.nodes.spin.src,framePath(161));
  assert.equal(s.actions.next.disabled,false);
  assert.equal(s.requests.length,218);
});

for(const width of [390,768,1024,1920]) test(`approved drag, vertical scroll and cancellation at ${width}px`,async t => {
  const s=setup(t,{width}); await flush(); const loads=s.requests.length;
  await s.down(300); await s.move(299,180); await s.move(150,180); s.paint();
  assert.equal(s.nodes.spin.hidden,true,'Vertical gestures leave the page scrollable');
  await s.down(300); await s.move(250); await s.move(225); await s.move(200);
  assert.equal(s.frames.size,1); s.paint();
  assert.equal(s.nodes.spin.src,framePath(81)); assert.equal(s.nodes.pins.hidden,true);
  assert.equal(s.requests.length,loads,'No new requests while dragging');
  await s.nodes.drag.fire('pointercancel'); await s.move(100); s.paint();
  assert.equal(s.nodes.spin.src,framePath(81));
  await finishMotion(s,s.actions.home.fire('click'));
  await s.down(300); await s.move(250); await s.move(300); s.paint(); await s.up(300);
  assert.equal(s.nodes.spin.src,framePath(1)); assert.equal(s.nodes.pins.hidden,false);
});

test('keyboard respects both endpoints and explicit playback stops on blur',async t => {
  const s=setup(t); await flush();
  await s.nodes.drag.fire('keydown',{key:'End'});
  assert.equal(s.nodes.spin.src,framePath(217));
  await s.nodes.drag.fire('keydown',{key:'ArrowRight'}); assert.equal(s.nodes.spin.src,framePath(217));
  await s.nodes.drag.fire('keydown',{key:'ArrowLeft'}); assert.equal(s.nodes.spin.src,framePath(207));
  await finishMotion(s,s.actions.home.fire('click')); await s.actions.play.fire('click');
  s.paint(0);s.paint(1000);assert.equal(s.nodes.spin.src,framePath(25));
  assert.equal(s.actions.play.attrs['aria-pressed'],'true');
  await s.window.fire('blur'); s.paint(2000);
  assert.equal(s.nodes.spin.src,framePath(25));assert.equal(s.actions.play.attrs['aria-pressed'],'false');
});

test('playback stops at 270 degrees and a second play returns along the same arc',async t => {
  const s=setup(t); await flush();
  await s.actions.play.fire('click');s.paint(0);s.paint(9000);
  assert.equal(s.nodes.spin.src,framePath(217));
  assert.equal(s.actions.next.disabled,true);assert.equal(s.actions.previous.disabled,false);
  assert.equal(s.actions.play.attrs['aria-pressed'],'false');
  assert.equal(s.nodes.pins.hidden,true);
  await s.actions.play.fire('click');s.paint(10000);s.paint(11000);
  assert.equal(s.nodes.spin.src,framePath(193));
  s.paint(19000);assert.equal(s.nodes.spin.src,framePath(1));
  assert.equal(s.actions.previous.disabled,true);assert.equal(s.actions.next.disabled,false);
  assert.equal(s.actions.play.attrs['aria-pressed'],'false');
  assert.equal(s.nodes.pins.hidden,false);
  assert(!s.requests.some(url=>/\/giro-quadros\/02(?:1[89]|[2-8]\d)\.webp/.test(url)));
});

test('drag never crosses either endpoint and reverses immediately at the limit',async t => {
  const s=setup(t);await flush();
  await s.down(300);await s.move(-100);s.paint();
  assert.equal(s.nodes.spin.src,framePath(217));
  await s.move(-80);s.paint();assert.equal(s.nodes.spin.src,framePath(201));
  await s.move(400);s.paint();assert.equal(s.nodes.spin.src,framePath(1));
  await s.move(380);s.paint();assert.equal(s.nodes.spin.src,framePath(17));
  await s.up(380);
});

test('all six photo cuts retain zoom 1.15, matching card and focus return',async t => {
  const s=setup(t); await flush();
  for(const [index,key] of keys.entries()) {
    await finishMotion(s,s.parts[index].fire('click'));
    assert.equal(s.nodes.panel.hidden,false);assert.equal(s.nodes.spin.hidden,true);
    assert.match(s.nodes.camera.style.transform,/scale\(1\.15\)/);
    assert.equal(s.nodes.cut.hidden,false);assert.match(s.nodes.cut.src,new RegExp(`/cortes/${key}\.webp`));
    assert.equal(s.nodes.cut.style.clipPath,s.articles[index].dataset.cutClip);
    assert.equal(s.articles.filter(a=>!a.hidden).length,1);assert.equal(s.articles[index].hidden,false);
    assert.equal(s.parts[index].attrs['aria-expanded'],'true');
    await s.actions.close.fire('click');
    assert.equal(s.nodes.panel.hidden,true);assert.equal(s.nodes.camera.style.transform,'none');
    assert.equal(s.nodes.pins.hidden,false);assert.equal(s.parts[index].focused,true);
  }
});

test('switching cuts keeps the same camera and preserves the previous cut until the next loads',async t => {
  const nextUrl='assets/media/showroom-03/cortes/portas.webp?v=20261218';
  const s=setup(t,{defer:nextUrl}); await flush();
  await s.parts[0].fire('click');
  const view=s.nodes.camera.style.transform, original=s.nodes.cut.src;
  const switching=s.parts[1].fire('click');await flush();
  assert.equal(s.nodes.previousCut.hidden,false);
  assert.equal(s.nodes.previousCut.src,original);
  assert.equal(s.nodes.cut.hidden,true);
  assert.equal(s.nodes.camera.style.transform,view);
  s.release();await switching;await flush();
  assert.equal(s.nodes.cut.src,nextUrl);
  assert.equal(s.nodes.camera.style.transform,view);
  assert.equal(s.nodes.previousCut.hidden,true);
  assert.equal(s.nodes.cut.hidden,false);
});

test('six cards reveal their cuts over the aligned first frame; taps keep the spin at 1x',async t => {
  const s=setup(t); await flush();await s.actions.next.fire('click');
  for(const [index] of keys.entries()) {
    await finishMotion(s,s.parts[index].fire('click'));
    assert.equal(s.nodes.spin.hidden,false);assert.equal(s.nodes.spin.src,framePath(1));
    assert.equal(s.nodes.panel.hidden,false);assert.equal(s.nodes.cut.hidden,false);
    assert.match(s.nodes.cut.src,new RegExp(`/cortes/${keys[index]}\\.webp`));
    assert.match(s.nodes.camera.style.transform,/scale\(1\.15\)/);
    await s.actions.close.fire('click');
    assert.equal(s.nodes.spin.hidden,false);assert.equal(s.nodes.panel.hidden,true);
    assert.equal(s.nodes.camera.style.transform,'none');assert.equal(s.nodes.pins.hidden,false);
  }
  await s.down(200);await s.up(200);
  assert.equal(s.nodes.camera.style.transform,'none');assert.equal(s.nodes.pins.hidden,false);
  await s.actions.play.fire('click');s.paint(0);s.paint(1000);
  const currentFrame=s.nodes.spin.src;
  await s.down(200);await s.up(200);s.paint(2000);
  assert.equal(s.nodes.camera.style.transform,'none');
  assert.equal(s.nodes.spin.src,currentFrame,'A tap pauses without changing the angle or scale');
  assert.equal(s.actions.play.attrs['aria-pressed'],'false');
  await s.down(200);await s.up(200);
  assert.equal(s.nodes.camera.style.transform,'none');
});

test('return from an intermediate angle advances through the original sequence before revealing the cut',async t => {
  const s=setup(t); await flush();
  for(let i=0;i<11;i++) await s.actions.next.fire('click');
  assert.equal(s.nodes.spin.src,framePath(111));
  const selected=s.parts[2].fire('click');
  assert.equal(s.nodes.spin.src,framePath(111),'No immediate jump to the first frame');
  assert.equal(s.nodes.cut.hidden,true);
  s.paint(0);s.paint(500);
  assert.notEqual(s.nodes.spin.src,framePath(1));
  assert.notEqual(s.nodes.spin.src,framePath(111));
  assert.equal(s.nodes.cut.hidden,true);
  for(let t=600;t<=2500;t+=100){s.paint(t);await flush();}
  await selected;
  assert.equal(s.nodes.spin.src,framePath(1));
  assert.equal(s.nodes.cut.hidden,false);
  assert.equal(s.nodes.stage.classList.contains('is-returning'),false);
});

test('return to overview keeps the turntable visible until the opening angle is restored',async t => {
  const s=setup(t); await flush();
  await s.nodes.drag.fire('keydown',{key:'End'});
  assert.equal(s.nodes.spin.src,framePath(217));
  const before=s.nodes.spin.src;
  const home=s.actions.home.fire('click');
  assert.equal(s.nodes.spin.src,before);
  assert.equal(s.nodes.spin.hidden,false);
  s.paint(0);s.paint(500);
  assert(s.nodes.spin.src < before,'Returns backwards rather than crossing the removed arc');
  assert.equal(s.nodes.spin.hidden,false);
  for(let t=600;t<=2500;t+=100){s.paint(t);await flush();}
  await home;
  assert.equal(s.nodes.spin.hidden,true);
  assert.equal(s.nodes.pins.hidden,false);
});

test('a failed frame keeps photo and points usable and retries only the failed asset',async t => {
  const bad=framePath(217),s=setup(t,{failures:new Set([bad])}); await flush();
  await s.actions.next.fire('click');
  assert.match(s.nodes.status.textContent,/Não foi possível/);assert.equal(s.nodes.retry.hidden,false);
  assert.equal(s.nodes.spin.hidden,true);assert.equal(s.nodes.pins.hidden,false);
  s.failures.clear();const before=s.requests.length;await s.actions.retry.fire('click');
  assert.equal(s.requests.length,before+1);assert.equal(s.nodes.spin.hidden,false);
  assert.equal(s.nodes.status.textContent,'');assert.equal(s.nodes.retry.hidden,true);
});

test('returning home during a pending rotation prevents late playback',async t => {
  const s=setup(t,{defer:framePath(217)});await flush();
  const pending=s.actions.play.fire('click');await flush();await finishMotion(s,s.actions.home.fire('click'));
  s.release();await pending;await flush();s.paint(1000);
  assert.equal(s.nodes.spin.hidden,true);assert.equal(s.nodes.pins.hidden,false);
  assert.equal(s.actions.play.attrs['aria-pressed'],'false');assert.equal(s.nodes.status.textContent,'');
});

test('cut failure leaves explanatory card accessible; retry restores it without animations in reduced motion',async t => {
  const url='assets/media/showroom-03/cortes/vidros.webp?v=20261218';
  const s=setup(t,{failures:new Set([url]),reduced:true});await flush();
  await s.parts[0].fire('click');assert.equal(s.nodes.panel.hidden,false);
  assert.equal(s.nodes.cut.hidden,true);assert.match(s.nodes.status.textContent,/explicação continua/);
  s.failures.clear();await s.actions.retry.fire('click');
  assert.equal(s.nodes.cut.hidden,false);assert.equal(s.nodes.content.animations,0);assert.equal(s.nodes.cut.animations,0);
  await s.nodes.stage.fire('keydown',{key:'Escape'});assert.equal(s.nodes.panel.hidden,true);
});

test('published page points to exactly the available sequence and keeps the overlay layout',() => {
  const files=fs.readdirSync(path.join(root,'assets/media/showroom-03/giro-quadros')).sort();
  assert.deepEqual(files,Array.from({length:288},(_,i)=>`${String(i+1).padStart(4,'0')}.webp`));
  assert.deepEqual(fs.readFileSync(path.join(root,'assets/media/showroom-03/visao-geral.webp')),fs.readFileSync(path.join(root,'assets/media/showroom-03/giro-quadros/0001.webp')));
  assert.match(html,/<img class="tour-spin"[^>]+width="1920"[^>]+height="1080"/);
  assert.doesNotMatch(html,/<video class="tour-spin"/);assert.match(html,/aria-valuemax="216"/);
  const css=fs.readFileSync(path.join(root,'assets/blindagem-v3.css'),'utf8');
  assert.match(css,/\.tour-detail \{ position:absolute; z-index:5/);
  assert.match(css,/\.tour-stage \{[^}]*aspect-ratio:16\/9/);
  assert.match(css,/\.tour-visual \{ width:100%/);
  assert.match(css,/touch-action:pan-y/);assert.match(css,/@media\(max-width:600px\)/);
  assert.match(css,/@media\(min-width:601px\) and \(max-width:1180px\)/);
});

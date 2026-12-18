(() => {
  const stage = document.querySelector('#compass-tour');
  if (!stage) return;
  const image = stage.querySelector('.tour-frame');
  const spin = stage.querySelector('.tour-spin');
  const camera = stage.querySelector('.tour-camera');
  const cut = stage.querySelector('.tour-cut');
  const previousCut = stage.querySelector('.tour-cut-previous');
  const dragSurface = stage.querySelector('.tour-drag');
  const pins = stage.querySelector('.tour-pins');
  const panel = stage.querySelector('.tour-detail');
  const content = stage.querySelector('.tour-panel-content');
  const status = stage.querySelector('.tour-status');
  const hint = stage.querySelector('#tour-hint');
  const play = stage.querySelector('[data-action="play"]');
  const retry = stage.querySelector('[data-action="retry"]');
  const parts = [...stage.querySelectorAll('[data-part]')];
  const articles = [...panel.querySelectorAll('[data-detail]')];
  const keys = articles.map(article => article.dataset.detail);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const images = new Map();
  const FRAME_COUNT = 288;
  // Os seis cortes compartilham uma única câmera de detalhe.
  const DETAIL_VIEW = [.05,.04,1.15];
  let active = null, ready = false, busy = false, revision = 0, fade = null, previousFade = null;
  let sequencePromise = null, sequenceReady = false, frame = 0, drag = null, requestedFrame = 0;
  let retryAction = null, lastTrigger = null, pendingFrame = null, paint = 0, playFrame = 0;
  let playing = false, playRequested = false, fromSpin = false, spinZoom = false;
  const cutSource = key => `assets/media/showroom-03/cortes/${key}.webp?v=20261218`;
  const frameSource = index => `assets/media/showroom-03/giro-quadros/${String(index + 1).padStart(4,'0')}.webp?v=20261218`;
  const wrap = value => (Math.round(value) % FRAME_COUNT + FRAME_COUNT) % FRAME_COUNT;
  function showFrame(value) {
    frame = wrap(value);
    const source = frameSource(frame);
    if (spin.getAttribute('src') !== source) spin.src = source;
    dragSurface.setAttribute('aria-valuenow', String(frame));
    dragSurface.setAttribute('aria-valuetext', `Quadro ${frame + 1} de ${FRAME_COUNT}`);
    syncPins();
  }
  function queueFrame(value) {
    pendingFrame = wrap(value);
    if (paint) return;
    paint = requestAnimationFrame(() => {
      const target = pendingFrame;
      pendingFrame = null; paint = 0;
      showFrame(target);
    });
  }
  function stop() {
    playing = false; playRequested = false;
    cancelAnimationFrame(playFrame); playFrame = 0;
    cancelAnimationFrame(paint); paint = 0; pendingFrame = null;
    play.textContent = 'Girar';
    play.setAttribute('aria-pressed', 'false');
    syncPins();
  }
  function start() {
    const first = frame;
    let started = null;
    playing = true;
    play.textContent = 'Pausar giro'; play.setAttribute('aria-pressed', 'true');
    function tick(now) {
      if (!playing) return;
      if (started === null) started = now;
      showFrame(first + Math.floor((now - started) * 24 / 1000));
      playFrame = requestAnimationFrame(tick);
    }
    playFrame = requestAnimationFrame(tick);
  }
  // Reposicionar usando os próprios quadros do giro, pelo caminho angular mais curto.
  function alignOpening(ticket) {
    if (spin.hidden || frame === 0) return Promise.resolve();
    if (reduced.matches || document.hidden) {
      showFrame(0);
      return Promise.resolve();
    }
    const origin = frame;
    const distance = origin <= FRAME_COUNT / 2 ? -origin : FRAME_COUNT - origin;
    const duration = Math.max(240, Math.min(2400, Math.abs(distance) * 16));
    return new Promise(resolve => {
      let started = null;
      function tick(now) {
        if (ticket !== revision || spin.hidden) { resolve(); return; }
        if (started === null) started = now;
        const progress = Math.min(1, (now - started) / duration);
        const eased = progress * progress * (3 - 2 * progress);
        showFrame(origin + distance * eased);
        if (progress < 1) requestAnimationFrame(tick);
        else { showFrame(0); resolve(); }
      }
      requestAnimationFrame(tick);
    });
  }
  function setBusy(value) {
    busy = value;
    stage.setAttribute('aria-busy', String(value));
    dragSurface.setAttribute('aria-disabled', String(value || !ready));
    stage.querySelectorAll('[data-action="previous"], [data-action="next"], [data-action="play"]').forEach(button => { button.disabled = value || !ready; });
  }
  function moveCamera(key) {
    const [x,y,preferredScale] = DETAIL_VIEW;
    if (!key) { camera.style.transform = 'none'; return; }
    let scale = preferredScale, offsetX = -scale * x, offsetY = -scale * y;
    if (!panel.hidden && window.innerWidth) {
      const box = dragSurface.getBoundingClientRect(), card = panel.getBoundingClientRect();
      const sidePanel = window.innerWidth > 1180 || (window.innerWidth > 600 && window.innerWidth >= window.innerHeight);
      // O cover pode ampliar o quadro além da largura útil. Ajustar o detalhe
      // para preservar a carroceria inteira, mesmo ao lado do painel.
      if (sidePanel && box.width && card.left > 32) {
        const leftMargin = window.innerWidth > 1180 ? 40 : 16;
        scale = Math.min(scale,(card.left - 16 - leftMargin) / (.64 * box.width));
        const rightLimit = (card.left - 16 - box.left) / box.width - scale * .82;
        const leftLimit = (leftMargin - box.left) / box.width - scale * .18;
        offsetX = Math.max(leftLimit, Math.min(-scale*x, rightLimit));
        // Manter o ponto de apoio dos pneus na mesma linha da visão geral.
        offsetY = (1 - scale) * .86;
      } else if (!sidePanel && box.height) {
        const headingBottom = stage.querySelector('.tour-heading')?.getBoundingClientRect().bottom || 0;
        const cardTop = panel.offsetParent === stage ? stage.getBoundingClientRect().top + panel.offsetTop : card.top;
        const availableHeight = cardTop - 16 - headingBottom - 8;
        if (availableHeight > 0) scale = Math.min(scale,availableHeight / (.56 * box.height));
        const bottomLimit = (cardTop - 16 - box.top) / box.height - scale * .86;
        const topLimit = (headingBottom + 8 - box.top) / box.height - scale * .30;
        offsetX = -scale*x;
        offsetY = Math.max(topLimit, Math.min(-scale*y, bottomLimit));
      }
    }
    camera.style.transform = `translate(${offsetX*100}%, ${offsetY*100}%) scale(${scale})`;
  }
  const TAP_ZOOM = 1.15;
  const HINT_SPIN = 'Arraste para girar. Toque no carro para aproximar. “Visão geral” traz os pontos de proteção.';
  function zoomAt(fx, fy) {
    const edge = 1 - TAP_ZOOM, pick = value => Math.min(0, Math.max(edge, .5 - TAP_ZOOM * value));
    camera.style.transform = `translate(${pick(fx)*100}%, ${pick(fy)*100}%) scale(${TAP_ZOOM})`;
    spinZoom = true; pins.hidden = true;
    hint.textContent = 'Toque no carro para voltar ao tamanho normal.';
  }
  function zoomOut() {
    if (!spinZoom) return;
    spinZoom = false; moveCamera(null); syncPins();
  }
  function hidePreviousCut() {
    previousFade?.cancel(); previousFade = null; previousCut.hidden = true;
  }
  function hideCut() {
    fade?.cancel(); fade = null; cut.hidden = true; hidePreviousCut();
  }
  function keepCutForTransition() {
    if (reduced.matches) { hideCut(); return false; }
    if (!cut.hidden) {
      hidePreviousCut();
      previousCut.src = cut.src;
      previousCut.style.clipPath = cut.style.clipPath;
      previousCut.hidden = false;
      fade?.cancel(); fade = null; cut.hidden = true;
    }
    return !previousCut.hidden;
  }
  function revealCut(crossfade) {
    if (reduced.matches) { hidePreviousCut(); return; }
    if (crossfade) {
      const animation = previousCut.animate([{opacity:1},{opacity:0}],{duration:330,fill:'forwards',easing:'ease-in-out'});
      previousFade = animation;
      Promise.resolve(animation.finished).then(() => {
        if (previousFade === animation) hidePreviousCut();
      }).catch(() => {});
    }
    fade = cut.animate([{opacity:0},{opacity:1}],{
      duration:crossfade ? 330 : 360, delay:crossfade ? 0 : 140,fill:'backwards',easing:'ease-in-out'
    });
  }
  function closePanel() {
    active = null; spinZoom = false; panel.hidden = true; stage.classList.remove('has-detail'); stage.classList.remove('is-returning');
    parts.forEach(button => button.setAttribute('aria-expanded', 'false'));
    moveCamera(null); hideCut();
  }
  // Os pontos correspondem ao ângulo inicial, também usado pela foto e pelos cortes.
  function syncPins() {
    if (!ready || active || busy || spinZoom) return;
    const rest = spin.hidden || (!playing && !drag?.active && (frame < 4 || frame >= FRAME_COUNT - 4));
    pins.hidden = !rest;
    if (!spin.hidden) hint.textContent = rest ? 'Arraste para girar. Toque nos números para explorar.' : HINT_SPIN;
  }
  async function closeDetail(trigger) {
    const ticket = ++revision;
    if (!reduced.matches && !cut.hidden) {
      fade?.cancel();
      fade = cut.animate([{opacity:1},{opacity:0}],{duration:180,fill:'forwards',easing:'ease-out'});
      try { await fade.finished; } catch {}
      if (ticket !== revision) return;
    }
    if (!fromSpin || spin.hidden) return overview(trigger);
    closePanel(); retry.hidden = true; status.textContent = ''; setBusy(false);
    syncPins(); trigger?.focus({preventScroll:true});
  }
  function loadImage(src) {
    if (images.has(src)) return images.get(src);
    const promise = new Promise((resolve, reject) => {
      const preload = new Image();
      const timeout = setTimeout(() => reject(new Error('timeout')), 45000);
      preload.onload = () => { clearTimeout(timeout); resolve(); };
      preload.onerror = () => { clearTimeout(timeout); reject(new Error('image')); };
      preload.src = src;
    });
    images.set(src, promise);
    promise.catch(() => images.delete(src));
    return promise;
  }
  function loadSequence() {
    if (sequenceReady) return Promise.resolve();
    if (sequencePromise) return sequencePromise;
    // Preparar todos os quadros evita buscas na rede durante o arraste aprovado na prévia.
    sequencePromise = Promise.all(Array.from({length:FRAME_COUNT}, (_, index) => loadImage(frameSource(index))))
      .then(() => { sequenceReady = true; })
      .catch(error => { sequencePromise = null; throw error; });
    return sequencePromise;
  }
  async function overview(trigger) {
    const ticket = ++revision;
    const returning = !spin.hidden && sequenceReady && frame !== 0;
    stop(); drag = null; closePanel(); pins.hidden = true;
    retry.hidden = true; status.textContent = returning ? 'Voltando à visão geral…' : 'Carregando o veículo…'; setBusy(true);
    try {
      await Promise.all([loadImage(image.src), returning ? alignOpening(ticket) : Promise.resolve()]);
      if (ticket !== revision) return;
      spin.hidden = true;
      ready = true; pins.hidden = false; status.textContent = '';
      dragSurface.setAttribute('aria-valuenow', '0');
      dragSurface.setAttribute('aria-valuetext', 'Visão geral');
      hint.textContent = 'Arraste para girar. Toque nos números para explorar.';
      trigger?.focus({preventScroll:true});
      loadSequence().catch(() => {});
    } catch {
      if (ticket !== revision) return;
      status.textContent = 'Não foi possível carregar o veículo. Tente novamente.';
      retryAction = () => overview(trigger); retry.hidden = false;
    } finally { if (ticket === revision) setBusy(false); }
  }
  async function select(key, trigger) {
    if (!keys.includes(key)) return;
    const ticket = ++revision, article = articles[keys.indexOf(key)];
    const overSpin = !spin.hidden && sequenceReady;
    stop(); drag = null;
    const crossfade = keepCutForTransition();
    spinZoom = false; pins.hidden = true; retry.hidden = true; setBusy(true);
    const returning = overSpin && frame !== 0 && !reduced.matches;
    if (!overSpin) spin.hidden = true;
    if (returning) stage.classList.add('is-returning');
    fromSpin = overSpin;
    lastTrigger = trigger || lastTrigger; active = key;
    if (stage.getBoundingClientRect().top < 0) stage.scrollIntoView({block:'start',behavior:reduced.matches?'instant':'smooth'});
    panel.hidden = false; stage.classList.add('has-detail');
    articles.forEach(item => { item.hidden = item !== article; });
    panel.scrollTop = 0;
    parts.forEach(button => button.setAttribute('aria-expanded', String(button.dataset.part === key)));
    stage.querySelector('.tour-detail-count').textContent = `${String(keys.indexOf(key) + 1).padStart(2,'0')} / 06`;
    status.textContent = 'Preparando o detalhe…';
    if (!reduced.matches) content.animate([{opacity:0,transform:'translateY(14px)'},{opacity:1,transform:'none'}],{duration:320,easing:'ease-out'});
    try {
      const [assets] = await Promise.allSettled([
        Promise.all([loadImage(image.src), loadImage(cutSource(key))]),
        overSpin ? alignOpening(ticket) : Promise.resolve()
      ]);
      if (ticket !== revision) return;
      stage.classList.remove('is-returning');
      if (assets.status === 'rejected') throw assets.reason;
      ready = true; moveCamera(key);
      cut.src = cutSource(key);
      cut.alt = `Corte conceitual ilustrativo: ${article.querySelector('.tour-kicker').textContent}.`;
      cut.style.clipPath = article.dataset.cutClip;
      cut.hidden = false;
      revealCut(crossfade);
      status.textContent = ''; hint.textContent = 'Toque em “Visão geral” para explorar o veículo novamente.';
    } catch {
      if (ticket !== revision) return;
      moveCamera(null); hideCut();
      status.textContent = 'O corte não carregou. A explicação continua disponível no card.';
      retryAction = () => select(key,lastTrigger); retry.hidden = false;
    } finally {
      if (ticket === revision) { stage.classList.remove('is-returning'); setBusy(false); panel.focus({preventScroll:true}); }
    }
  }
  async function spinTo(value, autoplay = false) {
    const ticket = ++revision;
    requestedFrame = wrap(value);
    stop(); playRequested = autoplay; closePanel(); pins.hidden = true; retry.hidden = true; setBusy(true);
    status.textContent = 'Preparando o giro…';
    try {
      await loadSequence();
      if (ticket !== revision) return;
      spin.hidden = false; showFrame(requestedFrame); hint.textContent = HINT_SPIN;
      if (autoplay && playRequested) start();
      status.textContent = '';
    } catch {
      if (ticket !== revision) return;
      stop(); spin.hidden = true; pins.hidden = !ready;
      status.textContent = 'Não foi possível carregar o giro. Você ainda pode explorar os seis pontos.';
      retryAction = () => spinTo(value,autoplay); retry.hidden = false;
    } finally { if (ticket === revision) { setBusy(false); syncPins(); } }
  }
  parts.forEach(button => button.addEventListener('click',() => select(button.dataset.part,button)));
  stage.querySelectorAll('[data-action]').forEach(button => button.addEventListener('click',() => {
    const action = button.dataset.action;
    if (action === 'home') return overview();
    if (action === 'retry') return retryAction?.();
    if (action === 'close') return closeDetail(lastTrigger);
    if (action.endsWith('-detail')) return select(keys[(keys.indexOf(active)+(action==='next-detail'?1:-1)+keys.length)%keys.length]);
    if (!ready || busy) return;
    if (action === 'play') return playing ? stop() : spinTo(spin.hidden ? 0 : frame,true);
    if (action === 'previous' || action === 'next') return spinTo((spin.hidden ? 0 : frame)+(action==='previous'?-10:10));
  }));
  stage.addEventListener('keydown',event => { if(event.key!=='Escape') return; if(active) closeDetail(lastTrigger); else zoomOut(); });
  dragSurface.addEventListener('keydown',event => {
    if (!ready || busy) return;
    const current = spin.hidden ? 0 : frame;
    const target = {ArrowLeft:current-10,ArrowRight:current+10,ArrowUp:current+10,ArrowDown:current-10,Home:0,End:FRAME_COUNT-1}[event.key];
    if (target === undefined) return;
    event.preventDefault();
    if(event.key==='Home') overview(); else spinTo(target);
  });
  dragSurface.addEventListener('pointerdown',event => {
    if (!ready || busy || !event.isPrimary || event.button !== 0) return;
    stop(); drag = {x:event.clientX,y:event.clientY,start:spin.hidden?0:frame,id:event.pointerId,active:false};
  });
  dragSurface.addEventListener('pointermove',event => {
    if (!drag || event.pointerId !== drag.id) return;
    const dx = event.clientX-drag.x, dy = event.clientY-drag.y;
    if (!drag.active) {
      if (Math.abs(dy)>8 && Math.abs(dy)>Math.abs(dx)) { drag=null; return; }
      if (Math.abs(dx)<6) return;
      drag.active=true; ++revision; closePanel(); pins.hidden=true; dragSurface.setPointerCapture(event.pointerId);
    }
    if(event.cancelable) event.preventDefault();
    // Mesma sensibilidade da prévia aprovada: um pixel de arraste equivale a cerca de um grau.
    requestedFrame=wrap(drag.start-Math.round(dx*FRAME_COUNT/360));
    if(busy) return;
    if(!sequenceReady) { spinTo(requestedFrame); return; }
    spin.hidden=false; queueFrame(requestedFrame); hint.textContent=HINT_SPIN;
  });
  dragSurface.addEventListener('pointerup',event=>{
    if (!drag || drag.active || event.pointerId!==drag.id || !ready || busy || active || spin.hidden || !sequenceReady) return;
    if (spinZoom) return zoomOut();
    const box = dragSurface.getBoundingClientRect();
    if (!box.width || !box.height) return;
    zoomAt((event.clientX-box.left)/box.width,(event.clientY-box.top)/box.height);
  });
  ['pointerup','pointercancel','lostpointercapture'].forEach(type=>dragSurface.addEventListener(type,()=>{drag=null; syncPins();}));
  spin.addEventListener('error',()=>{
    if(spin.hidden) return;
    images.delete(frameSource(frame)); sequenceReady=false; sequencePromise=null;
    ++revision; stop(); spinZoom=false; moveCamera(null); spin.hidden=true; pins.hidden=!ready; setBusy(false);
    status.textContent='O giro foi interrompido. Os seis pontos continuam disponíveis.';
    retryAction=()=>spinTo(0); retry.hidden=false;
  });
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
  window.addEventListener('blur',stop);
  window.addEventListener('resize',()=>{ if (active && !busy && !panel.hidden) moveCamera(active); });
  reduced.addEventListener('change',stop);
  new IntersectionObserver(entries=>{
    if (entries[0].isIntersecting) stage.classList.add('is-in-view');
    else { stage.classList.remove('is-in-view'); stop(); }
  }).observe(stage);
  overview();
})();

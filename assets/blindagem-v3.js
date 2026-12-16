(() => {
  const stage = document.querySelector('#compass-tour');
  if (!stage) return;
  const image = stage.querySelector('.tour-frame');
  const video = stage.querySelector('.tour-spin');
  const camera = stage.querySelector('.tour-camera');
  const cut = stage.querySelector('.tour-cut');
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
  const views = {
    vidros:[.051,.039,1.15], portas:[.042,.053,1.15], opaca:[.049,.066,1.15],
    unioes:[.059,.022,1.15], pneus:[.033,.061,1.15], mecanismos:[.059,.035,1.15]
  };
  let active = null, ready = false, busy = false, revision = 0, fade = null;
  let videoPromise = null, videoURL = null, drag = null, requestedPosition = 0, retryAction = null, lastTrigger = null;
  let seekTarget = null, seekFrame = 0, playRequested = false, fromSpin = false, spinZoom = false;
  const cutSource = key => `assets/media/suv-verde/cortes/${key}.webp?v=verde1`;
  const position = () => seekTarget ?? (Number.isFinite(video.duration) && video.duration > 0 ? video.currentTime / video.duration * 100 : 0);
  const wrap = value => (value % 100 + 100) % 100;
  function syncPosition() {
    if (video.hidden) return;
    const value = Math.round(position());
    dragSurface.setAttribute('aria-valuenow', String(value));
    dragSurface.setAttribute('aria-valuetext', `${value}% do giro`);
  }
  function stop() {
    video.pause(); playRequested = false;
    cancelAnimationFrame(seekFrame); seekFrame = 0; seekTarget = null;
    play.textContent = 'Girar';
    play.setAttribute('aria-pressed', 'false');
  }
  function setBusy(value) {
    busy = value;
    stage.setAttribute('aria-busy', String(value));
    dragSurface.setAttribute('aria-disabled', String(value || !ready));
    stage.querySelectorAll('[data-action="previous"], [data-action="next"], [data-action="play"]').forEach(button => { button.disabled = value || !ready; });
  }
  function moveCamera(key) {
    const [x,y,s] = views[key] || [0,0,1];
    camera.style.transform = key ? `translate(${-s*x*100}%, ${-s*y*100}%) scale(${s})` : 'none';
  }
  // Toque no carro com o giro visível: aproxima 1,15x centrado no ponto tocado, sem deixar borda vazia.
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
  function hideCut() {
    fade?.cancel(); fade = null; cut.hidden = true;
  }
  function closePanel() {
    active = null; spinZoom = false; panel.hidden = true; stage.classList.remove('has-detail');
    parts.forEach(button => button.setAttribute('aria-expanded', 'false'));
    moveCamera(null); hideCut();
  }
  // Os pontos só ficam sobre o carro quando ele está parado no ângulo inicial, o mesmo da foto da visão geral.
  function syncPins() {
    if (!ready || active || busy || spinZoom) return;
    const rest = video.hidden || (video.paused && !drag?.active && (position() < 2 || position() > 98));
    pins.hidden = !rest;
    if (!video.hidden) hint.textContent = rest ? 'Arraste para girar. Toque nos números para explorar.' : HINT_SPIN;
  }
  // Fechar um ponto aberto durante o giro volta ao giro em 1x; a visão geral continua voltando à foto.
  function closeDetail(trigger) {
    if (!fromSpin || video.hidden) return overview(trigger);
    ++revision; closePanel(); retry.hidden = true; status.textContent = ''; setBusy(false);
    syncPins(); trigger?.focus({preventScroll:true});
  }
  function loadImage(src) {
    if (images.has(src)) return images.get(src);
    const promise = new Promise((resolve, reject) => {
      const preload = new Image();
      const timeout = setTimeout(() => reject(new Error('timeout')), 15000);
      preload.onload = () => { clearTimeout(timeout); resolve(); };
      preload.onerror = () => { clearTimeout(timeout); reject(new Error('image')); };
      preload.src = src;
    });
    images.set(src, promise);
    promise.catch(() => images.delete(src));
    return promise;
  }
  function loadVideo() {
    if (!video.error && video.readyState >= 2 && Number.isFinite(video.duration) && video.duration > 0) return Promise.resolve();
    if (videoPromise) return videoPromise;
    videoPromise = (async () => {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 45000);
      try {
        const source = video.dataset.src;
        const response = await fetch(source, {signal:controller.signal});
        if (!response.ok) throw new Error('video');
        const blob = await response.blob();
        if (!blob.size) throw new Error('video');
        if (videoURL) URL.revokeObjectURL(videoURL);
        videoURL = URL.createObjectURL(blob);
        // Carregar o arquivo completo evita novas buscas na rede durante o arraste.
        await new Promise((resolve, reject) => {
          const cleanup = () => {
            clearTimeout(decodeTimeout);
            video.removeEventListener('loadeddata', loaded);
            video.removeEventListener('error', failed);
          };
          const loaded = () => { cleanup(); resolve(); };
          const failed = () => { cleanup(); reject(new Error('video')); };
          const decodeTimeout = setTimeout(failed, 15000);
          video.addEventListener('loadeddata', loaded);
          video.addEventListener('error', failed);
          video.preload = 'auto';
          video.src = videoURL;
          video.load();
        });
      } catch (error) {
        if (videoURL) { URL.revokeObjectURL(videoURL); videoURL = null; video.removeAttribute('src'); }
        throw error;
      } finally { clearTimeout(timeout); }
    })();
    videoPromise.catch(() => { videoPromise = null; });
    return videoPromise;
  }
  function applySeek() {
    seekFrame = 0;
    if (seekTarget === null || video.hidden || !video.paused || video.readyState < 2 || video.seeking) return;
    const time = seekTarget / 100 * video.duration;
    if (Math.abs(video.currentTime - time) <= 1 / 60) { seekTarget = null; return; }
    video.currentTime = time;
  }
  function seekTo(value) {
    seekTarget = wrap(value);
    // Aguardar o quadro atual impede que movimentos rápidos sobrecarreguem o decodificador.
    if (!seekFrame) seekFrame = requestAnimationFrame(applySeek);
  }
  video.addEventListener('seeked', () => {
    syncPosition();
    if (seekTarget !== null && !seekFrame) seekFrame = requestAnimationFrame(applySeek);
  });
  async function overview(trigger) {
    const ticket = ++revision;
    stop(); video.hidden = true; closePanel(); pins.hidden = true;
    retry.hidden = true; status.textContent = 'Carregando o veículo…'; setBusy(true);
    try {
      await loadImage(image.src);
      if (ticket !== revision) return;
      ready = true; pins.hidden = false; status.textContent = '';
      dragSurface.setAttribute('aria-valuenow', '0');
      dragSurface.setAttribute('aria-valuetext', 'Visão geral');
      hint.textContent = 'Arraste para girar. Toque nos números para explorar.';
      trigger?.focus({preventScroll:true});
    } catch {
      if (ticket !== revision) return;
      status.textContent = 'Não foi possível carregar o veículo. Tente novamente.';
      retryAction = () => overview(trigger); retry.hidden = false;
    } finally { if (ticket === revision) setBusy(false); }
  }
  async function select(key, trigger) {
    if (!keys.includes(key)) return;
    const ticket = ++revision, article = articles[keys.indexOf(key)];
    // Com o giro visível, o vídeo continua na tela: pausa no ângulo inicial e recebe o mesmo aproximar da foto.
    const overVideo = !video.hidden && video.readyState >= 2;
    stop(); hideCut(); spinZoom = false; pins.hidden = true; retry.hidden = true; setBusy(true);
    if (overVideo) seekTo(0); else video.hidden = true;
    fromSpin = overVideo;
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
      await Promise.all([loadImage(image.src),loadImage(cutSource(key))]);
      if (ticket !== revision) return;
      ready = true; moveCamera(key);
      if (overVideo) { status.textContent = ''; hint.textContent = 'Toque em “Visão geral” para explorar o veículo novamente.'; return; }
      cut.src = cutSource(key);
      cut.alt = `Corte conceitual ilustrativo: ${article.querySelector('.tour-kicker').textContent}.`;
      // Recortar a camada mantém a foto original intacta fora da peça selecionada.
      cut.style.clipPath = article.dataset.cutClip;
      cut.hidden = false;
      if (!reduced.matches) fade = cut.animate([{opacity:0},{opacity:1}],{duration:520,delay:600,fill:'backwards',easing:'ease-in-out'});
      status.textContent = ''; hint.textContent = 'Toque em “Visão geral” para explorar o veículo novamente.';
    } catch {
      if (ticket !== revision) return;
      moveCamera(null); hideCut();
      status.textContent = 'O corte não carregou. A explicação continua disponível no card.';
      retryAction = () => select(key,lastTrigger); retry.hidden = false;
    } finally {
      if (ticket === revision) { setBusy(false); panel.focus({preventScroll:true}); }
    }
  }
  async function spinTo(value, autoplay = false) {
    const ticket = ++revision;
    requestedPosition = wrap(value);
    stop(); playRequested = autoplay; closePanel(); pins.hidden = !video.hidden; retry.hidden = true; setBusy(true);
    status.textContent = 'Preparando o giro…';
    try {
      await loadVideo();
      if (ticket !== revision) return;
      video.hidden = false; pins.hidden = true;
      if (autoplay && playRequested) video.currentTime = requestedPosition / 100 * video.duration;
      else seekTo(requestedPosition);
      syncPosition();
      hint.textContent = HINT_SPIN;
      if (autoplay && playRequested) await video.play();
      if (ticket !== revision) { if (video.hidden) stop(); return; }
      play.textContent = video.paused ? 'Girar' : 'Pausar giro';
      play.setAttribute('aria-pressed', String(!video.paused)); status.textContent = '';
    } catch {
      if (ticket !== revision || (autoplay && !playRequested)) return;
      stop(); video.hidden = true; pins.hidden = !ready;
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
    if (action === 'play') return video.paused ? spinTo(video.hidden ? 0 : position(),true) : stop();
    if (action === 'previous' || action === 'next') return spinTo((video.hidden ? 0 : position())+(action==='previous'?-5:5));
  }));
  stage.addEventListener('keydown',event => { if(event.key!=='Escape') return; if(active) closeDetail(lastTrigger); else zoomOut(); });
  dragSurface.addEventListener('keydown',event => {
    if (!ready || busy) return;
    const current = video.hidden ? 0 : position();
    const target = {ArrowLeft:current-5,ArrowRight:current+5,ArrowUp:current+5,ArrowDown:current-5,Home:0,End:99.8}[event.key];
    if (target === undefined) return;
    event.preventDefault();
    if(event.key==='Home') overview(); else spinTo(target);
  });
  dragSurface.addEventListener('pointerdown',event => {
    if (!ready || busy || !event.isPrimary || event.button !== 0) return;
    stop(); drag = {x:event.clientX,y:event.clientY,start:video.hidden?0:position(),id:event.pointerId,active:false};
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
    requestedPosition=wrap(drag.start-dx/dragSurface.clientWidth*100);
    if(busy) return;
    if(video.readyState<2) { spinTo(requestedPosition); return; }
    video.hidden=false; seekTo(requestedPosition); syncPosition();
    hint.textContent=HINT_SPIN;
  });
  // Toque sem arrastar sobre o giro: aproxima ou volta a 1x. O pointerdown já pausou o giro.
  dragSurface.addEventListener('pointerup',event=>{
    if (!drag || drag.active || event.pointerId!==drag.id || !ready || busy || active || video.hidden || video.readyState<2) return;
    if (spinZoom) return zoomOut();
    const box = dragSurface.getBoundingClientRect();
    if (!box.width || !box.height) return;
    zoomAt((event.clientX-box.left)/box.width,(event.clientY-box.top)/box.height);
  });
  ['pointerup','pointercancel','lostpointercapture'].forEach(type=>dragSurface.addEventListener(type,()=>{drag=null; syncPins();}));
  ['play','pause','seeked'].forEach(type=>video.addEventListener(type,syncPins));
  video.addEventListener('timeupdate',syncPosition);
  video.addEventListener('error',()=>{
    if(video.hidden) return;
    ++revision; stop(); spinZoom=false; moveCamera(null); video.hidden=true; pins.hidden=!ready; setBusy(false); videoPromise=null;
    status.textContent='O giro foi interrompido. Os seis pontos continuam disponíveis.';
    retryAction=()=>spinTo(0,true); retry.hidden=false;
  });
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
  window.addEventListener('blur',stop);
  reduced.addEventListener('change',stop);
  new IntersectionObserver(entries=>{if(!entries[0].isIntersecting)stop();}).observe(stage);
  overview();
})();

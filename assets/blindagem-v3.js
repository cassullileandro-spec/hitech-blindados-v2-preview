(() => {
  const stage = document.querySelector('#compass-tour');
  if (!stage) return;
  const image = stage.querySelector('.tour-frame');
  const camera = stage.querySelector('.tour-camera');
  const cut = stage.querySelector('.tour-cut');
  const pins = stage.querySelector('.tour-pins');
  const panel = stage.querySelector('.tour-detail');
  const content = stage.querySelector('.tour-panel-content');
  const status = stage.querySelector('.tour-status');
  const hint = stage.querySelector('#tour-hint');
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
  let active = null, revision = 0, fade = null, retryAction = null, lastTrigger = null;
  const cutSource = key => `assets/media/suv-verde/cortes/${key}.webp?v=verde1`;
  function setBusy(value) {
    stage.setAttribute('aria-busy', String(value));
  }
  function moveCamera(key) {
    const [x,y,s] = views[key] || [0,0,1];
    camera.style.transform = key ? `translate(${-s*x*100}%, ${-s*y*100}%) scale(${s})` : 'none';
  }
  function hideCut() {
    fade?.cancel(); fade = null; cut.hidden = true;
  }
  function closePanel() {
    active = null; panel.hidden = true; stage.classList.remove('has-detail');
    parts.forEach(button => button.setAttribute('aria-expanded', 'false'));
    moveCamera(null); hideCut();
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
  async function overview(trigger) {
    const ticket = ++revision;
    closePanel(); pins.hidden = true;
    retry.hidden = true; status.textContent = 'Carregando o veículo…'; setBusy(true);
    try {
      await loadImage(image.src);
      if (ticket !== revision) return;
      pins.hidden = false; status.textContent = '';
      hint.textContent = 'Toque nos números para explorar a proteção.';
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
    hideCut(); pins.hidden = true; retry.hidden = true; setBusy(true);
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
      moveCamera(key);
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
  parts.forEach(button => button.addEventListener('click',() => select(button.dataset.part,button)));
  stage.querySelectorAll('[data-action]').forEach(button => button.addEventListener('click',() => {
    const action = button.dataset.action;
    if (action === 'home') return overview();
    if (action === 'retry') return retryAction?.();
    if (action === 'close') return overview(lastTrigger);
    if (action.endsWith('-detail')) return select(keys[(keys.indexOf(active)+(action==='next-detail'?1:-1)+keys.length)%keys.length]);
  }));
  stage.addEventListener('keydown',event => { if(event.key==='Escape' && active) overview(lastTrigger); });
  overview();
})();

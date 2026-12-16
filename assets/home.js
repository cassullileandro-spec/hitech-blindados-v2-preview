renderChrome('home');

document.querySelectorAll('[data-icon]').forEach(element => { element.innerHTML = I[element.dataset.icon] || ''; });
initMotion();

// Abas de homologações: Jeep já está aberta no HTML, inclusive antes do JavaScript.
const homologTabs = [...document.querySelectorAll('.hh-tab')];
function selectHomologTab(tab) {
  homologTabs.forEach(item => {
    const selected = item === tab;
    item.setAttribute('aria-selected', String(selected));
    item.tabIndex = selected ? 0 : -1;
    document.getElementById(item.getAttribute('aria-controls')).hidden = !selected;
  });
}
homologTabs.forEach((tab, index) => {
  tab.addEventListener('click', () => selectHomologTab(tab));
  tab.addEventListener('keydown', event => {
    const target = {
      ArrowRight: (index + 1) % homologTabs.length,
      ArrowLeft: (index - 1 + homologTabs.length) % homologTabs.length,
      Home: 0,
      End: homologTabs.length - 1
    }[event.key];
    if (target === undefined) return;
    event.preventDefault();
    selectHomologTab(homologTabs[target]);
    homologTabs[target].focus();
  });
});

// Os destaques usam os mesmos cadastros e preços do showroom.
function selectHomeCars(cars) {
  // shortcut: sem data de cadastro, o desempate mantém a ordem do catálogo; usar data quando o CMS a fornecer.
  return cars.filter(c => c.blindado === true && c.img && Number.isFinite(c.preco) && c.preco > 0)
    .sort((a,b) => Number(!!b.destaque) - Number(!!a.destaque)).slice(0,3);
}
const homeStock = document.getElementById('home-stock');
if (homeStock && typeof CARROS !== 'undefined') {
  const esc = value => String(value).replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  homeStock.innerHTML = selectHomeCars(CARROS).map(c => {
    const href = 'carro.html?id=' + encodeURIComponent(c.id);
    return `<article class="blog-card home-stock-card"><a class="blog-card-cover" href="${href}" tabindex="-1" aria-hidden="true"><img src="${esc(c.img)}" srcset="${esc(c.imgSrcset || '')}" sizes="(max-width: 760px) calc(100vw - 40px), 32vw" alt="${esc(c.marca + ' ' + c.modelo)}" width="800" height="500" loading="lazy" decoding="async"></a><div class="blog-card-copy"><span class="blog-category">${c.condicao === 'Novo' ? 'Zero km' : c.condicao === 'Seminovo' ? 'Seminovo' : 'Condição sob consulta'}</span><h3><a href="${href}">${esc(c.marca)} ${esc(c.modelo)}</a></h3><p>${esc(c.versao)}</p><div class="blog-meta"><span>${esc(c.ano)} · ${fmtKm(c.km)}</span></div><strong class="home-stock-price">${fmtPrice(c.preco)}</strong><a class="blog-read" href="${href}" aria-label="Ver detalhes: ${esc(c.marca+' '+c.modelo)}">Ver detalhes <span aria-hidden="true">→</span></a></div></article>`;
  }).join('');
}

// O embed oficial só carrega quando o visitante se aproxima da seção.
// Planilha 4 L31: o quadro oficial do Instagram é branco por natureza. No tema escuro não carregamos o embed:
// fica o cartão escuro com o link para o perfil. No tema claro o embed continua. A grade própria depende do WordPress.
const instagramFeed = document.querySelector('[data-instagram-feed]');
if (instagramFeed) {
  const fallbackHtml = instagramFeed.innerHTML;
  const isDark = () => document.documentElement.dataset.theme === 'dark';
  let near = false;
  let scriptRequested = false;
  const processEmbed = () => {
    if (!isDark()) window.instgrm?.Embeds?.process();
  };
  const frameObserver = new MutationObserver(() => {
    const frame = instagramFeed.querySelector('iframe');
    if (!frame) return;
    if (isDark()) {
      instagramFeed.innerHTML = fallbackHtml;
      return;
    }
    frame.title = 'Publicações de Gabriel Bucker no Instagram';
  });
  frameObserver.observe(instagramFeed, { childList: true, subtree: true });
  const syncInstagram = () => {
    if (!near) return;
    const hasFrame = !!instagramFeed.querySelector('iframe');
    if (isDark()) {
      if (hasFrame) instagramFeed.innerHTML = fallbackHtml;
      return;
    }
    if (hasFrame) return;
    if (!instagramFeed.querySelector('blockquote.instagram-media')) instagramFeed.innerHTML = fallbackHtml;
    if (window.instgrm) { processEmbed(); return; }
    if (scriptRequested) return;
    scriptRequested = true;
    const script = document.createElement('script');
    script.src = 'https://www.instagram.com/embed.js';
    script.async = true;
    script.onload = processEmbed;
    document.body.append(script);
  };
  const instagramObserver = new IntersectionObserver(entries => {
    if (!entries.some(entry => entry.isIntersecting)) return;
    instagramObserver.disconnect();
    near = true;
    syncInstagram();
  }, { rootMargin: '400px' });
  instagramObserver.observe(instagramFeed);
  new MutationObserver(syncInstagram).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
}

// Vídeos: o iframe do YouTube só é criado no clique (sem cookies nem peso antes disso).
const videoDialog = document.getElementById('video-dialog');
if (videoDialog) {
  const frame = videoDialog.querySelector('iframe');
  document.querySelectorAll('[data-video]').forEach(card => card.addEventListener('click', () => {
    frame.src = `https://www.youtube-nocookie.com/embed/${card.dataset.video}?autoplay=1&rel=0`;
    videoDialog.showModal();
  }));
  videoDialog.querySelector('.video-dialog-close').addEventListener('click', () => videoDialog.close());
  videoDialog.addEventListener('click', event => { if (event.target === videoDialog) videoDialog.close(); });
  videoDialog.addEventListener('close', () => { frame.removeAttribute('src'); });
}

// Abertura trocável: com <video id="hero-video"> toca o vídeo; com <img class="hero-banner"> fica só o banner.
const heroVideo = document.getElementById('hero-video');
if (heroVideo) {
  const videoToggle = document.getElementById('video-toggle');
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const reduceData = window.matchMedia('(prefers-reduced-data: reduce)').matches || navigator.connection?.saveData;
  const mobileVideo = window.matchMedia('(max-width: 760px)');
  let userPaused = false;
  
  function updateVideoToggle(playing) {
    videoToggle.innerHTML = playing ? '<svg class="video-toggle-icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="4" width="4" height="16" rx="1"></rect><rect x="14" y="4" width="4" height="16" rx="1"></rect></svg>' : '<svg class="video-toggle-icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 4v16l13-8Z"></path></svg>';
    videoToggle.setAttribute('aria-label', playing ? 'Pausar vídeo de abertura' : 'Reproduzir vídeo de abertura');
  }
  
  function syncHeroVideo() {
    // Sem src, a preferência de movimento reduzido também evita baixar o MP4.
    if (reduceMotion.matches || reduceData) {
      heroVideo.pause();
      if (heroVideo.hasAttribute('src')) {
        heroVideo.removeAttribute('src');
        heroVideo.load();
      }
      heroVideo.parentElement.classList.remove('playing');
      videoToggle.hidden = true;
      return;
    }
    if (document.hidden) { heroVideo.pause(); return; }
    const source = mobileVideo.matches
      ? (heroVideo.dataset.phoneSrc || heroVideo.dataset.mobileSrc)
      : window.innerWidth * window.devicePixelRatio > 1920 ? heroVideo.dataset.src : heroVideo.dataset.mobileSrc;
    heroVideo.muted = true;
    heroVideo.autoplay = !userPaused;
    if (heroVideo.getAttribute('src') !== source) {
      heroVideo.parentElement.classList.remove('playing');
      heroVideo.src = source;
      heroVideo.load();
    }
    videoToggle.hidden = false;
    if (userPaused) heroVideo.pause();
    else heroVideo.play().catch(() => updateVideoToggle(false));
  }
  
  heroVideo.addEventListener('playing', () => {
    heroVideo.parentElement.classList.add('playing');
    updateVideoToggle(true);
  });
  heroVideo.addEventListener('pause', () => updateVideoToggle(false));
  heroVideo.addEventListener('error', () => {
    heroVideo.parentElement.classList.remove('playing');
    videoToggle.hidden = true;
  });
  videoToggle.addEventListener('click', () => {
    userPaused = !heroVideo.paused;
    syncHeroVideo();
  });
  document.addEventListener('visibilitychange', syncHeroVideo);
  reduceMotion.addEventListener('change', syncHeroVideo);
  window.addEventListener('resize', syncHeroVideo);
  syncHeroVideo();
}


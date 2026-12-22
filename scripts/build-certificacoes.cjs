const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..');
const iso9001 = require('./iso9001.cjs');
const escape = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const arrow = '<span aria-hidden="true">↗</span>';
const brandURL = b => `certificacoes/${b.slug}/`;
const budgetURL = b => 'https://wa.me/5511975548105?text=' + encodeURIComponent(`Olá! Gostaria de um orçamento de blindagem para o meu ${b.name}.`);

function validate(data) {
  const ids = new Set();
  const slugs = new Set();
  for (const b of data.brands) {
    assert(/^[a-z][a-z0-9-]*$/.test(b.id) && !ids.has(b.id)); ids.add(b.id);
    assert(/^[a-z][a-z0-9-]*$/.test(b.slug) && !slugs.has(b.slug)); slugs.add(b.slug);
    assert(b.name && b.label && b.title && b.page_title && b.text && b.conditions && b.models_text);
    assert(b.benefits.length === 3 && b.benefits.every(x => typeof x === 'string' && x));
    assert(b.faqs.length >= 3 && b.faqs.every(x => x.question && x.answer));
    assert(!b.program_url || new URL(b.program_url).protocol === 'https:');
    for (const m of b.models) assert(/^assets\/media\/[a-z0-9/-]+\.webp$/.test(m.image) && fs.existsSync(path.join(root,m.image)) && m.alt);
    assert(b.home_lineup && /^assets\/media\/[a-z0-9/-]+\.webp$/.test(b.home_lineup.image) && fs.existsSync(path.join(root,b.home_lineup.image)) && b.home_lineup.alt);
    for (const photo of b.home_lineup.gallery || []) {
      assert(/^assets\/media\/[a-z0-9/-]+\.webp$/.test(photo.image) && fs.existsSync(path.join(root,photo.image)) && photo.alt && photo.model && new URL(photo.source).protocol === 'https:');
    }
  }
  assert(!ids.has('leapmotor') && !ids.has('geely'), 'Programas pendentes não podem entrar no site');
}
function actions(b, onDetailPage = false) {
  const program = b.program_url
    ? `<a class="tlink" href="${escape(b.program_url)}" target="_blank" rel="noopener" aria-label="Ver programa no site da ${escape(b.name)}">Ver programa ${arrow}</a>`
    : `<a class="tlink" href="${onDetailPage ? 'homologacoes.html#' + b.id : brandURL(b)}">Ver programa ${arrow}</a>`;
  return `<div class="hh-actions"><a class="btn btn-primary" href="${escape(budgetURL(b))}">Solicitar orçamento ${arrow}</a>${program}</div>`;
}
function lineup(b, showCaption = true) {
  const primary = b.home_lineup;
  const photo = `<img src="${escape(primary.image)}" alt="${escape(primary.alt)}" width="1600" height="900" loading="lazy" decoding="async">`;
  const caption = showCaption && primary.type === 'composição editorial ilustrativa'
    ? '<figcaption>Imagem ilustrativa da linha.</figcaption>' : '';
  if (!primary.gallery?.length) return `<figure class="hh-lineup">${photo}${caption}</figure>`;
  const photos = [primary, ...primary.gallery].map(({image, alt, model}) => ({image, alt, model}));
  const chevron = direction => `<svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${direction === 'prev' ? 'm15 18-6-6 6-6' : 'm9 18 6-6-6-6'}"/></svg>`;
  return `<figure class="hh-lineup hh-gallery" data-brand-photos="${escape(JSON.stringify(photos))}">${photo}<div class="hh-gallery-controls" hidden role="group" aria-label="Fotos da ${escape(b.name)}"><button type="button" data-gallery-step="-1" aria-label="Foto anterior da ${escape(b.name)}">${chevron('prev')}</button><span data-gallery-count aria-hidden="true">1 / ${photos.length}</span><button type="button" data-gallery-step="1" aria-label="Próxima foto da ${escape(b.name)}">${chevron('next')}</button><span class="hh-gallery-status" data-gallery-status role="status">${escape(primary.model)}, foto 1 de ${photos.length}</span></div>${caption}</figure>`;
}
const benefits = b => `<ul class="hh-benefits">${b.benefits.map(t=>`<li>${escape(t)}</li>`).join('')}</ul>`;
function homeSection(brands) {
  const tabs = brands.map((b,i)=>`<li role="presentation"><button class="hh-tab" type="button" role="tab" id="hh-tab-${b.id}" aria-controls="hh-${b.id}" aria-selected="${i===0}" tabindex="${i===0?0:-1}" aria-label="${escape(b.name)}">${b.logo}</button></li>`).join('\n');
  const panels = brands.map((b,i)=>`<div class="hh-panel" role="tabpanel" id="hh-${b.id}" aria-labelledby="hh-tab-${b.id}" tabindex="0"${i?' hidden':''}>
${lineup(b)}<div class="hh-copy"><span class="hh-label">${escape(b.label)}</span><h3>${escape(b.title)}</h3><p>${escape(b.text)}</p>${benefits(b)}${actions(b)}</div>
</div>`).join('\n');
  return `<section class="section home-homologations" id="homologacoes-home" data-grid-section="Certificações" aria-labelledby="home-homologations-title"><div class="wrap">
<div class="home-homologations-intro"><h2 id="home-homologations-title">Blindagem Hi&#8209;Tech certificada <span class="light">para o seu veículo.</span></h2><p>Conectados a mais de 15 montadoras por meio de parcerias, homologações e certificações, atendemos do cliente civil às forças policiais com o mesmo rigor.</p></div>
<ul class="hh-brands" role="tablist" aria-label="Certificações, homologações e parcerias">${tabs}</ul>
<div class="hh-stage">
${panels}
</div>
<div class="hh-credentials"><a href="homologacoes.html#qualidade"><img src="assets/logos/iso-vanzolini-hitech.webp" alt="Fundação Vanzolini — ISO 9001" width="541" height="523" loading="lazy"><span><b>ISO 9001:2015</b> Gestão da qualidade</span></a><a href="homologacoes.html#iso-14001"><img class="credential-seal" src="assets/logos/iso-vanzolini-14001.png" alt="Fundação Vanzolini — ISO 14001" width="360" height="340" loading="lazy"><span><b>ISO 14001:2015</b> Gestão ambiental</span></a><a href="homologacoes.html#auditoria"><img class="bureau-logo" src="assets/logos/bureau-veritas-hitech.png" alt="Bureau Veritas" width="554" height="554" loading="lazy"><span><b>Bureau Veritas</b> Processos auditados</span></a><a href="homologacoes.html#qualidade"><img src="assets/logos/abrablin.webp" alt="Abrablin" width="140" height="48" loading="lazy"><span><b>Abrablin</b> Associada desde 2006</span></a><a class="btn btn-primary hh-credentials-cta" href="homologacoes.html">Veja os detalhes de cada certificação Hi‑Tech ${arrow}</a></div>
</div></section>`;
}
function programs(brands) {
  return `<section class="section homolog-programs" id="programas"><div class="wrap"><div class="editorial-heading"><h2>Montadoras.<span class="light homolog-programs-subtitle">Certificações, homologações e parcerias.</span></h2><p>Cada programa segue os critérios e as condições de garantia da respectiva montadora.</p></div><div class="homolog-list">
${brands.map(b=>`<article class="homolog-program" id="${b.id}" aria-labelledby="program-${b.id}-title"><div class="homolog-body"><header class="homolog-program-heading"><span class="homolog-brand homolog-brand-mark">${b.logo}</span><span class="homolog-summary">${escape(b.label)}</span></header>${lineup(b, false)}<div class="homolog-overview"><h3 id="program-${b.id}-title">${escape(b.title)}</h3><p>${escape(b.text)}</p></div><div class="homolog-actions">${actions(b)}</div><div class="homolog-benefits"><span class="homolog-label">Benefícios</span>${benefits(b)}</div>${b.certificate_text ? `<div class="homolog-program-conditions"><p class="homolog-certificate">${escape(b.certificate_text)}</p><p>${escape(b.conditions)}</p></div>` : ''}</div></article>`).join('\n')}
</div></div></section>`;
}
function detailPage(b, base, robots) {
  const title = b.page_title;
  const url = base + brandURL(b);
  const schema = { '@context':'https://schema.org', '@type':'FAQPage', mainEntity:b.faqs.map(f=>({'@type':'Question',name:f.question,acceptedAnswer:{'@type':'Answer',text:f.answer}})) };
  return `<!DOCTYPE html><html lang="pt-BR"><head>
<meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><base href="../../">
<title>${escape(title)}</title><meta name="description" content="${escape(b.text)}"><meta name="robots" content="${robots}"><link rel="canonical" href="${url}">
<meta property="og:type" content="website"><meta property="og:title" content="${escape(title)}"><meta property="og:description" content="${escape(b.text)}"><meta property="og:url" content="${url}"><meta property="og:image" content="${base}${b.home_lineup.image}">
<script src="assets/theme.js?v=cards-frios-20261111-r10"></script><link rel="icon" type="image/webp" href="assets/media/logo-hitech.webp"><link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link href="https://fonts.googleapis.com/css2?family=Geist:wght@300;400;500;600;700&display=swap" rel="stylesheet">
<link rel="stylesheet" href="assets/tipografia.css?v=v2-20261216"><link rel="stylesheet" href="assets/styles.css?v=ritmo-texto-20261222"><link rel="stylesheet" href="assets/institucional.css?v=editorial-20261222"><link rel="stylesheet" href="assets/homologacoes.css?v=ritmo-texto-20261222"><link rel="stylesheet" href="assets/brand-gallery.css?v=20261222">
<script type="application/ld+json">${JSON.stringify(schema).replace(/</g,'\\u003c')}</script>
<link rel="stylesheet" href="assets/mobile-media.css?v=mobile-20261222" media="(max-width: 760px)">
</head><body class="inner institutional institutional-page editorial-page certification-detail" data-page="homologacoes"><a href="${brandURL(b)}#conteudo" class="skip-link">Ir para o conteúdo</a><div id="site-header"></div><main id="conteudo">
<header class="institutional-hero photo-hero"><img class="photo-hero-photo" src="${escape(b.home_lineup.image)}" alt="" width="1600" height="900" fetchpriority="high"><div class="wrap"><div class="breadcrumb"><a href="index.html">Início</a><span>/</span><a href="homologacoes.html">Certificações</a><span>/</span><span>${escape(b.name)}</span></div><h1>Blindagem ${escape(b.name)}.<br><span class="light">${escape(b.label)}.</span></h1><p class="page-intro">${escape(b.title)}</p></div></header>
<section class="section"><div class="wrap"><div class="editorial-heading"><h2>${escape(b.title)}</h2><p>${escape(b.text)}</p></div><div class="certification-detail-grid"><div>${lineup(b)}<p class="certification-models-note">${escape(b.models_text)}</p></div><div class="homolog-benefits"><span class="homolog-label">Benefícios</span>${benefits(b)}</div></div>${actions(b,true)}${b.certificate_text ? `<p class="fine-print">${escape(b.certificate_text)}</p>` : ''}<p class="fine-print">${escape(b.conditions)}</p></div></section>
<section class="section page-band"><div class="wrap"><div class="editorial-heading"><h2>Como funciona.</h2><p>Da consulta do veículo ao orçamento, a equipe Hi‑Tech orienta cada etapa.</p></div><ol class="editorial-steps"><li><h3>Consulte seu veículo.</h3><p>${escape(b.models_text)}</p></li><li><h3>Conheça as condições.</h3><p>${escape(b.conditions)}</p></li><li><h3>Solicite seu orçamento.</h3><p>Fale com a Hi‑Tech para consultar a configuração, os materiais e o prazo do projeto para o seu ${escape(b.name)}.</p></li></ol></div></section>
<section class="section"><div class="wrap"><div class="editorial-heading"><h2>Perguntas sobre <span class="light">${escape(b.name)}.</span></h2></div><div class="faq-list">${b.faqs.map(f=>`<article class="answer"><h3>${escape(f.question)}</h3><p>${escape(f.answer)}</p></article>`).join('')}</div><a class="tlink" href="homologacoes.html">Todas as certificações ${arrow}</a></div></section>
</main><div id="site-footer"></div><script src="assets/app.js?v=ritmo-texto-20261222"></script><script src="assets/institucional.js?v=v2-20261218-gabriel"></script><script src="assets/brand-gallery.js?v=20261222"></script></body></html>\n`;
}
function build() {
  const data = JSON.parse(fs.readFileSync(path.join(root,'content/certificacoes.json'),'utf8'));
  validate(data);
  const homeFile=path.join(root,'index.html');
  const home=fs.readFileSync(homeFile,'utf8');
  const base=home.match(/<link rel="canonical" href="([^"]+)"/)[1];
  const robots=home.match(/<meta name="robots" content="([^"]+)"/)[1];
  const homePattern=/<section class="section home-homologations"[\s\S]*?<\/section>/;
  assert(homePattern.test(home));
  fs.writeFileSync(homeFile,home.replace(homePattern,homeSection(data.brands)));
  const mainFile=path.join(root,'homologacoes.html');
  const main=fs.readFileSync(mainFile,'utf8');
  const programPattern=/<section class="section homolog-programs"[\s\S]*?<\/section>/;
  assert(programPattern.test(main));
  fs.writeFileSync(mainFile,main.replace(programPattern,programs(data.brands)));
  iso9001.sincronizar(root); // mantém a ISO 9001 ligada ou desligada conforme content/iso9001.json
  for(const b of data.brands) { const dir=path.join(root,brandURL(b)); fs.mkdirSync(dir,{recursive:true}); fs.writeFileSync(path.join(dir,'index.html'),detailPage(b,base,robots)); }
  const sitemap=path.join(root,'sitemap.xml');
  if(fs.existsSync(sitemap)) {
    let xml=fs.readFileSync(sitemap,'utf8').replace(/\s*<url><loc>[^<]+\/certificacoes\/[^<]+<\/loc>[\s\S]*?<\/url>/g,'');
    xml=xml.replace('</urlset>',data.brands.map(b=>`  <url><loc>${base}${brandURL(b)}</loc><lastmod>2026-11-30</lastmod><changefreq>monthly</changefreq><priority>0.7</priority></url>`).join('\n')+'\n</urlset>');
    fs.writeFileSync(sitemap,xml);
  }
  return data.brands.length;
}
if(require.main===module) console.log(`${build()} páginas de certificações geradas.`);
module.exports={validate,build};

const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..');
const escape = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

function validate(data) {
  assert(Array.isArray(data.groups) && data.groups.length);
  const ids = new Set(), questions = new Set();
  for (const group of data.groups) {
    assert(/^[a-z][a-z0-9-]*$/.test(group.id) && !ids.has(group.id));
    ids.add(group.id);
    assert(typeof group.title === 'string' && group.title.trim());
    assert(Array.isArray(group.questions) && group.questions.length);
    for (const item of group.questions) {
      assert(typeof item.question === 'string' && item.question.trim() && !questions.has(item.question));
      assert(typeof item.answer === 'string' && item.answer.trim());
      questions.add(item.question);
    }
  }
}

function build() {
  const data = JSON.parse(fs.readFileSync(path.join(root, 'content/faq.json'), 'utf8'));
  validate(data);
  const home = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const base = home.match(/<link rel="canonical" href="([^"]+)"/)[1];
  const robots = home.match(/<meta name="robots" content="([^"]+)"/)[1];
  const url = base + 'perguntas-frequentes.html';
  const title = 'Perguntas frequentes sobre blindagem — Hi-Tech Blindagens';
  const description = 'Tire suas dúvidas sobre blindagem, materiais, garantia, documentação, revisões e atendimento da Hi-Tech.';
  const questions = data.groups.flatMap(group => group.questions);
  const schema = {'@context':'https://schema.org', '@type':'FAQPage', mainEntity:questions.map(item => ({'@type':'Question',name:item.question,acceptedAnswer:{'@type':'Answer',text:item.answer}}))};
  const sections = data.groups.map((group, index) => `<section class="section editorial-questions${index % 2 ? ' page-band' : ''}" id="${group.id}" aria-labelledby="${group.id}-titulo"><div class="wrap editorial-questions-layout"><h2 id="${group.id}-titulo">${escape(group.title)}.</h2><div class="editorial-answers">${group.questions.map((item, i) => `<article class="answer"><h3>${escape(item.question)}</h3><p>${escape(item.answer)}</p></article>`).join('\n')}</div></div></section>`).join('\n');
  const html = `<!DOCTYPE html>
<html lang="pt-BR"><head>
<meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${title}</title><meta name="description" content="${description}"><meta name="robots" content="${robots}"><meta name="theme-color" content="#F4F6F8"><link rel="canonical" href="${url}">
<meta property="og:type" content="website"><meta property="og:locale" content="pt_BR"><meta property="og:site_name" content="Hi-Tech Blindagens"><meta property="og:title" content="${title}"><meta property="og:description" content="${description}"><meta property="og:url" content="${url}"><meta property="og:image" content="${base}assets/media/fotos-marcas-20261222/estrutura-card.webp"><meta name="twitter:card" content="summary_large_image">
<script src="assets/theme.js?v=cards-frios-20261111-r10"></script><link rel="icon" type="image/webp" href="assets/media/logo-hitech.webp"><link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link href="https://fonts.googleapis.com/css2?family=Geist:wght@300;400;500;600;700&display=swap" rel="stylesheet">
<link rel="stylesheet" href="assets/tipografia.css?v=v2-20261216"><link rel="stylesheet" href="assets/styles.css?v=ritmo-texto-20261222"><link rel="stylesheet" href="assets/institucional.css?v=editorial-20261222"><link rel="stylesheet" href="assets/faq.css?v=planilha4-20261213">
<script type="application/ld+json">${JSON.stringify(schema).replace(/</g,'\\u003c')}</script>
<link rel="stylesheet" href="assets/mobile-media.css?v=mobile-20261222" media="(max-width: 760px)">
</head><body class="inner institutional institutional-page editorial-page faq-page" data-page="faq"><a href="#conteudo" class="skip-link">Ir para o conteúdo</a><div id="site-header"></div><main id="conteudo">
<header class="institutional-hero photo-hero"><img width="1600" height="900" class="photo-hero-photo" src="assets/media/fotos-marcas-20261222/estrutura-card.webp" srcset="assets/media/fotos-marcas-20261222/estrutura-card-800.webp 800w, assets/media/fotos-marcas-20261222/estrutura-card.webp 1600w" sizes="100vw" alt="BMW X5 e X6 em fotografia de divulgação" fetchpriority="high"><div class="wrap"><div class="breadcrumb"><a href="index.html">Início</a><span aria-hidden="true">/</span><span>Perguntas frequentes</span></div><h1>Perguntas <span class="light">frequentes.</span></h1><p class="page-intro">Da escolha da blindagem aos cuidados depois da entrega. Encontre as respostas para seguir com confiança.</p></div></header>
<nav class="faq-topics wrap" aria-label="Assuntos das perguntas frequentes">${data.groups.map(group => `<a class="btn btn-line" href="#${group.id}">${escape(group.title)}</a>`).join('')}</nav>
${sections}
<section class="section page-band"><div class="wrap editorial-heading"><h2>Vamos conversar <span class="light">sobre seu veículo?</span></h2><div><p>A equipe Hi‑Tech orienta a escolha do projeto, os materiais e as condições para cada modelo.</p><a class="btn btn-primary faq-contact" href="https://wa.me/5511975548105?text=Ol%C3%A1!%20Gostaria%20de%20um%20or%C3%A7amento%20de%20blindagem.">Solicitar orçamento <span aria-hidden="true">↗</span></a><a class="tlink faq-contact" href="assistencia.html#checklist-revisao">Conheça o checklist de revisão <span aria-hidden="true">↗</span></a></div></div></section>
</main><div id="site-footer"></div><script src="assets/app.js?v=ritmo-texto-20261222"></script><script src="assets/institucional.js?v=planilha4-20261213"></script></body></html>
`;
  fs.writeFileSync(path.join(root, 'perguntas-frequentes.html'), html);
  const sitemap = path.join(root, 'sitemap.xml');
  if (fs.existsSync(sitemap)) {
    let xml = fs.readFileSync(sitemap, 'utf8').replace(/\s*<url><loc>[^<]+\/perguntas-frequentes\.html<\/loc>[\s\S]*?<\/url>/g, '');
    xml = xml.replace('</urlset>', `  <url><loc>${url}</loc><lastmod>2026-12-08</lastmod><changefreq>monthly</changefreq><priority>0.7</priority></url>\n</urlset>`);
    fs.writeFileSync(sitemap, xml);
  }
  return questions.length;
}
if (require.main === module) console.log(`${build()} perguntas publicadas no FAQ.`);
module.exports = {validate, build};

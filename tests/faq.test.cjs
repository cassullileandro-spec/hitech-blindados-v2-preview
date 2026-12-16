const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {validate} = require('../scripts/build-faq.cjs');
const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const data = JSON.parse(read('content/faq.json'));

test('FAQ has 27 unique questions in five groups and rejects invalid content', () => {
  validate(data);
  assert.equal(data.groups.length, 5);
  assert.equal(data.groups.flatMap(group => group.questions).length, 27);
  const duplicate = structuredClone(data);
  duplicate.groups[1].id = duplicate.groups[0].id;
  assert.throws(() => validate(duplicate));
  const empty = structuredClone(data);
  empty.groups[0].questions[0].answer = '';
  assert.throws(() => validate(empty));
});

test('FAQ schema matches every answer present in initial HTML', () => {
  const html = read('perguntas-frequentes.html');
  const schema = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
  assert.equal(schema.mainEntity.length, 27);
  // Acordeão: pergunta dentro de h3 > button; resposta no painel que o botão controla (conteúdo presente no HTML inicial).
  const headings = [...html.matchAll(/<h3><button [^>]*><span class="faq-question">(.*?)<\/span><\/button><\/h3>/g)].map(match => match[1].replace(/<\/?span[^>]*>/g, ''));
  const answers = [...html.matchAll(/<div class="faq-panel" [^>]*><p>(.*?)<\/p><\/div>/g)].map(match => match[1]);
  const buttons = [...html.matchAll(/<button type="button" class="faq-trigger" id="([^"]+)" aria-expanded="false" aria-controls="([^"]+)">/g)];
  assert.equal(buttons.length, 27);
  for (const [, id, panel] of buttons) assert.match(html, new RegExp(`<div class="faq-panel" id="${panel}" aria-labelledby="${id}" hidden="until-found">`));
  assert.equal(new Set(buttons.map(b => b[2])).size, 27);
  assert.deepEqual(headings, schema.mainEntity.map(item => item.name));
  assert.deepEqual(answers, schema.mainEntity.map(item => item.acceptedAnswer.text));
  assert.doesNotMatch(html, /<details|<summary/);
  assert.equal((html.match(/<h1>/g) || []).length, 1);
  assert.match(html, /class="institutional-hero photo-hero"/);
  assert.match(read('assets/app.js'), /href="perguntas-frequentes.html"/);
  if (fs.existsSync(path.join(root, 'sitemap.xml'))) assert.match(read('sitemap.xml'), /perguntas-frequentes\.html<\/loc>/);
});

test('revised maintenance and autonomy guidance replaces obsolete promises', () => {
  const assistance = read('assistencia.html');
  const faq = read('content/faq.json');
  assert.doesNotMatch(assistance, /2\.500 km|3 meses|revisão especial é gratuita/);
  assert.match(assistance, /12 meses ou 10\.000 km/);
  assert.match(faq, /peso adicional pode afetar a autonomia/);
  assert.doesNotMatch(faq, /não perde autonomia|ponto de assistência.*cada capital|maior nível.*uso civil|Em breve.*Leapmotor/);
  assert.doesNotMatch(read('homologacoes.html'), /Certificações e certificações/);
});

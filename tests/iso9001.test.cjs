const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { aplicarHome, aplicarPagina, checar } = require('../scripts/iso9001.cjs');
const root = path.resolve(__dirname, '..');
const ler = f => fs.readFileSync(path.join(root, f), 'utf8');
const dados = JSON.parse(ler('content/iso9001.json'));
const home = ler('index.html');
const pagina = ler('homologacoes.html');
const RASTROS = /ISO 9001|iso-vanzolini-hitech|certificado-iso-9001/;

// Os testes valem nos dois estados do repositório (branch ligada e branch com o commit "desligada").
const homeOn = aplicarHome(home, true), paginaOn = aplicarPagina(pagina, true, dados);
const homeOff = aplicarHome(home, false), paginaOff = aplicarPagina(pagina, false, dados);

test('arquivos batem com content/iso9001.json e a ISO ligada tem selo, card e PDF', () => {
  assert.deepEqual(checar(root), []);
  assert.equal(home, dados.ativo ? homeOn : homeOff);
  assert.equal(pagina, dados.ativo ? paginaOn : paginaOff);
  assert(homeOn.includes('ISO 9001:2015') && homeOn.includes('iso-vanzolini-hitech.webp'));
  assert(paginaOn.includes('Sistema de gestão') && paginaOn.includes(`${dados.pdf}?v=${dados.versao}`) && dados.certificados.every(c => paginaOn.includes(c.numero) && paginaOn.includes(c.unidade)));
  assert(fs.existsSync(path.join(root, dados.pdf)), 'o PDF antigo continua na pasta');
});

test('desligada: sem selo, sem card, sem link do PDF; Bureau Veritas e Abrablin ficam', () => {
  assert(!RASTROS.test(homeOff), 'Home sem rastro da ISO 9001');
  assert(!RASTROS.test(paginaOff), 'Certificações sem rastro da ISO 9001');
  assert(!paginaOff.includes('<span class="homolog-label">Sistema de gestão</span>'));
  assert(homeOff.includes('Bureau Veritas') && homeOff.includes('Abrablin'));
  assert(paginaOff.includes('Bureau Veritas') && paginaOff.includes('ABRABLIN'));
  assert(homeOff.includes('hh-credentials hh-credentials--3') && paginaOff.includes('ISO 14001') && paginaOff.includes('certificado-iso-14001.pdf'));
  const homeVersion = homeOn.match(/home-rhythm\.css\?v=([^"']+)/)?.[1];
  const pageVersion = paginaOn.match(/homologacoes\.css\?v=([^"']+)/)?.[1];
  assert(homeVersion && pageVersion);
  assert(homeOff.includes(`home-rhythm.css?v=${homeVersion}-iso-off`));
  assert(paginaOff.includes(`homologacoes.css?v=${pageVersion}-iso-off`));
  assert.equal(aplicarHome(homeOff, false), homeOff, 'desligar duas vezes não muda nada');
  assert.equal(aplicarPagina(paginaOff, false, dados), paginaOff);
});

test('ligar depois de desligar volta byte a byte ao estado ligado', () => {
  assert.equal(aplicarHome(homeOff, true), homeOn);
  assert.equal(aplicarPagina(paginaOff, true, dados), paginaOn);
  assert.equal(aplicarHome(homeOn, true), homeOn, 'ligar quando já está ligada não muda nada');
  assert.equal(aplicarPagina(paginaOn, true, dados), paginaOn);
});

test('o gerador de certificações respeita o estado (ligada e desligada)', () => {
  for (const ativo of [true, false]) {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'iso9001-'));
    try {
      for (const f of ['index.html', 'homologacoes.html', 'sitemap.xml']) fs.copyFileSync(path.join(root, f), path.join(tmp, f));
      fs.cpSync(path.join(root, 'content'), path.join(tmp, 'content'), { recursive: true });
      fs.cpSync(path.join(root, 'scripts'), path.join(tmp, 'scripts'), { recursive: true });
      fs.symlinkSync(path.join(root, 'assets'), path.join(tmp, 'assets')); // o gerador confere se as imagens existem
      fs.writeFileSync(path.join(tmp, 'content/iso9001.json'), JSON.stringify({ ...dados, ativo }, null, 2) + '\n');
      execFileSync(process.execPath, [path.join(tmp, 'scripts/build-certificacoes.cjs')], { cwd: tmp, stdio: 'pipe' });
      const h = fs.readFileSync(path.join(tmp, 'index.html'), 'utf8');
      const p = fs.readFileSync(path.join(tmp, 'homologacoes.html'), 'utf8');
      assert.equal(RASTROS.test(h + p), ativo, ativo ? 'ligada: ISO presente após o gerador' : 'desligada: o gerador não pode trazer a ISO de volta');
      assert.deepEqual(checar(tmp), []);
      assert.equal(h, ativo ? homeOn : homeOff); assert.equal(p, ativo ? paginaOn : paginaOff);
    } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
  }
});

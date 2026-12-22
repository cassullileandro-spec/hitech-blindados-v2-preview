// Liga e desliga a ISO 9001 no site (Home e Certificações).
//   node scripts/iso9001.cjs status   mostra o estado
//   node scripts/iso9001.cjs off      tira selo, texto e link do PDF
//   node scripts/iso9001.cjs on       recoloca, com os dados de content/iso9001.json
//   node scripts/iso9001.cjs check    confere se os arquivos batem com o estado
// Troca do certificado: ver LEIA-ME-ISO9001.md.
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const dadosFile = path.join(root, 'content/iso9001.json');
const ler = f => fs.readFileSync(path.join(root, f), 'utf8');
const gravar = (f, t) => fs.writeFileSync(path.join(root, f), t);
const dados = () => JSON.parse(fs.readFileSync(dadosFile, 'utf8'));
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

const META_ON = 'a gestão da qualidade ISO 9001, a gestão ambiental ISO 14001 e a auditoria de processos Bureau Veritas.';
const META_OFF = 'a gestão ambiental ISO 14001, a auditoria de processos Bureau Veritas e a participação na Abrablin.';
const INTRO_ON = 'Conheça as certificações de gestão, a auditoria de processos e a participação da Hi‑Tech no setor de blindagem.';
const INTRO_OFF = 'Conheça a certificação de gestão ambiental, a auditoria de processos e a participação da Hi‑Tech no setor de blindagem.';
const CRED_ON = '<div class="hh-credentials">';
const CRED_OFF = '<div class="hh-credentials hh-credentials--3">';
const ANCORA_HOME = '<a href="homologacoes.html#iso-14001">';
const ANCORA_PAGINA = '<article id="iso-14001">';
const HOME_ITEM = '<a href="homologacoes.html#qualidade"><img src="assets/logos/iso-vanzolini-hitech.webp" alt="Fundação Vanzolini — ISO 9001" width="541" height="523" loading="lazy"><span><b>ISO 9001:2015</b> Gestão da qualidade</span></a>';
const HOME_ITEM_RE = /<a href="homologacoes\.html#qualidade"><img src="assets\/logos\/iso-vanzolini-hitech\.webp"[^>]*><span><b>ISO 9001:2015<\/b>[^<]*<\/span><\/a>/;
const ARTIGO_RE = /[ \t]*<article><span class="homolog-label">Sistema de gestão<\/span>[\s\S]*?<\/article>\n/;

function artigo(d) {
  const unidades = d.certificados
    ? d.certificados.map(c => `${esc(c.unidade)} — <span class="homolog-credential-id">${esc(c.numero)}</span>`).join('; ')
    : `<span class="homolog-credential-id">${esc(d.numero)}</span>`;
  const registro = d.certificados ? `Certificados: ${unidades}.` : `Certificado ${unidades}.`;
  return `    <article><span class="homolog-label">Sistema de gestão</span><div class="homolog-credential-head"><img class="credential-seal" src="assets/logos/iso-vanzolini-hitech.webp" alt="${esc(d.certificadora)} — ISO 9001 — Sistema de Gestão Certificado" width="541" height="523" loading="lazy"><h3 class="homolog-credential">ISO 9001:2015</h3></div><p>Sistema de gestão da qualidade certificado pela ${esc(d.certificadora)}. Escopo: ${esc(d.escopo).replace("III e III-A", "III&nbsp;e&nbsp;III‑A")}.</p><p class="homolog-credential-meta">${registro}<br>Emissão: ${esc(d.emissao)}. Validade:&nbsp;${esc(d.validade)}.</p><div class="homolog-links"><a class="tlink" href="${esc(d.pdf)}?v=${esc(d.versao)}" download="Hi-Tech-ISO-9001.pdf" data-doc hidden aria-label="Baixar certificados ISO 9001 em PDF">Baixar PDF <span aria-hidden="true">↓</span></a><a class="tlink" href="https://www.hitechblindados.com.br/empresa/" target="_blank" rel="noopener">Sobre a Hi‑Tech ↗</a></div></article>\n`;
}
const trocar = (t, de, para) => t.split(de).join(para);
// Desligada, o CSS ganha um sufixo na versão (?v=...-iso-off) para o navegador não usar cópia velha sem as regras de organização dos certificados. Ligada, o sufixo some.
const SUFIXO_CSS = '-iso-off';
const versaoCss = (html, arquivo, ativo) => html.replace(new RegExp(`(assets/${arquivo}\\.css\\?v=[^"'\\s]*?)(${SUFIXO_CSS})?(["'])`, 'g'), (_, base, _s, aspas) => base + (ativo ? '' : SUFIXO_CSS) + aspas);

function aplicarHome(html, ativo) {
  let t = html;
  if (ativo) {
    t = trocar(t, CRED_OFF, CRED_ON);
    if (!HOME_ITEM_RE.test(t)) {
      if (!t.includes(CRED_ON + ANCORA_HOME)) throw new Error('index.html: âncora da ISO 9001 não encontrada');
      t = t.replace(CRED_ON + ANCORA_HOME, CRED_ON + HOME_ITEM + ANCORA_HOME);
    }
  } else {
    t = t.replace(HOME_ITEM_RE, '');
    t = trocar(t, CRED_ON, CRED_OFF);
  }
  return versaoCss(t, 'home-rhythm', ativo);
}
function aplicarPagina(html, ativo, d) {
  let t = html;
  if (ativo) {
    t = trocar(trocar(t, META_OFF, META_ON), INTRO_OFF, INTRO_ON);
    if (ARTIGO_RE.test(t)) t = t.replace(ARTIGO_RE, () => artigo(d));
    else {
      const i = t.indexOf(ANCORA_PAGINA);
      if (i < 0) throw new Error('homologacoes.html: âncora da ISO 9001 não encontrada');
      t = t.slice(0, i).replace(/[ \t]*$/, '') + artigo(d) + '    ' + t.slice(i);
    }
  } else {
    t = trocar(trocar(t, META_ON, META_OFF), INTRO_ON, INTRO_OFF);
    t = t.replace(ARTIGO_RE, '');
  }
  return versaoCss(t, 'homologacoes', ativo);
}
function sincronizar(dir = root) {
  const d = JSON.parse(fs.readFileSync(path.join(dir, 'content/iso9001.json'), 'utf8'));
  for (const [f, fn] of [['index.html', t => aplicarHome(t, d.ativo)], ['homologacoes.html', t => aplicarPagina(t, d.ativo, d)]]) {
    const caminho = path.join(dir, f);
    const antes = fs.readFileSync(caminho, 'utf8');
    const depois = fn(antes);
    if (depois !== antes) fs.writeFileSync(caminho, depois);
  }
  return d.ativo;
}
function checar(dir = root) {
  const d = JSON.parse(fs.readFileSync(path.join(dir, 'content/iso9001.json'), 'utf8'));
  const arquivos = ['index.html', 'homologacoes.html'].map(f => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n');
  const rastros = ['ISO 9001', 'iso-vanzolini-hitech', 'certificado-iso-9001'];
  const achados = rastros.filter(r => arquivos.includes(r));
  if (d.ativo) return achados.length === rastros.length ? [] : [`ligada, mas faltam: ${rastros.filter(r => !achados.includes(r)).join(', ')}`];
  return achados.length ? [`desligada, mas ainda aparece: ${achados.join(', ')}`] : [];
}
module.exports = { sincronizar, checar, aplicarHome, aplicarPagina, artigo };

if (require.main === module) {
  const cmd = process.argv[2];
  if (cmd === 'on' || cmd === 'off') {
    const d = dados(); d.ativo = cmd === 'on';
    fs.writeFileSync(dadosFile, JSON.stringify(d, null, 2) + '\n');
    sincronizar();
  } else if (cmd !== 'status' && cmd !== 'check') {
    console.error('Uso: node scripts/iso9001.cjs on|off|status|check'); process.exit(2);
  }
  const problemas = checar();
  console.log(`ISO 9001: ${dados().ativo ? 'LIGADA' : 'DESLIGADA'}` + (problemas.length ? ` (ATENÇÃO: ${problemas.join('; ')})` : ' (arquivos conferem)'));
  process.exit(problemas.length ? 1 : 0);
}

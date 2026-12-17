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

const META_ON = 'a gestão da qualidade ISO 9001 e a auditoria de processos Bureau Veritas.';
const META_OFF = 'a auditoria de processos Bureau Veritas e a participação na Abrablin.';
const INTRO_ON = 'A certificação de gestão e a participação em uma associação têm papéis próprios.';
const INTRO_OFF = 'A participação em uma associação tem papel próprio.';
const BV_ON = 'Ela é específica dessa relação com as montadoras e não substitui a certificação ISO 9001 de gestão da qualidade.';
const BV_OFF = 'Ela é específica dessa relação com as montadoras.';
const ABR_ON = 'A participação na entidade é distinta da certificação de gestão e da homologação de veículos.';
const ABR_OFF = 'A participação na entidade é distinta da homologação de veículos.';
const H2_ON = '<h2>Qualidade.<br><span class="light">Normas, auditorias e associações.</span></h2>';
const H2_OFF = '<h2>Qualidade.<br><span class="light">Auditorias e associações.</span></h2>';
const GRADE_ON = '<div class="homolog-credentials">';
const GRADE_OFF = '<div class="homolog-credentials homolog-credentials--single">';
const CRED_ON = '<div class="hh-credentials">';
const CRED_OFF = '<div class="hh-credentials hh-credentials--2">';
const ANCORA_HOME = '<a href="homologacoes.html#auditoria">';
const ANCORA_PAGINA = '<article><span class="homolog-label">Participação no setor</span>';
const HOME_ITEM = '<a href="homologacoes.html#qualidade"><img src="assets/logos/iso-vanzolini-hitech.webp" alt="Fundação Vanzolini — ISO 9001" width="541" height="523" loading="lazy"><span><b>ISO 9001:2015</b> Gestão da qualidade</span></a>';
const HOME_ITEM_RE = /<a href="homologacoes\.html#qualidade"><img src="assets\/logos\/iso-vanzolini-hitech\.webp"[^>]*><span><b>ISO 9001:2015<\/b>[^<]*<\/span><\/a>/;
const ARTIGO_RE = /[ \t]*<article><span class="homolog-label">Sistema de gestão<\/span>[\s\S]*?<\/article>\n/;

function artigo(d) {
  return `    <article><span class="homolog-label">Sistema de gestão</span><div class="homolog-credential-head"><img class="credential-seal" src="assets/logos/iso-vanzolini-hitech.webp" alt="${esc(d.certificadora)} — ISO 9001 — Sistema de Gestão Certificado" width="541" height="523" loading="lazy"><span class="homolog-credential">ISO 9001:2015</span></div><h3>Qualidade que se constrói <span class="light">em cada etapa.</span></h3><p>Sistema de gestão da qualidade certificado pela ${esc(d.certificadora)}. Certificado ${esc(d.numero)}, emitido em ${esc(d.emissao)}, com validade indicada até ${esc(d.validade)}. Escopo: ${esc(d.escopo)}.</p><div class="homolog-links"><a class="tlink" href="${esc(d.pdf)}?v=${esc(d.versao)}" download="Hi-Tech-ISO-9001.pdf" data-doc hidden>Baixar certificado (PDF) <span aria-hidden="true">↓</span></a><a class="tlink" href="https://www.hitechblindados.com.br/empresa/" target="_blank" rel="noopener">Informações institucionais ↗</a></div></article>\n`;
}
const trocar = (t, de, para) => t.split(de).join(para);
// Desligada, o CSS ganha um sufixo na versão (?v=...-iso-off) para o navegador não usar cópia velha sem as regras de 1 e 2 colunas. Ligada, o sufixo some.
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
    t = trocar(trocar(trocar(trocar(trocar(trocar(t, META_OFF, META_ON), INTRO_OFF, INTRO_ON), BV_OFF, BV_ON), H2_OFF, H2_ON), GRADE_OFF, GRADE_ON), ABR_OFF, ABR_ON);
    if (ARTIGO_RE.test(t)) t = t.replace(ARTIGO_RE, () => artigo(d));
    else {
      const i = t.indexOf(ANCORA_PAGINA);
      if (i < 0) throw new Error('homologacoes.html: âncora da ISO 9001 não encontrada');
      t = t.slice(0, i).replace(/[ \t]*$/, '') + artigo(d) + '    ' + t.slice(i);
    }
  } else {
    t = trocar(trocar(trocar(trocar(trocar(trocar(t, META_ON, META_OFF), INTRO_ON, INTRO_OFF), BV_ON, BV_OFF), H2_ON, H2_OFF), GRADE_ON, GRADE_OFF), ABR_ON, ABR_OFF);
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
  const rastros = ['9001', 'Vanzolini', 'iso-vanzolini', 'certificado-iso-9001'];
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

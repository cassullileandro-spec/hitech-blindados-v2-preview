function formatContactMessage(values) {
  const name = String(values.get('nome') || '').trim();
  const email = String(values.get('email') || '').trim();
  const vehicle = String(values.get('veiculo') || '').trim();
  const message = String(values.get('text') || '').trim();
  const subject = CONTACT_MESSAGES[values.get('assunto')] || CONTACT_MESSAGES.empresa;
  return [subject, `Meu nome é ${name}.`, email ? `E-mail para retorno: ${email}` : '', vehicle ? `Veículo: ${vehicle}` : '', message].filter(Boolean).join('\n\n');
}

renderChrome(document.body.dataset.page);

// O link de uma marca na home já abre o respectivo programa.
function openLinkedHomologation() {
  const program = document.getElementById(location.hash.slice(1));
  if (!program?.matches('.homolog-program')) return;
  requestAnimationFrame(() => program.scrollIntoView({ block: 'start' }));
}
openLinkedHomologation();
window.addEventListener('hashchange', openLinkedHomologation);

// A prévia estática encaminha ao WhatsApp. Destinatários recebidos em 25/11 estão
// na preparação privada wordpress/v2/formularios.json; ativar o envio no WordPress.
const inquiryForm = document.getElementById('inquiry-form');
if (inquiryForm) {
  inquiryForm.addEventListener('submit', event => {
    event.preventDefault();
    const values = new FormData(inquiryForm);
    window.location.assign('https://wa.me/' + whatsappNumber(values.get('assunto')) + '?text=' + encodeURIComponent(formatContactMessage(values)));
  });
}

// PDFs trocáveis (assets/docs): o botão só aparece quando o arquivo existe.
document.querySelectorAll('a[data-doc]').forEach(link => {
  fetch(link.href, { method: 'HEAD' }).then(response => { if (response.ok) link.hidden = false; }).catch(() => {});
});

// FAQ em acordeão: o botão do título abre e fecha o painel; a busca do navegador (Ctrl+F) e links com # também abrem.
(() => {
  const triggers = document.querySelectorAll('.faq-trigger');
  if (!triggers.length) return;
  const set = (button, open) => {
    const panel = document.getElementById(button.getAttribute('aria-controls'));
    if (!panel) return;
    button.setAttribute('aria-expanded', String(open));
    if (open) panel.removeAttribute('hidden'); else panel.setAttribute('hidden', 'until-found');
  };
  triggers.forEach(button => {
    button.addEventListener('click', () => set(button, button.getAttribute('aria-expanded') !== 'true'));
    const panel = document.getElementById(button.getAttribute('aria-controls'));
    if (panel) panel.addEventListener('beforematch', () => button.setAttribute('aria-expanded', 'true'));
  });
  const openFromHash = () => {
    const target = location.hash && document.getElementById(decodeURIComponent(location.hash.slice(1)));
    const button = target && (target.matches('.faq-trigger') ? target : document.querySelector(`.faq-trigger[aria-controls="${target.id}"]`));
    if (button) set(button, true);
  };
  openFromHash();
  window.addEventListener('hashchange', openFromHash);
})();

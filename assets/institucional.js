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

// A prévia prepara rascunhos locais. O envio direto depende do backend WordPress.
const QUOTE_RECIPIENTS = 'hitech@hitechblindados.com.br,fernando@hitechblindados.com.br';
const REPORT_RECIPIENT = 'hitech@hitechblindados.com.br';

function emailDraft(recipients, subject, body) {
  return 'mailto:' + recipients + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body);
}

const inquiryForm = document.getElementById('inquiry-form');
if (inquiryForm) {
  const subject = inquiryForm.elements.assunto;
  const routeText = document.getElementById('contact-routing');
  const submitLabel = document.getElementById('contact-submit-label');
  const updateRoute = () => {
    const isQuote = subject.value === 'blindagem';
    routeText.textContent = isQuote
      ? 'Nesta prévia, o orçamento abre seu aplicativo de e-mail com a mensagem preenchida para revisão e envio.'
      : 'Ao continuar, o WhatsApp será aberto para você revisar e enviar sua mensagem.';
    submitLabel.textContent = isQuote ? 'Preparar orçamento por e-mail' : 'Continuar no WhatsApp';
  };
  subject.addEventListener('change', updateRoute);
  updateRoute();
  inquiryForm.addEventListener('submit', event => {
    event.preventDefault();
    const values = new FormData(inquiryForm);
    const body = formatContactMessage(values);
    if (values.get('assunto') === 'blindagem') {
      window.location.assign(emailDraft(QUOTE_RECIPIENTS, 'Orçamento de blindagem — Hi-Tech', body));
      return;
    }
    window.location.assign('https://wa.me/' + whatsappNumber(values.get('assunto')) + '?text=' + encodeURIComponent(body));
  });
}

const reportForm = document.getElementById('report-form');
if (reportForm) {
  const anonymous = document.getElementById('report-anonymous');
  const identity = document.getElementById('report-identity');
  const note = document.getElementById('report-preview');
  const submit = document.getElementById('report-submit');
  const updateIdentity = () => {
    identity.hidden = anonymous.checked;
    identity.querySelectorAll('input').forEach(input => { input.disabled = anonymous.checked; });
    submit.disabled = anonymous.checked;
    note.textContent = anonymous.checked
      ? 'O envio anônimo depende da ativação do canal no site final. Na prévia, o envio fica indisponível para preservar sua identidade.'
      : 'Na prévia, o relato é preparado no seu aplicativo de e-mail. O endereço do remetente pode identificar você.';
  };
  anonymous.addEventListener('change', updateIdentity);
  updateIdentity();
  reportForm.addEventListener('submit', event => {
    event.preventDefault();
    if (anonymous.checked) return;
    const values = new FormData(reportForm);
    const name = String(values.get('nome') || '').trim();
    const email = String(values.get('email') || '').trim();
    const body = [name ? 'Nome: ' + name : '', email ? 'E-mail para retorno: ' + email : '',
      'Relato:', String(values.get('relato') || '').trim()].filter(Boolean).join('\n');
    window.location.assign(emailDraft(REPORT_RECIPIENT, 'Canal de denúncia — Hi-Tech', body));
  });
}

// PDFs trocáveis (assets/docs): o botão só aparece quando o arquivo existe.
document.querySelectorAll('a[data-doc]').forEach(link => {
  fetch(link.href, { method: 'HEAD' }).then(response => { if (response.ok) link.hidden = false; }).catch(() => {});
});

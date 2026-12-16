// Marcação padrão de pergunta/resposta (acordeão): h3 > button + painel.
// Usado pelo FAQ geral e pelas páginas de certificação, para a mesma aparência e o mesmo comportamento.
const escape = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

// "Hi-Tech" não quebra no hífen (só marcação; o texto lido e o JSON-LD continuam iguais).
const keepBrand = html => html.replace(/Hi-Tech/g, '<span class="nowrap-brand">Hi-Tech</span>');

function faqItem(prefix, index, question, answer) {
  const panel = `${prefix}-${index + 1}`;
  return `<article class="answer"><h3><button type="button" class="faq-trigger" id="${panel}-pergunta" aria-expanded="false" aria-controls="${panel}"><span class="faq-question">${keepBrand(escape(question))}</span></button></h3><div class="faq-panel" id="${panel}" aria-labelledby="${panel}-pergunta" hidden="until-found"><p>${escape(answer)}</p></div></article>`;
}

// Sem JavaScript as respostas continuam visíveis.
const NOSCRIPT = '<noscript><style>.faq-panel[hidden]{display:block;content-visibility:visible}.faq-trigger::after{display:none}</style></noscript>';

module.exports = {faqItem, NOSCRIPT};

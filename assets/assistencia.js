(() => {
  const select = document.getElementById('assistance-state');
  if (!select) return;
  const paths = [...document.querySelectorAll('.assistance-map [data-state]')];
  const title = document.getElementById('assistance-state-name');
  const capital = document.getElementById('assistance-capital');
  const link = document.getElementById('assistance-state-cta');
  function choose(uf) {
    const option = [...select.options].find(item => item.value === uf);
    if (!option) return;
    select.value = uf;
    title.textContent = option.text;
    capital.textContent = option.dataset.capital;
    link.firstChild.textContent = `Agende sua revisão em ${option.text} `;
    link.href = 'https://wa.me/5511975305417?text=' + encodeURIComponent(`Olá! Quero agendar a revisão do meu blindado em ${option.text}.`);
    paths.forEach(path => path.setAttribute('aria-pressed', String(path.dataset.state === uf)));
    document.querySelectorAll('.assistance-map text').forEach(label => label.classList.toggle('is-selected', label.textContent === uf));
  }
  select.addEventListener('change', () => choose(select.value));
  paths.forEach(path => {
    path.addEventListener('click', () => choose(path.dataset.state));
    path.addEventListener('keydown', event => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      event.preventDefault();
      choose(path.dataset.state);
    });
  });
  choose(select.value);
})();

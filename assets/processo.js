(() => {
  const section = document.getElementById('processo');
  if (!section) return;
  const buttons = [...section.querySelectorAll('[data-process-step]')];
  const scenes = [...section.querySelectorAll('[data-process-photo]')];

  function select(index) {
    buttons.forEach((button, position) => {
      button.setAttribute('aria-pressed', String(position === index));
      button.classList.toggle('is-complete', position < index);
      scenes[position].toggleAttribute('hidden', position !== index);
    });
  }

  buttons.forEach((button, index) => button.addEventListener('click', () => select(index)));
  select(0);
})();

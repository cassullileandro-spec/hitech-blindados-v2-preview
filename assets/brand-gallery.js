(() => {
  for (const gallery of document.querySelectorAll('[data-brand-photos]')) {
    const photos = JSON.parse(gallery.dataset.brandPhotos);
    const image = gallery.querySelector('img');
    const controls = gallery.querySelector('.hh-gallery-controls');
    const count = controls.querySelector('[data-gallery-count]');
    const status = controls.querySelector('[data-gallery-status]');
    let current = 0;
    let requested = 0;
    let revision = 0;

    async function changePhoto(step) {
      requested = (requested + step + photos.length) % photos.length;
      const index = requested;
      const requestId = ++revision;
      const photo = photos[index];
      const next = new Image();
      next.src = photo.image;
      try {
        await next.decode();
      } catch {
        if (requestId === revision) {
          requested = current;
          status.textContent = 'Não foi possível carregar a foto. Tente novamente.';
        }
        return;
      }
      if (requestId !== revision) return;
      image.src = photo.image;
      image.alt = photo.alt;
      current = index;
      count.textContent = `${index + 1} / ${photos.length}`;
      status.textContent = `${photo.model}, foto ${index + 1} de ${photos.length}`;
    }

    for (const button of controls.querySelectorAll('[data-gallery-step]')) {
      button.addEventListener('click', () => changePhoto(Number(button.dataset.galleryStep)));
    }
    controls.hidden = false;
  }
})();

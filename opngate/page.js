const player = document.querySelector('dialog');
if (player) {
  const video = player.querySelector('video');
  document.querySelector('.play').addEventListener('click', event => {
    if (!player.showModal) return;
    event.preventDefault();
    player.showModal();
    video.play().catch(() => {});
  });
  player.addEventListener('close', () => video.pause());
  player.addEventListener('click', event => { if (event.target === player) player.close(); });

  for (const group of document.querySelectorAll('[role="group"]')) {
    const buttons = [...group.querySelectorAll('[data-shot]')];
    const preview = document.getElementById(buttons[0].getAttribute('aria-controls'));
    const caption = document.createElement('p');
    if (group.classList.contains('choices')) {
      caption.className = 'mobile-desc';
      caption.setAttribute('aria-live', 'polite');
      caption.textContent = group.querySelector('[aria-pressed=true] .description').textContent;
      group.after(caption);
    }
    let request = 0;
    for (const button of buttons) {
      button.addEventListener('click', async () => {
        const current = ++request;
        const next = new Image();
        next.src = 'assets/' + button.dataset.shot + '.webp';
        try { await next.decode(); } catch { if (!next.naturalWidth) return; }
        if (current !== request) return;
        buttons.forEach(b => b.setAttribute('aria-pressed', String(b === button)));
        const title = button.querySelector('span').textContent;
        const details = button.querySelector('.description');
        if (details) caption.textContent = details.textContent;
        preview.alt = details ? title + ' in OPNGate' : 'Sample dashboard in ' + title;
        preview.src = next.src;
        if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
          preview.animate([{opacity:.45}, {opacity:1}], {duration:240, easing:'ease-out'});
        }
      });
    }
  }
}

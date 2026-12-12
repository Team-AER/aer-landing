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
  player.addEventListener('click', e => { if (e.target === player) player.close(); });
  const preview = document.querySelector('#example');
  const choices = document.querySelectorAll('[data-shot]');
  choices.forEach(item => item.addEventListener('click', () => {
    choices.forEach(option => option.setAttribute('aria-pressed', String(option === item)));
    preview.src = 'assets/' + item.dataset.shot + '.webp';
    preview.alt = item.firstElementChild.textContent + ' in opngate';
  }));
}

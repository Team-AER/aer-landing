const $ = selector => document.querySelector(selector);
const demo = $('#demo');
const start = $('#start');
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
const chime = new Audio();
let phase = 'ready';
let sessions = 0;
let left = 25000;
let deadline = 0;
let interval;
let petTimeout;

function pose(action) {
  const state = action ?? ({ focus: 1, break: 2 }[phase] ?? 0);
  const file = reduceMotion.matches ? 'cat-0-1' : state;
  const src = 'art/' + file + '.webp';
  if ($('#pet img').getAttribute('src') !== src) $('#pet img').src = src;
}
reduceMotion.addEventListener('change', () => pose());
$('#pet').onclick = () => {
  clearTimeout(petTimeout);
  pose(3);
  $('#love').animate(reduceMotion.matches ? [{ opacity: 1 }, { opacity: 0 }] : [
    { opacity: 1, transform: 'translateY(0) scale(.7)' },
    { opacity: 1, transform: 'translateY(-10px) scale(1)' },
    { opacity: 0, transform: 'translateY(-36px) scale(1)' }
  ], 950);
  petTimeout = setTimeout(() => pose(), 1100);
};
$('#sound').onclick = event => {
  const sound = event.currentTarget;
  const enabled = sound.getAttribute('aria-pressed') !== 'true';
  sound.setAttribute('aria-pressed', enabled);
  sound.title = enabled ? 'Turn chime off' : 'Turn chime on';
  if (enabled) {
    chime.src = 'art/chime.wav';
    chime.volume = 0.5;
    chime.play().catch(() => {});
  } else chime.pause();
};

// One real second represents one minute on the Mac. Compute from the deadline
// so that delayed browser callbacks never accumulate drift.
function clock() {
  const seconds = Math.ceil(left * 60 / 1000);
  $('#time').textContent = [Math.floor(seconds / 60), seconds % 60]
    .map(n => String(n).padStart(2, '0')).join(':');
}
function render() {
  clearInterval(interval);
  demo.dataset.phase = phase;
  const active = phase === 'focus' || phase === 'break';
  const labels = { ready: 'Focus', focus: 'Focus', done: 'Nice work', break: sessions === 4 ? 'Long break' : 'Break' };
  $('#phase').textContent = active && !deadline ? 'Paused' : labels[phase];
  start.textContent = active ? (deadline ? 'Pause' : 'Resume') : (phase === 'done' ? 'Start break' : 'Start focus');
  document.querySelectorAll('.dots i').forEach((dot, i) => dot.classList.toggle('filled', i < sessions));
  $('.dots').setAttribute('aria-label', sessions + ' of 4 sessions complete');
  pose();
  clock();
  if (deadline) interval = setInterval(tick, 40);
}
function tick() {
  left = Math.max(0, deadline - Date.now());
  clock();
  if (left) return;
  deadline = 0;
  if (phase === 'focus') {
    phase = 'done';
    sessions++;
  } else {
    phase = 'ready';
    left = 25000;
    sessions %= 4;
  }
  if ($('#sound').getAttribute('aria-pressed') === 'true') chime.play().catch(() => {});
  render();
}
start.onclick = () => {
  if (deadline) {
    tick();
    deadline = 0;
  } else {
    if (phase === 'ready') phase = 'focus';
    else if (phase === 'done') {
      phase = 'break';
      left = sessions === 4 ? 15000 : 5000;
    }
    deadline = Date.now() + left;
  }
  render();
};
$('#reset').onclick = () => {
  deadline = sessions = 0;
  phase = 'ready';
  left = 25000;
  render();
};
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && deadline) tick();
});
render();

const stages = ['Tiny kitten', 'Kitten', 'Junior', 'Young cat'];
const rewards = [
  'You start with a ball of yarn and a cushion.',
  'Level 6 unlocks a toy mouse.',
  'Level 12 unlocks a window perch.',
  'Level 21 unlocks a cat tree.'
];
function picker(group, update) {
  const choices = Array.from(document.querySelectorAll(group + ' button'));
  choices.forEach((button, index) => {
    button.onclick = () => {
      choices.forEach(other => other.setAttribute('aria-pressed', button === other));
      update(index);
      $('#look').src = 'art/cat-' + coat + '-' + stage + '.webp';
      $('#look').alt = $('.coats [aria-pressed=true]').textContent + ', ' + stages[stage];
      $('#look').style.transform = 'scale(' + [.63, .75, .88, 1][stage] + ')';
      $('#age').textContent = 'Level ' + $('.stages [aria-pressed=true]').textContent + ' · ' + stages[stage];
      $('.unlock').textContent = rewards[stage];
    };
  });
}
let stage = 0;
let coat = 0;
picker('.stages', index => { stage = index; });
picker('.coats', index => { coat = index; });

const dialog = $('dialog');
const film = $('dialog video');
$('#watch').onclick = event => {
  if (!dialog.showModal) return;
  event.preventDefault();
  phoneFilm.pause();
  dialog.showModal();
  film.play().catch(() => {});
};
$('#close').onclick = () => dialog.close();
dialog.onclose = () => film.pause();

const phoneFilm = $('#phone-film');
const still = $('#phone-still');
const sceneButtons = document.querySelectorAll('.phone-scenes button');
const captions = {
  Nap: ['Mochi curls up for a nap while you work.', 'Mochi asleep with 24 minutes and 50 seconds left to focus'],
  Play1: ['Flick a ball of yarn and see where Mochi follows it.', 'Mochi chasing a ball during a five-minute break'],
  Fish: ['Catch blue fish for one point and gold fish for three.', 'A gold fish in the pond with eight points on the board'],
  Today: ['Check your focus minutes, streak and best catch.', 'Today shows 75 minutes of focus and three of four sessions complete']
};
function showPhone(block = "center") {
  const rect = still.parentElement.getBoundingClientRect();
  if (rect.top < 0 || rect.bottom > innerHeight) {
    still.parentElement.scrollIntoView({ block, behavior: reduceMotion.matches ? 'instant' : 'smooth' });
  }
}
for (const button of sceneButtons) {
  button.addEventListener('click', () => {
    const scene = button.dataset.scene;
    phoneFilm.pause();
    phoneFilm.hidden = true;
    still.hidden = false;
    still.src = 'art/phone-' + scene + '.webp';
    still.alt = captions[scene][1];
    $('.scene-note').textContent = captions[scene][0];
    for (const other of sceneButtons) other.setAttribute('aria-pressed', other === button);
    showPhone("nearest");
  });
}
function playPhone(event) {
  event.preventDefault();
  still.hidden = true;
  phoneFilm.hidden = false;
  for (const button of sceneButtons) button.setAttribute('aria-pressed', 'false');
  $('.scene-note').textContent = 'From the first countdown to a new high score.';
  phoneFilm.play().catch(() => phoneFilm.focus());
  showPhone();
}
$('#phone-watch').onclick = playPhone;
$('#play-phone').onclick = playPhone;

const byId = id => document.getElementById(id);
const take = byId('take');
const seek = byId('seek');
const play = byId('play');
const speed = byId('speed');
const caption = byId('caption');
const modes = [...document.querySelectorAll('.modes button')];
const explanations = [
  'We removed everything above 12 kHz. The dotted line shows the original.',
  'The model estimated the shaded band from the filtered clip. Compare it with the dotted original.',
  'This is the untouched take, before we removed the treble.'
];
document.querySelector('.deck').hidden = false;
byId('print').hidden = false;
byId('print').onclick = () => window.print();
let version = 0;
let tracks;
let spectra;
let active = false;
let serial = 0;
let half = false;
let timer;
const sources = () => [take.value + '-cut.flac', take.value + '-restored.flac', '../audio/' + take.value + '.flac'];

function plot() {
  if (!spectra) return;
  const path = bands => bands.map((db, i) =>
    (i ? 'L' : 'M') + (500 * i / 199).toFixed(2) + ' ' + (202 - 2.5 * Math.max(0, 80 + db)).toFixed(2)
  ).join(' ');
  const data = spectra[take.value];
  const trace = path(data[version]);
  byId('line').setAttribute('d', trace);
  byId('fill').setAttribute('d', trace + ' L500 202 L0 202Z');
  byId('ref').setAttribute('d', path(data[2]));
}
function show() {
  document.querySelector('.deck').style.setProperty('--trace', ['#93aeff','#86e7c7','#f9d698'][version]);
  modes.forEach((button, i) => button.setAttribute('aria-pressed', String(i === version)));
  caption.textContent = explanations[version];
  byId('file').href = sources()[version];
  byId('file').textContent = 'Download ' + modes[version].textContent.toLowerCase() + ' FLAC';
  plot();
}
function position(seconds) {
  seek.value = seconds;
  byId('time').textContent = '0:' + String(Math.floor(seconds)).padStart(2,'0');
}
function stop() {
  ++serial;
  active = false;
  clearInterval(timer);
  tracks?.forEach(audio => audio.pause());
  play.textContent = '▶';
  play.setAttribute('aria-label', 'Play');
}
async function start() {
  const request = ++serial;
  const index = version;
  if (!tracks) tracks = sources().map(src => {
    const audio = new Audio();
    audio.preload = 'none';
    audio.src = src;
    return audio;
  });
  const audio = tracks[index];
  active = true;
  play.textContent = 'Ⅱ';
  play.setAttribute('aria-label', 'Pause');
  audio.preservesPitch = false;
  audio.playbackRate = half ? .5 : 1;
  const offset = Number(seek.value) >= 15 ? 0 : Number(seek.value);
  audio.currentTime = offset;
  audio.onended = () => {
    if (serial === request) { stop(); position(0); }
  };
  try {
    await audio.play();
    if (serial !== request) return;
    timer = setInterval(() => position(audio.currentTime), 80);
    caption.textContent = explanations[index];
  } catch {
    if (serial !== request) return;
    stop();
    caption.textContent = 'Playback unavailable. Download the FLAC to listen locally.';
  }
}
play.onclick = () => active ? stop() : start();
modes.forEach((button, i) => button.onclick = () => {
  if (i === version) return;
  const resume = active;
  if (active) position(tracks[version].currentTime);
  stop();
  version = i;
  show();
  if (resume) start();
});
take.onchange = () => {
  stop();
  tracks = null;
  position(0);
  show();
};
speed.onclick = () => {
  half = !half;
  speed.setAttribute('aria-pressed', String(half));
  if (active) tracks[version].playbackRate = half ? .5 : 1;
};
seek.oninput = () => {
  position(Number(seek.value));
  if (active) tracks[version].currentTime = Number(seek.value);
};
show();
fetch('spectra.json').then(response => response.json()).then(data => {
  spectra = data;
  plot();
}).catch(() => { document.querySelector('.deck figure').hidden = true; });

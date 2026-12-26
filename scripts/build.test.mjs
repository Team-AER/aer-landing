import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';

const dist = new URL('../dist/', import.meta.url);
const read = file => readFile(new URL(file, dist), 'utf8');
const manifest = JSON.parse(await read('build-manifest.json'));

test('landing pages contain real headings and first-party compiled entry points', async () => {
  for (const file of ['aer.app.html', 'cantis/index.html', 'polyjuicevoice/index.html']) {
    const html = await read(file);
    assert.match(html, /<h1[\s>]/);
    assert.match(html, /<script type="module" src="\/build\/[^\"]+\.js"/);
    assert.doesNotMatch(html, /unpkg\.com|text\/babel|src="[^\"]+\.jsx/);
    for (const [, url] of html.matchAll(/(?:src|href)="(\/build\/[^\"]+)"/g)) await read(url.slice(1));
  }
});

test('homepage navigation survives without JavaScript and workshop is independently recoverable', async () => {
  const html = await read('aer.app.html');
  for (const link of ['/muffliato/', '/pensieve/', '#projects', '#team']) assert.ok(html.includes(`href="${link}"`));
  assert.match(html, /role="status" aria-live="polite"/);
  assert.match(html, /aria-busy="false"/);
  assert.match(html, /class="ws-retry" hidden/);
  assert.match(html, /<noscript>/);
  assert.doesNotMatch(html, /fonts\.googleapis|fonts\.gstatic|tweaks-panel/);
});

test('cold homepage stays within its transfer budget', async () => {
  assert.ok(manifest.home.gzipBytes + manifest.workshop.gzipBytes < 80 * 1024);
  const html = await read('aer.app.html');
  const fonts = await Promise.all(['space-grotesk-latin.woff2', 'jetbrains-mono-latin.woff2'].map(f => readFile(new URL(`assets/fonts/${f}`, dist))));
  const logo = await readFile(new URL('assets/brand/icon-192-20261010.png', dist));
  const total = gzipSync(html).length + fonts.reduce((n, f) => n + f.length, 0) + logo.length + manifest['home-style'].gzipBytes + manifest.home.gzipBytes + manifest.workshop.gzipBytes;
  assert.ok(total < 200 * 1024, `Initial resources total ${total} bytes`);
});

test('production output excludes JSX, build dependencies and local artifacts', async () => {
  const files = await readdir(dist, { recursive: true });
  for (const file of files) assert.doesNotMatch(file, /(^|\/)(node_modules|docs|output|scripts|\.git|\.playwright-cli)(\/|$)|\.(jsx|map)$/);
});

test('Muffliato samples retain Parakeet transcripts and original audio without public evaluation metadata', async () => {
  const html = await read('muffliato/index.html');
  const hashes = {
  "2300-131720-0035": {
    "before": "c1fbdba2d138e5343614e53c7dd61bccab0077377c932d7a1c96ebab3ead85b3",
    "after": "9d811cdf029539d06ac14c27bbaa405e619b684e732885fedf526081b63a1407"
  },
  "1995-1837-0024": {
    "before": "10c809017f8913c35b974d4b391559b5b6cd31aa1147189de72801b1cb1d91ae",
    "after": "17388012930fa82f6d8e78ef3cdd8e714def59d05b1eed181475969a02db8a5a"
  },
  "ami-TS3004d-000202-010-nested": {
    "before": "ec158560fa19113ce29364e886825ee5e556e18c9604f81f5fd9d27a2477a05b",
    "after": "7ba7918ac8ed613db82938bd7cbb04612709442d7ec82a6800bd504673d30745"
  },
  "2229-152864-0026": {
    "before": "d4c5f32432319416a16af3d86b398dd56cbb316bafcf500ef43a20f38a8c641c",
    "after": "4bafbdfdafd4b3c08993e2c0ab07e104040eb853bea4c1dced86bcd28895047d"
  },
  "2830-3980-0039": {
    "before": "fef83c59a80ee663c41d83adfee4beed8c2d8f141a2b6d400bb0881e4f9934e4",
    "after": "2b43a2f833d7861fb4205bf43dea56aa22a7f2064f9efbccacc3da0ec4abec69"
  }
};
  const folders = await readdir(new URL('muffliato/assets/samples/', dist));
  assert.deepEqual(folders.sort(), Object.keys(hashes).sort());
  assert.equal([...html.matchAll(/<audio controls controlslist="nodownload" preload="none"/g)].length, 10);
  assert.doesNotMatch(html, /\bdownload(?:=|\s|<)|metrics\.json|sample__(?:metrics|details|download)|\btau\b|τ/i);
  assert.equal([...html.matchAll(/class="sample__transcript-label">Recorded Parakeet-TDT transcript/g)].length, 10);
  assert.equal([...html.matchAll(/class="sample__transcript sample__transcript--empty">No text returned\./g)].length, 5);
  assert.match(html, /earlier muting evaluation achieved 97 to 99 percent attack success against OpenAI Whisper/);
  assert.match(html, /We also target NVIDIA Parakeet-TDT/);
  for (const folder of folders) {
    const base = `muffliato/assets/samples/${folder}`;
    assert.deepEqual((await readdir(new URL(`${base}/`, dist))).sort(), ['after.wav', 'before.wav']);
    for (const mode of ['before', 'after']) {
      const audio = await readFile(new URL(`${base}/${mode}.wav`, dist));
      assert.equal(createHash('sha256').update(audio).digest('hex'), hashes[folder][mode]);
      assert.equal(audio.toString('ascii', 0, 4), 'RIFF');
      assert.equal(audio.toString('ascii', 8, 12), 'WAVE');
      assert.ok(html.includes(`src="/${base}/${mode}.wav"`));
      assert.ok(html.includes(`aria-labelledby="sample-${folder} ${folder}-${mode}"`));
    }
  }
});

test('opngate links to its privacy, support, and first-party tour assets', async () => {
  assert.match(await read('aer.app.html'), /href="\/opngate\/"/);
  const landing = await read('opngate/index.html');
  for (const section of ['privacy', 'support']) {
    const url = '/opngate/' + section + '/';
    assert.ok(landing.includes('href="' + url + '"'));
    const page = await read('opngate/' + section + '/index.html');
    assert.ok(page.includes('href="https://aer.app' + url + '"'));
    assert.doesNotMatch(page, /href="[^"]+\.md"/);
  }
  const files = await readdir(new URL('opngate/assets/', dist));
  for (const asset of ['tour.mp4', 'mark.png', 'tablet.webp', 'home.webp', 'devices.webp', 'events.webp', 'kea.webp', 'firmware.webp']) {
    assert.ok(files.includes(asset), asset);
  }
});

test('OPNGate previews use the release name and ship all five themes', async () => {
  for (const page of ['index.html', 'privacy/index.html', 'support/index.html']) {
    const html = await read('opngate/' + page);
    assert.match(html, /<title>[^<]*OPNGate/);
    assert.doesNotMatch(html, /href="[^"]*\/OPNGate\//);
  }
  const html = await read('opngate/index.html');
  const shots = [...html.matchAll(/data-shot="([^"]+)"/g)].map(match => match[1]);
  assert.deepEqual(shots.filter(id => id.startsWith('theme-')), [
    'theme-copper', 'theme-cobalt', 'theme-violet', 'theme-graphite', 'theme-black',
  ]);
  const assets = await readdir(new URL('opngate/assets/', dist));
  for (const shot of shots) assert.ok(assets.includes(shot + '.webp'), shot);
  assert.match(html, /data-shot="theme-black" aria-controls="palette-shot" aria-pressed="true"/);
  assert.match(html, /src="assets\/theme-black\.webp" id="palette-shot"/);
});

test('Mewmodoro ships the complete timer, coat picker, film and press kit', async () => {
  assert.match(await read('aer.app.html'), /href="\/mewmodoro\/"/);
  const html = await read('mewmodoro/index.html');
  assert.match(html, /<video [^>]*preload="none"/);
  assert.match(html, /href="press.zip" download/);
  for (const path of ['support/', 'privacy/']) {
    assert.ok(html.includes('href="' + path + '"'));
    await read('mewmodoro/' + path + 'index.html');
  }
  const files = await readdir(new URL('mewmodoro/', dist), { recursive: true });
  for (const [, path] of html.matchAll(/(?:src|href|poster)="((?:art\/[^"]+|home\.[a-z]+|press\.zip|icon\.png))(?:\?[^"]*)?"/g)) {
    assert.ok(files.includes(path), path);
  }
  for (let i = 0; i < 4; i++) {
    assert.ok(files.includes('art/' + i + '.webp'));
    for (let j = 0; j < 4; j++) assert.ok(files.includes('art/cat-' + i + '-' + j + '.webp'));
  }
  for (const file of ['art/chime.wav', 'art/room.svg', 'art/paw.svg']) assert.ok(files.includes(file));
});

test('Mewmodoro iPhone tour and optional sync information ship together', async () => {
  const page = await read('mewmodoro/index.html');
  const files = await readdir(new URL('mewmodoro/art/', dist));
  assert.match(page, /id="phone-film".*src="art\/iphone.mp4"/);
  for (const [, scene] of page.matchAll(/data-scene="(\w+)"/g)) {
    assert.ok(files.includes('phone-' + scene + '.webp'), scene);
  }
  for (const path of ['', 'privacy/', 'support/']) {
    const content = await read('mewmodoro/' + path + 'index.html');
    assert.match(content, /iCloud/);
    assert.doesNotMatch(content, /No network connections of any kind|Everything the app knows stays on your Mac/);
  }
});

test('Cantis whitepaper ships four matched prompts per model and reports the CSV results', async () => {
  const root = 'cantis/whitepaper/';
  assert.ok((await read('cantis/index.html')).includes('href="/' + root + '"'));
  const paper = await read(root + 'index.html');
  for (const asset of ['paper.css', 'paper.js', 'jazz.svg', 'results.csv']) {
    assert.ok(paper.includes('"' + asset));
    await read(root + asset);
  }
  const rows = (await read(root + 'results.csv')).trim().split('\n').slice(1).map(line => line.split(','));
  assert.equal(rows.length, 20);
  const clips = [...paper.matchAll(/<audio controls preload="none" aria-label="([^"]+)" src="([^"]+)"/g)];
  assert.equal(clips.length, 20);
  assert.equal(new Set(clips.map(match => match[2])).size, 20);
  for (const [model, prompt, , , , , , path] of rows) {
    assert.ok(clips.some(([, label, src]) => label === model + ', ' + prompt && src === path));
    const file = await readFile(new URL(root + path, dist));
    assert.equal(file.toString('ascii', 0, 4), 'fLaC');
    // FLAC STREAMINFO packs rate, channels, depth and sample count into 64 bits.
    const info = file.readBigUInt64BE(18);
    assert.equal(info >> 44n, 48000n);
    assert.equal((info >> 41n) & 7n, 1n);
    assert.equal(info & 0xfffffffffn, 720000n);
  }
  const table = paper.match(/<tbody>([\s\S]*?)<\/tbody>/)[1].replace(/<\/?strong>/g, '');
  for (const model of ['Flash', 'Fast XL', 'Fast', 'Detailed', 'Exploratory']) {
    const samples = rows.filter(row => row[0] === model);
    assert.deepEqual(samples.map(row => row[1]), ['Piano jazz', 'Electronic', 'Acoustic folk', 'Synth pop']);
    const mean = (a, b) => ((Number(samples[a][3]) + Number(samples[b][3])) / 2).toFixed(2);
    const totals = [4, 5].map(i => Number(samples[2][i]) + Number(samples[3][i]));
    const words = [...new Set(totals)].sort((a, b) => a - b).join('–');
    assert.ok(table.includes('>' + model + '</th><td>' + mean(0, 1) + '</td><td>' + mean(2, 3) + '</td><td>' + words + '/43</td>'), model);
  }
});

test('treble study links three aligned versions of each take and reports the published data', async () => {
  const root = 'cantis/whitepaper/treble/';
  assert.ok((await read('cantis/index.html')).includes('href="/' + root + '"'));
  assert.ok((await read('cantis/whitepaper/index.html')).includes('href="treble/"'));
  const study = await read(root + 'index.html');
  const spectra = JSON.parse(await read(root + 'spectra.json'));
  const takes = [...study.matchAll(/<option value="([^"]+)"/g)].map(match => match[1]);
  assert.equal(new Set(takes).size, 3);
  for (const take of takes) {
    assert.equal(spectra[take].length, 3);
    for (const bands of spectra[take]) {
      assert.equal(bands.length, 200);
      assert.ok(bands.every(Number.isFinite));
    }
    for (const name of [take + '-cut', take + '-restored', '../audio/' + take]) {
      const file = await readFile(new URL(root + name + '.flac', dist));
      assert.equal(file.toString('ascii', 0, 4), 'fLaC');
      const info = file.readBigUInt64BE(18);
      assert.equal(info >> 44n, 48000n);
      assert.equal((info >> 41n) & 7n, 1n);
      assert.equal(info & 0xfffffffffn, 720000n);
    }
  }
  const rows = (await read(root + 'results.csv')).trim().split('\n').map(line => line.split(','));
  const summary = rows.filter(([set]) => set === 'test' || set === 'cantis');
  assert.equal(summary.length, 4);
  for (const [set, hz, n, filtered, prior, current, , , , wins] of summary) {
    const label = (set === 'test' ? 'Music' : 'Cantis') + ' · ' + Number(hz) / 1000 + ' kHz';
    const scores = [filtered, prior, current].map(score => Number(score).toFixed(3));
    assert.ok(study.includes('>' + label + '</th><td>' + scores.join('</td><td>') + '</td><td>' + wins + '/' + n + '</td>'), label);
  }
});

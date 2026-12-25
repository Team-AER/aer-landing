const printButton = document.getElementById('print');
printButton.hidden = false;
printButton.addEventListener('click', () => window.print());

const tracks = document.querySelectorAll('audio');
for (const track of tracks) {
  track.addEventListener('play', () => {
    for (const other of tracks) {
      if (other !== track) other.pause();
    }
  });
}

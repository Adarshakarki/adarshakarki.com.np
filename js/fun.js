// Dock click sound
function playClick() {
  try {
    const ctx  = new (window.AudioContext || window.webkitAudioContext)();
    const osc  = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain); gain.connect(ctx.destination);
    osc.type = 'sine';
    osc.frequency.setValueAtTime(900, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(400, ctx.currentTime + 0.08);
    gain.gain.setValueAtTime(0.15, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.1);
    osc.start(); osc.stop(ctx.currentTime + 0.1);
  } catch (_) {}
}

document.querySelectorAll('.dock-item').forEach(item => {
  item.addEventListener('click', playClick);
});


// Desktop icons: click selects, double-click opens
document.querySelectorAll('.desktop-icon').forEach(icon => {
  icon.addEventListener('click', e => {
    e.stopPropagation();
    document.querySelectorAll('.desktop-icon').forEach(i => i.classList.remove('selected'));
    icon.classList.add('selected');
  });
  icon.addEventListener('dblclick', () =>
    openPdfWindow(icon.dataset.url, icon.querySelector('span').textContent)
  );
});

document.addEventListener('click', () => {
  document.querySelectorAll('.desktop-icon.selected').forEach(i => i.classList.remove('selected'));
});


// Spotlight
const spotlight   = document.getElementById('spotlight');
const spotInput   = document.getElementById('spotlight-input');
const spotResults = document.getElementById('spotlight-results');

// Search index: every item is { name, kind, icon, run }
const index = [];

// Apps (from the dock)
document.querySelectorAll('.dock-item').forEach(i => {
  const { app, name } = i.dataset;
  index.push({
    name, kind: 'Application', icon: i.querySelector('img').src,
    run: () => openAppWindow(`apps/${app}/${app}.html`, name)
  });
});

// Desktop files (Resume.pdf)
document.querySelectorAll('.desktop-icon').forEach(i => {
  const name = i.querySelector('span').textContent;
  index.push({
    name, kind: 'Document', icon: i.querySelector('img').src,
    run: () => openPdfWindow(i.dataset.url, name)
  });
});

// Read items out of another app's HTML, so new entries show up automatically
function indexFromHtml(url, selector, make) {
  fetch(url)
    .then(r => r.text())
    .then(html => {
      const doc = new DOMParser().parseFromString(html, 'text/html');
      doc.querySelectorAll(selector).forEach(el => index.push(make(el)));
    })
    .catch(() => {});
}

const firstUrl = el => el.getAttribute('onclick').match(/'([^']+)'/)[1];

// Project folders (Folder app)
indexFromHtml('apps/folder/folder.html', '.project-folder', f => ({
  name: f.querySelector('.folder-name').textContent,
  kind: 'Project',
  icon: 'assets/icons/window-icons/folder.png',
  run:  () => openRepo(firstUrl(f))
}));

// Launchpad apps
indexFromHtml('apps/launchpad/launchpad.html', '.launchpad-item', a => ({
  name: a.querySelector('span').textContent,
  kind: 'Launchpad',
  icon: 'assets/icons/window-icons/launchpad.png',
  run:  () => openRepo(firstUrl(a))
}));

// Songs (file list read from music.js, so adding a song there is enough)
function playSong(i) {
  openAppWindow('apps/music/music.html', 'Music');
  let tries = 0;
  const wait = setInterval(() => {
    const mp = window._musicPlayer;
    if (mp && mp.ready) { clearInterval(wait); mp.load(i); mp.play(); }
    else if (++tries > 50) clearInterval(wait);
  }, 200);
}

fetch('apps/music/music.js')
  .then(r => r.text())
  .then(src => {
    const block = src.match(/SONG_FILES\s*=\s*\[([\s\S]*?)\]/);
    if (!block) return;
    [...block[1].matchAll(/'([^']+)'/g)].forEach((m, i) => {
      index.push({
        name: m[1].replace(/\.[^.]+$/, ''),
        kind: 'Song',
        icon: 'assets/icons/window-icons/music.png',
        run:  () => playSong(i)
      });
    });
  })
  .catch(() => {});

let activeIdx = 0;

function setActive(i) {
  const items = [...spotResults.children];
  if (!items.length) return;
  activeIdx = (i + items.length) % items.length;
  items.forEach((el, n) => el.classList.toggle('active', n === activeIdx));
}

function openSpotlight() {
  spotlight.classList.add('open');
  spotInput.value = '';
  spotResults.innerHTML = '';
  spotInput.focus();
}

function closeSpotlight() {
  spotlight.classList.remove('open');
}

spotInput.addEventListener('input', () => {
  const q = spotInput.value.toLowerCase().trim();
  spotResults.innerHTML = '';
  if (!q) return;

  index.filter(it => it.name.toLowerCase().includes(q)).slice(0, 8).forEach((it, n) => {
    const el = document.createElement('div');
    el.className = 'spot-result';
    el.innerHTML = `<img src="${it.icon}" alt=""><span>${it.name}</span><span class="spot-kind">${it.kind}</span>`;
    el.addEventListener('mouseenter', () => setActive(n));
    el.addEventListener('click', () => { it.run(); closeSpotlight(); });
    spotResults.appendChild(el);
  });
  setActive(0);
});

spotInput.addEventListener('keydown', e => {
  if (e.key === 'Escape') closeSpotlight();
  if (e.key === 'ArrowDown') { e.preventDefault(); setActive(activeIdx + 1); }
  if (e.key === 'ArrowUp')   { e.preventDefault(); setActive(activeIdx - 1); }
  if (e.key === 'Enter')     spotResults.children[activeIdx]?.click();
});

spotlight.addEventListener('click', e => {
  if (e.target === spotlight) closeSpotlight();
});

document.addEventListener('keydown', e => {
  if ((e.metaKey || e.ctrlKey) && e.key === ' ') {
    e.preventDefault();
    spotlight.classList.contains('open') ? closeSpotlight() : openSpotlight();
  }
});


// Konami code
const KONAMI = ['ArrowUp','ArrowUp','ArrowDown','ArrowDown','ArrowLeft','ArrowRight','ArrowLeft','ArrowRight','b','a'];
let konamiIdx = 0;

document.addEventListener('keydown', e => {
  if (e.key === KONAMI[konamiIdx]) {
    konamiIdx++;
    if (konamiIdx === KONAMI.length) { triggerKonami(); konamiIdx = 0; }
  } else {
    konamiIdx = 0;
  }
});

function triggerKonami() {
  const msg = document.createElement('div');
  msg.id = 'konami-msg';
  msg.innerHTML = `
    <div class="konami-inner">
      <div class="konami-emoji">🎉</div>
      <h2>You found the secret!</h2>
      <p>Not many people get here.<br>You clearly have too much time — Adarsha approves.</p>
      <button onclick="document.getElementById('konami-msg').remove()">Close</button>
    </div>
  `;
  document.body.appendChild(msg);
}


// Kernel panic (click Apple logo)
document.querySelector('.menu-left .apple')?.addEventListener('click', triggerKernelPanic);

function triggerKernelPanic() {
  const panic = document.createElement('div');
  panic.id = 'kernel-panic';
  panic.innerHTML = `
    <div class="panic-content">
      <p>You need to restart your computer.</p>
      <p class="panic-sub">Hold down the Power button until it turns off,<br>then press it again to start it up.</p>
      <p class="panic-langs">
        <span>재시동하십시오.</span>
        <span>Reiniciando...</span>
        <span>Redémarrez.</span>
        <span>Riavvio...</span>
      </p>
    </div>
  `;
  document.body.appendChild(panic);
  setTimeout(() => {
    panic.style.opacity = '0';
    setTimeout(() => panic.remove(), 800);
  }, 3500);
}
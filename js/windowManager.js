let zIndex = 10;
const desktop = document.getElementById('desktop');
const DOCK_H = 96;

// Global drag state — one set of listeners for all windows
let dragWin = null, ox = 0, oy = 0;

document.addEventListener('mousemove', e => {
  if (!dragWin) return;
  const maxLeft = Math.max(0, desktop.clientWidth  - dragWin.offsetWidth);
  const maxTop  = Math.max(0, desktop.clientHeight - dragWin.offsetHeight - DOCK_H);
  dragWin.style.left = `${Math.max(0, Math.min(maxLeft, e.clientX - ox))}px`;
  dragWin.style.top  = `${Math.max(0, Math.min(maxTop,  e.clientY - oy))}px`;
});

document.addEventListener('mouseup', () => dragWin = null);

function createWindow(appName, html, appFolder) {
  const win = document.createElement('div');
  win.className = 'app-window';
  win.dataset.app = appFolder;
  win.innerHTML = `
    <div class="title-bar">
      <div class="controls">
        <span class="btn close"></span>
        <span class="btn min"></span>
        <span class="btn max"></span>
      </div>
      <span class="title">${appName}</span>
    </div>
    <div class="content">${html}</div>
  `;
  desktop.appendChild(win);
  centerWindow(win);
  focusWindow(win);
  bindControls(win, appFolder);
  return win;
}

function centerWindow(win) {
  requestAnimationFrame(() => {
    const areaW = desktop.clientWidth;
    const areaH = desktop.clientHeight - DOCK_H;

    if (win.offsetWidth  > areaW - 16) win.style.width  = (areaW - 16) + 'px';
    if (win.offsetHeight > areaH - 16) win.style.height = (areaH - 16) + 'px';

    win.style.left = `${Math.max(8, (areaW - win.offsetWidth)  / 2)}px`;
    win.style.top  = `${Math.max(8, (areaH - win.offsetHeight) / 2)}px`;
  });
}

function focusWindow(win) {
  if (win.classList.contains('focused')) return;
  document.querySelectorAll('.app-window').forEach(w => w.classList.remove('focused'));
  win.classList.add('focused');
  win.style.zIndex = ++zIndex;
  const label = document.getElementById('app-name');
  if (label) label.textContent = win.querySelector('.title').textContent;
}

function closeWindow(win) {
  if (win.classList.contains('closing')) return;
  win.classList.add('closing');
  updateIndicator(win.dataset.app, false);
  const label = document.getElementById('app-name');
  if (label) label.textContent = 'Finder';
  setTimeout(() => win.remove(), 200);
}

function bindControls(win, appFolder) {
  // Close
  win.querySelector('.btn.close').addEventListener('click', () => closeWindow(win));

  // Minimize (shrinks toward its dock icon)
  win.querySelector('.btn.min').addEventListener('click', () => {
    const icon = document.querySelector(`.dock-item[data-app="${appFolder}"] img`);
    if (icon) {
      const i = icon.getBoundingClientRect();
      const r = win.getBoundingClientRect();
      win.style.setProperty('--tx', `${i.left + i.width / 2 - (r.left + r.width / 2)}px`);
      win.style.setProperty('--ty', `${i.top + i.height / 2 - (r.top + r.height / 2)}px`);
    }
    win.classList.add('minimized');
  });

  // Maximize / restore
  let maximized = false, prev = {};
  win.querySelector('.btn.max').addEventListener('click', () => {
    if (!maximized) {
      prev = { top: win.style.top, left: win.style.left, width: win.style.width, height: win.style.height };
      win.classList.add('maximized');
    } else {
      win.classList.remove('maximized');
      Object.assign(win.style, prev);
    }
    maximized = !maximized;
  });

  // Bring to front on click
  win.addEventListener('mousedown', () => focusWindow(win));

  // Drag
  const bar = win.querySelector('.title-bar');
  bar.addEventListener('mousedown', e => {
    if (e.target.closest('.btn') || win.classList.contains('maximized')) return;
    dragWin = win;
    ox = e.clientX - win.offsetLeft;
    oy = e.clientY - win.offsetTop;
  });
}

// Apps with no JS file — skip script loading entirely
const NO_JS_APPS = ['finder', 'trash', 'terminal', 'launchpad', 'folder'];

function openAppWindow(url, appName) {
  const appFolder = url.split('/')[1];

  // Single instance — if already open, focus it (unminimize if needed)
  const existing = document.querySelector(`.app-window[data-app="${appFolder}"]`);
  if (existing) {
    existing.classList.remove('minimized');
    focusWindow(existing);
    return;
  }

  if (!document.getElementById(`css-${appFolder}`)) {
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = `apps/${appFolder}/${appFolder}.css`;
    link.id = `css-${appFolder}`;
    document.head.appendChild(link);
  }

  fetch(url)
    .then(r => r.text())
    .then(html => {
      const win = createWindow(appName, html, appFolder);
      updateIndicator(appFolder, true);

      // Sync settings UI now that the HTML is in the DOM
      if (appFolder === 'settings') syncSettingsUI();

      if (NO_JS_APPS.includes(appFolder)) return;

      if (!document.getElementById(`js-${appFolder}`)) {
        const script = document.createElement('script');
        script.src = `apps/${appFolder}/${appFolder}.js`;
        script.id  = `js-${appFolder}`;
        script.onload = () => callInit(appFolder, win);
        document.body.appendChild(script);
      } else {
        callInit(appFolder, win);
      }
    });
}

function callInit(appFolder, win) {
  const fn = window[`init${appFolder.charAt(0).toUpperCase() + appFolder.slice(1)}`];
  if (typeof fn === 'function') fn(win);
}

function openPdfWindow(src, title) {
  const existing = document.querySelector('.app-window[data-app="preview"]');
  if (existing) {
    existing.classList.remove('minimized');
    focusWindow(existing);
    return;
  }
  const html = `
    <object data="${src}#toolbar=0" type="application/pdf" class="pdf-view">
      <p style="padding:20px">Can't display the PDF here. <a href="${src}" target="_blank">Open it directly</a>.</p>
    </object>`;
  createWindow(title, html, 'preview');
}
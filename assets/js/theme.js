(function () {
  var key = 'aptwork-theme';
  var btn = document.getElementById('themeToggle');
  var label = document.getElementById('themeToggleLabel');
  if (!btn) return;

  btn.hidden = false;

  function effectiveTheme() {
    var attr = document.documentElement.getAttribute('data-theme');
    if (attr === 'light' || attr === 'dark') return attr;
    return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches
      ? 'dark'
      : 'light';
  }

  function syncThemeMeta(theme) {
    var metas = document.querySelectorAll('meta[name="theme-color"]');
    var color = theme === 'dark' ? '#101316' : '#f7f7f4';
    metas.forEach(function (m) {
      m.setAttribute('content', color);
    });
  }

  function updateUI() {
    var current = effectiveTheme();
    var next = current === 'dark' ? 'light' : 'dark';
    btn.setAttribute('aria-label', 'Switch to ' + next + ' theme (currently ' + current + ')');
    btn.setAttribute('data-active-theme', current);
    if (label) label.textContent = 'Theme: ' + current;
    syncThemeMeta(current);
  }

  btn.addEventListener('click', function () {
    var next = effectiveTheme() === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    try {
      localStorage.setItem(key, next);
    } catch (e) {}
    updateUI();
  });

  if (window.matchMedia) {
    var mq = window.matchMedia('(prefers-color-scheme: dark)');
    var onChange = function () {
      if (!document.documentElement.getAttribute('data-theme')) {
        updateUI();
      }
    };
    if (mq.addEventListener) mq.addEventListener('change', onChange);
  }

  var drawer = document.querySelector('.nav-drawer');
  if (drawer) {
    drawer.querySelectorAll('a').forEach(function (a) {
      a.addEventListener('click', function () {
        drawer.removeAttribute('open');
      });
    });
  }

  updateUI();
})();

(function () {
  'use strict';

  var done = {};

  function report(name, text) {
    if (done[name]) return;
    done[name] = true;
    var line = document.querySelector('[data-probe="' + name + '"]');
    if (line) line.textContent = name + ': ' + text;
  }

  report('script', 'ok');

  fetch('data/x.json')
    .then(function (res) {
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return res.json();
    })
    .then(function (body) {
      if (body && body.ok === true) report('fetch', 'ok');
      else report('fetch', 'failed unexpected body ' + JSON.stringify(body));
    })
    .catch(function (err) {
      report('fetch', 'failed ' + (err && err.message ? err.message : String(err)));
    });

  try {
    var key = 'ahc-probe';
    var value = String(Date.now());
    window.localStorage.setItem(key, value);
    var back = window.localStorage.getItem(key);
    window.localStorage.removeItem(key);
    report('storage', back === value ? 'ok' : 'unavailable');
  } catch (err) {
    report('storage', 'unavailable');
  }

  window.addEventListener('hashchange', function () {
    if (location.hash === '#probe-s2') report('hash', 'ok');
  });
  if (location.hash === '#probe-s2') {
    location.hash = 'probe-s1';
    setTimeout(function () { location.hash = 'probe-s2'; }, 50);
  } else {
    location.hash = 'probe-s2';
  }

  setTimeout(function () {
    report('fetch', 'failed no answer after 5 s');
    report('hash', 'failed no hashchange after 5 s');
  }, 5000);
})();

/* Shared by every hosted game. Three jobs, none of which a game depends on:
   1. Shows the game's Arcade link when the game is open on its own (phones), not in the frame on /play.
   2. Counts plays, finishes and shares in Google Analytics, by game name only. Nothing about the player.
   3. Gives games window.arcadeTrack('finish', { result: 'win' }). Call it as window.arcadeTrack?.(...).
   Only reports from jettiverson.com, so previews and local runs stay out of the numbers. */
(function () {
  'use strict';
  var GA = 'G-K3YWDXK69Y';
  var game = (location.pathname.match(/\/arcade\/([\w-]+)/) || [])[1] || 'unknown';
  var solo = window.self === window.top;
  var installed = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  var live = /(^|\.)jettiverson\.com$/.test(location.hostname);

  if (solo && !installed) {
    var css = document.createElement('style');
    css.textContent = '[data-arcade-back][hidden]{display:flex!important;align-items:center;width:max-content;min-height:44px}';
    document.head.appendChild(css);
  }

  var send = function () {};
  if (live) {
    if (!solo) {
      // the page around the frame already loads Analytics and counts the visit
      send = function () {
        try {
          if (typeof window.parent.gtag === 'function') window.parent.gtag.apply(null, arguments);
        } catch (e) { /* not our page */ }
      };
    } else {
      window.dataLayer = window.dataLayer || [];
      send = function () { window.dataLayer.push(arguments); };
      send('js', new Date());
      send('config', GA);
      var s = document.createElement('script');
      s.async = true;
      s.src = 'https://www.googletagmanager.com/gtag/js?id=' + GA;
      document.head.appendChild(s);
    }
  }

  window.arcadeTrack = function (what, more) {
    try { send('event', 'arcade_' + what, Object.assign({ game: game }, more)); } catch (e) { /* never break a game */ }
  };

  var played = false;
  function play(e) {
    if (played || (e.target && e.target.closest && e.target.closest('[data-arcade-back]'))) return;
    played = true;
    window.arcadeTrack('play');
  }
  addEventListener('pointerdown', play, { capture: true, passive: true });
  addEventListener('keydown', play, { capture: true });

  // A share is the phone's share sheet, or copying text with a link to the game in it.
  var mine = function (v) { return typeof v === 'string' && /\/play\//.test(v); };
  function wrap(obj, name, text) {
    if (!obj || typeof obj[name] !== 'function') return;
    var real = obj[name].bind(obj);
    try {
      obj[name] = function (arg) {
        var out = real.apply(null, arguments);
        if (mine(text(arg))) Promise.resolve(out).then(function () { window.arcadeTrack('share'); }, function () {});
        return out;
      };
    } catch (e) { /* read-only in this browser: shares just go uncounted */ }
  }
  wrap(navigator, 'share', function (d) { return d ? [d.text, d.url].join(' ') : ''; });
  wrap(navigator.clipboard, 'writeText', function (t) { return t; });
})();

/*
 * Bitcoin Insight: Umami event tracking (cookieless, no personal data).
 *
 * Loaded on every page. Works on top of the Umami tracker that each page
 * injects after window "load". Events fired before the tracker is ready are
 * queued and flushed once window.umami exists. Event dictionary: ANALYTICS.md
 *
 * Page views and the declarative events (data-umami-event="appstore-click" /
 * "github-click") are handled by Umami itself. This file adds:
 *   - extra props (section, page) on those declarative events
 *   - guide-click, internal-click, nav-click, toc-click, outbound-click,
 *     contact-click, modal-open, menu-toggle, carousel-click, carousel-swipe,
 *     faq-open, section-view, scroll-depth, engaged-time, not-found
 */
(function () {
  'use strict';

  var queue = [];
  var dead = false;

  function send(name, data) {
    if (dead) return;
    if (window.umami && typeof window.umami.track === 'function') {
      try { window.umami.track(name, data); } catch (e) { /* never break the page */ }
    } else if (queue.length < 60) {
      queue.push([name, data]);
    }
  }

  // Flush the queue as soon as the Umami tracker has loaded (it loads on window "load").
  var tries = 0;
  var poll = setInterval(function () {
    if (window.umami && typeof window.umami.track === 'function') {
      clearInterval(poll);
      queue.splice(0).forEach(function (a) { send(a[0], a[1]); });
    } else if (++tries > 80) { // give up after ~40s (blocked tracker, offline, ad blocker)
      clearInterval(poll);
      queue.length = 0;
      dead = true;
    }
  }, 500);

  var path = location.pathname;

  // Where on the page an element lives, as a short label.
  function source(el) {
    if (!el || !el.closest) return 'page';
    if (el.closest('.nav-bar')) return 'nav';
    if (el.closest('footer')) return 'footer';
    if (el.closest('.hero')) return 'hero';
    if (el.closest('.cta-card')) return 'cta';
    if (el.closest('.related')) return 'related';
    if (el.closest('.hub-card')) return 'hub';
    if (el.closest('.toc')) return 'toc';
    if (el.closest('.callout')) return 'callout';
    if (el.closest('.faq-body')) return 'faq';
    var sec = el.closest('section[id]');
    if (sec) return sec.id;
    if (el.closest('article')) return 'article';
    return 'page';
  }

  function guideSlug(p) {
    var m = p.match(/^\/guides\/([^/]+)\/?$/);
    return m ? m[1] : 'hub';
  }

  // 1) Enrich Umami's declarative events with where/when props.
  document.querySelectorAll('[data-umami-event]').forEach(function (el) {
    if (!el.hasAttribute('data-umami-event-section')) el.setAttribute('data-umami-event-section', source(el));
    if (!el.hasAttribute('data-umami-event-page')) el.setAttribute('data-umami-event-page', path);
  });

  // 2) Clicks (capture phase, so it still runs if a handler stops propagation).
  document.addEventListener('click', function (e) {
    var t = e.target;
    if (!t || !t.closest) return;

    var btn = t.closest('button, [role="button"]');
    if (btn) {
      var oc = btn.getAttribute('onclick') || '';
      var mm = oc.match(/openModal\('([\w-]+)'\)/);
      if (mm) { send('modal-open', { modal: mm[1].replace(/Modal$/, '') }); return; }
      if (btn.id === 'scrollLeft') { send('carousel-click', { direction: 'prev' }); return; }
      if (btn.id === 'scrollRight') { send('carousel-click', { direction: 'next' }); return; }
      if (btn.id === 'navToggle') { send('menu-toggle', { state: btn.getAttribute('aria-expanded') === 'true' ? 'close' : 'open' }); return; }
    }

    var a = t.closest('a[href]');
    if (!a) return;
    if (a.hasAttribute('data-umami-event')) return; // App Store / GitHub: tracked declaratively
    var h0 = a.href || '';
    if (h0.indexOf('apps.apple.com/app/id6753660088') !== -1) { send('appstore-click', { location: 'link', section: source(a), page: path }); return; }
    if (h0.indexOf('github.com/Miotares/bitcoin-insight') !== -1) { send('github-click', { location: 'link', section: source(a), page: path }); return; }

    var href = a.getAttribute('href') || '';
    if (href.indexOf('mailto:') === 0) { send('contact-click', { source: source(a) }); return; }

    var u;
    try { u = new URL(a.href, location.href); } catch (err) { return; }

    if (u.origin !== location.origin) {
      send('outbound-click', { host: u.hostname, source: source(a) });
      return;
    }

    if (u.pathname === path && u.hash) {
      var target = u.hash.slice(1);
      if (a.closest('.toc')) send('toc-click', { target: target });
      else send('nav-click', { target: target, source: source(a) });
      return;
    }

    if (u.pathname.indexOf('/guides/') === 0) {
      send('guide-click', { guide: guideSlug(u.pathname), source: source(a), from: path });
    } else {
      send('internal-click', { target: u.pathname + u.hash, source: source(a), from: path });
    }
  }, true);

  // 3) FAQ questions opened (<details> "toggle" does not bubble, so capture it).
  document.addEventListener('toggle', function (e) {
    var d = e.target;
    if (d && d.tagName === 'DETAILS' && d.open && d.classList.contains('faq-item')) {
      var s = d.querySelector('summary');
      send('faq-open', { question: s ? s.textContent.replace(/\s+/g, ' ').trim().slice(0, 80) : '' });
    }
  }, true);

  // 4) Screenshot carousel: real user swipes/wheel (the carousel also auto-advances).
  var scroller = document.getElementById('screensScroll');
  if (scroller) {
    var swiped = false;
    var onSwipe = function () {
      if (swiped) return;
      swiped = true;
      send('carousel-swipe', {});
    };
    ['touchstart', 'wheel', 'pointerdown'].forEach(function (n) {
      scroller.addEventListener(n, onSwipe, { passive: true, once: true });
    });
  }

  // 5) Homepage sections reached, once each: the "flow" down the page.
  if ('IntersectionObserver' in window) {
    var seen = {};
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting && !seen[en.target.id]) {
          seen[en.target.id] = true;
          io.unobserve(en.target);
          send('section-view', { section: en.target.id });
        }
      });
    }, { rootMargin: '0px 0px -40% 0px', threshold: 0 });
    document.querySelectorAll('main section[id]').forEach(function (s) { io.observe(s); });
  }

  // 6) Scroll depth (guides: measured over the article, homepage: over <main>).
  var depthEl = document.querySelector('article') || document.querySelector('main') || document.body;
  var depths = [25, 50, 75, 100];
  var fired = {};
  var ticking = false;
  function measure() {
    ticking = false;
    var r = depthEl.getBoundingClientRect();
    var h = depthEl.offsetHeight || 1;
    var pct = ((window.innerHeight - r.top) / h) * 100;
    depths.forEach(function (d) {
      if (!fired[d] && pct >= d - (d === 100 ? 2 : 0)) {
        fired[d] = true;
        send('scroll-depth', { depth: d });
      }
    });
    if (fired[100]) window.removeEventListener('scroll', onScroll);
  }
  function onScroll() {
    if (!ticking) { ticking = true; setTimeout(measure, 150); }
  }
  window.addEventListener('scroll', onScroll, { passive: true });

  // 7) Engaged time: seconds the tab is actually visible.
  var visible = 0;
  var marks = [30, 60, 120];
  var tick = setInterval(function () {
    if (document.visibilityState !== 'visible') return;
    visible++;
    if (marks.indexOf(visible) !== -1) send('engaged-time', { seconds: visible });
    if (visible >= 120) clearInterval(tick);
  }, 1000);

  // 8) Broken links / mistyped URLs.
  if (document.querySelector('.err-wrap')) {
    var ref = '';
    try { ref = document.referrer ? new URL(document.referrer).hostname : ''; } catch (err) { /* ignore */ }
    send('not-found', { path: path, referrer: ref });
  }
})();

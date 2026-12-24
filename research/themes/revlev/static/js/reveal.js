/* Appear-on-scroll for cards and sections.
   Content is fully visible in the HTML and CSS. Only this script, and only
   for elements that start below the first screen, adds a hidden start state,
   so crawlers, no-JS readers and reduced-motion users always see everything. */
(function () {
  'use strict';
  if (!('IntersectionObserver' in window)) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  var GROUPS = [
    '.landing > h2',
    '.landing h2 + p + ul > li',
    '.landing ol > li',
    '.landing-cta',
    '.landing .plain-table-wrap',
    '.landing-proof .author-tile',
    '#frequently-asked-questions ~ p',
    '.publications-title',
    '.publications .post-card',
    '.home-news .news-card',
    '.post-list > .post-card',
    '.news-list > .news-card'
  ];

  var vh = window.innerHeight || document.documentElement.clientHeight;
  var seen = new Set();
  var items = [];
  GROUPS.forEach(function (sel) {
    var n = 0;
    var last = null;
    document.querySelectorAll(sel).forEach(function (el) {
      if (seen.has(el)) return;
      seen.add(el);
      if (el.getBoundingClientRect().top < vh) return; /* first screen: never hidden */
      /* small stagger inside one list */
      n = el.parentElement === last ? n + 1 : 0;
      last = el.parentElement;
      el.style.setProperty('--reveal-delay', Math.min(n, 5) * 70 + 'ms');
      items.push(el);
    });
  });
  if (!items.length) return;

  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      if (!e.isIntersecting) return;
      e.target.classList.add('reveal-in');
      io.unobserve(e.target);
    });
  }, { rootMargin: '0px 0px -24px 0px', threshold: 0 });

  items.forEach(function (el) {
    el.classList.add('reveal');
    io.observe(el);
  });

  /* Safety net: never leave anything hidden, e.g. after a jump to an anchor or print */
  function showAll() {
    items.forEach(function (el) { el.classList.add('reveal-in'); });
    io.disconnect();
  }
  window.addEventListener('beforeprint', showAll);
  setTimeout(function () {
    items.forEach(function (el) {
      if (el.getBoundingClientRect().bottom < 0) el.classList.add('reveal-in');
    });
  }, 1500);
})();

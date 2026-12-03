/* Eco Allied Lithium Solutions: progressive enhancements (site works without JS) */
(function () {
  'use strict';
  document.documentElement.classList.add('js');
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var inr = function (n) { return '₹' + Number(n).toLocaleString('en-IN'); };

  /* Mobile navigation */
  var toggle = $('.nav-toggle'), nav = $('#nav');
  if (toggle && nav) {
    var setOpen = function (open) {
      nav.classList.toggle('is-open', open);
      toggle.setAttribute('aria-expanded', String(open));
      toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    };
    toggle.addEventListener('click', function () { setOpen(!nav.classList.contains('is-open')); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') setOpen(false); });
    $$('a', nav).forEach(function (a) { a.addEventListener('click', function () { setOpen(false); }); });
  }

  /* Product filter + sort */
  var list = $('#plist');
  if (list) {
    var cards = $$('.pcard', list), filter = 'all';
    $$('[data-filter]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        filter = btn.getAttribute('data-filter');
        $$('[data-filter]').forEach(function (b) { var on = b === btn; b.classList.toggle('is-active', on); b.setAttribute('aria-pressed', String(on)); });
        cards.forEach(function (c) { c.hidden = filter !== 'all' && c.getAttribute('data-type') !== filter; });
      });
    });
    var sort = $('#sort');
    if (sort) sort.addEventListener('change', function () {
      var v = sort.value;
      cards.sort(function (a, b) {
        var pa = +a.dataset.price, pb = +b.dataset.price, wa = +a.dataset.watts, wb = +b.dataset.watts;
        if (v === 'price-asc') return pa - pb;
        if (v === 'price-desc') return (pb >= 9e9 ? -1 : pb) - (pa >= 9e9 ? -1 : pa);
        return wa - wb;
      }).forEach(function (c) { list.appendChild(c); });
    });
  }

  /* Product chooser */
  var dataEl = $('#chooserData'), form = $('#chooserForm');
  if (dataEl && form) {
    var models = JSON.parse(dataEl.textContent).filter(function (m) { return m.watts; }).sort(function (a, b) { return a.watts - b.watts; });
    var calc = function () {
      var load = 0;
      $$('input', form).forEach(function (i) { load += (Math.max(0, parseInt(i.value, 10) || 0)) * (+i.dataset.w); });
      $('#load').textContent = load.toLocaleString('en-IN');
      var need = load * 1.2;
      var fits = models.filter(function (m) { return m.watts >= need; });
      var out = $('#reco');
      if (!load) { out.innerHTML = '<p>Add a few appliances to see recommendations.</p>'; return; }
      if (!fits.length) { out.innerHTML = '<p>Your load is above our largest standard model. <a href="/contact/" style="color:#07b919">Contact us</a> for a custom solution.</p>'; return; }
      out.innerHTML = fits.slice(0, 3).map(function (m, i) {
        return '<a class="reco' + (i === 0 ? ' reco__best' : '') + '" href="' + m.url + '"><span><b>' + m.name.replace(' Lithium UPS', '') +
          (i === 0 ? '<span class="reco__tag">Best fit</span>' : '') + '</b><small>' + m.rating + ' · ' + m.watts + 'W output</small></span><span>' +
          (m.price ? inr(m.price) : 'On request') + '</span></a>';
      }).join('');
    };
    form.addEventListener('input', calc);
    calc();
  }

  /* Product gallery */
  var main = $('.gallery__main img');
  $$('.gallery__thumb').forEach(function (t) {
    t.addEventListener('click', function () {
      if (!main) return;
      main.src = t.dataset.src;
      $$('.gallery__thumb').forEach(function (x) { x.classList.toggle('is-active', x === t); });
    });
  });

  /* Enquiry form: posts to the configured endpoint, or falls back to WhatsApp */
  var enq = $('#enquiry');
  if (enq) {
    var status = $('.form-status', enq);
    enq.addEventListener('submit', function (e) {
      e.preventDefault();
      var name = enq.name.value.trim(), phone = enq.phone.value.trim();
      enq.name.classList.toggle('invalid', !name);
      var phoneOk = /^[0-9+\-\s]{10,15}$/.test(phone);
      enq.phone.classList.toggle('invalid', !phoneOk);
      if (!name || !phoneOk) { status.className = 'form-status err'; status.textContent = 'Please enter your name and a valid phone number.'; return; }
      if (enq.botcheck && enq.botcheck.checked) return;
      var product = enq.product.value, msg = enq.message.value.trim(), email = enq.email.value.trim();
      if (!enq.getAttribute('action')) {
        var text = 'Hi EALS, I would like a call-back.\nName: ' + name + '\nPhone: ' + phone + (email ? '\nEmail: ' + email : '') +
          (product ? '\nInterested in: ' + product : '') + (msg ? '\nMessage: ' + msg : '');
        window.open('https://wa.me/' + enq.dataset.wa + '?text=' + encodeURIComponent(text), '_blank', 'noopener');
        status.className = 'form-status ok'; status.textContent = 'Opening WhatsApp. Just press send!';
        return;
      }
      var btn = $('button[type=submit]', enq); btn.disabled = true;
      status.className = 'form-status'; status.textContent = 'Sending…';
      fetch(enq.action, { method: 'POST', body: new FormData(enq), headers: { Accept: 'application/json' } })
        .then(function (r) { if (!r.ok) throw new Error(); enq.reset(); status.className = 'form-status ok'; status.textContent = 'Thank you! We will call you back shortly.'; })
        .catch(function () { status.className = 'form-status err'; status.innerHTML = 'Sorry, something went wrong. Please call or WhatsApp us on +91 70223 26899.'; })
        .then(function () { btn.disabled = false; });
    });
  }

  /* Reveal on scroll + stat counters */
  if ('IntersectionObserver' in window) {
    $$('.section .card, .feature, .split__media, .split__copy').forEach(function (el) { el.classList.add('reveal'); });
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        en.target.classList.add('is-in');
        io.unobserve(en.target);
      });
    }, { rootMargin: '0px 0px -8% 0px' });
    $$('.reveal').forEach(function (el) { io.observe(el); });

    var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var co = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        co.unobserve(en.target);
        var el = en.target, end = +el.dataset.count, t0 = null;
        if (reduce) return;
        var step = function (t) {
          t0 = t0 || t; var k = Math.min(1, (t - t0) / 1400);
          el.textContent = Math.round(end * (1 - Math.pow(1 - k, 3))).toLocaleString('en-IN');
          if (k < 1) requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      });
    });
    $$('[data-count]').forEach(function (el) { co.observe(el); });
  }
})();

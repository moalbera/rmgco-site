/* الرواد الحديثة العالمية — تفاعلات الموقع */
(async () => {
  // اجعلها false قبل النشر النهائي لإخفاء ملصقات "بيانات مؤقتة"
  const SHOW_PLACEHOLDER_TAGS = true;

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const EN = document.documentElement.lang === 'en';
  const RTL = document.documentElement.dir === 'rtl';
  if (SHOW_PLACEHOLDER_TAGS) document.body.classList.add('show-ph');
  $('#year').textContent = new Date().getFullYear();

  /* ---------- شاشة التحميل والواجهة ---------- */
  const hero = $('.hero');
  const start = () => {
    document.body.classList.remove('is-loading');
    $$('[data-hero]').forEach((el, i) => (el.style.transitionDelay = 0.25 + i * 0.12 + 's'));
    requestAnimationFrame(() => hero.classList.add('is-in'));
  };
  let started = false;
  const go = () => { if (!started) { started = true; start(); } };
  window.addEventListener('load', () => setTimeout(go, reduce ? 0 : 1300));
  setTimeout(go, 2500); // احتياط لو تأخر التحميل

  // كلمات متبدلة أسفل الواجهة
  const tick = $$('.hero__ticker span');
  let ti = 0;
  if (tick.length) {
    tick[0].classList.add('is-on');
    setInterval(() => {
      tick[ti].classList.replace('is-on', 'is-off');
      const prev = tick[ti];
      setTimeout(() => prev.classList.remove('is-off'), 700);
      ti = (ti + 1) % tick.length;
      tick[ti].classList.add('is-on');
    }, 2600);
  }

  /* ---------- الهيدر وشريط التقدم والقائمة ---------- */
  const header = $('.header');
  const bar = $('.progress span');
  const onScroll = () => {
    const y = scrollY;
    header.classList.toggle('is-scrolled', y > 40);
    const h = document.documentElement.scrollHeight - innerHeight;
    bar.style.transform = `scaleX(${h > 0 ? y / h : 0})`;
  };
  addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  const burger = $('.burger');
  burger.addEventListener('click', () => {
    const open = document.body.classList.toggle('nav-open');
    burger.setAttribute('aria-expanded', open);
    document.body.style.overflow = open ? 'hidden' : '';
  });
  $$('.nav a').forEach(a => a.addEventListener('click', () => {
    document.body.classList.remove('nav-open');
    burger.setAttribute('aria-expanded', 'false');
    document.body.style.overflow = '';
  }));
  $$('[aria-disabled="true"]').forEach(a => a.addEventListener('click', e => e.preventDefault()));

  // الضغط على الشعار يرجع لأعلى الصفحة
  $$('.header__logo').forEach(a => a.addEventListener('click', e => {
    e.preventDefault();
    window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
    history.replaceState(null, '', location.pathname);
  }));

  // تمييز القسم الحالي في القائمة
  const links = $$('.nav a[href^="#"]');
  const secObs = new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting) links.forEach(l => l.classList.toggle('is-current', l.getAttribute('href') === '#' + e.target.id));
  }), { rootMargin: '-45% 0px -50% 0px' });
  $$('main section[id]').forEach(s => secObs.observe(s));

  // ننتظروا محتوى قاعدة البيانات (لو موجود) قبل تشغيل الحركات
  if (window.RMG_READY) { try { await window.RMG_READY; } catch (e) { /* نكملوا بالمحتوى الثابت */ } }

  /* ---------- ظهور العناصر عند النزول ---------- */
  const revObs = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return;
    const el = e.target;
    const sibs = [...el.parentElement.children].filter(c => c.classList.contains('reveal'));
    el.style.transitionDelay = Math.min(sibs.indexOf(el), 6) * 0.08 + 's';
    el.classList.add('is-in');
    revObs.unobserve(el);
  }), { threshold: 0.15, rootMargin: '0px 0px -40px 0px' });
  $$('.reveal').forEach(el => revObs.observe(el));

  /* ---------- العدّادات ---------- */
  const countObs = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return;
    const el = e.target, to = +el.dataset.to, t0 = performance.now(), d = reduce ? 1 : 1600;
    if (el.dataset.suffix) el.setAttribute('data-suffix', el.dataset.suffix);
    const step = t => {
      const p = Math.min((t - t0) / d, 1);
      el.textContent = Math.round(to * (1 - Math.pow(1 - p, 3)));
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
    countObs.unobserve(el);
  }), { threshold: 0.6 });
  $$('.count').forEach(el => countObs.observe(el));

  /* ---------- البارالاكس الخفيف ---------- */
  const px = $$('.parallax');
  const para = () => {
    px.forEach(w => {
      const r = w.getBoundingClientRect();
      if (r.bottom < 0 || r.top > innerHeight) return;
      const p = (r.top + r.height / 2 - innerHeight / 2) / innerHeight;
      const img = w.querySelector('img');
      if (img) img.style.transform = `translate3d(0, ${(-8 - p * 8).toFixed(2)}%, 0)`;
    });
  };
  if (!reduce) { addEventListener('scroll', () => requestAnimationFrame(para), { passive: true }); para(); }

  /* ---------- الخدمات ---------- */
  const items = $$('.svc__item'), imgs = $$('.svc__img');
  const setSvc = i => {
    items.forEach((it, k) => { it.classList.toggle('is-active', k === i); it.setAttribute('aria-selected', k === i); });
    imgs.forEach((im, k) => im.classList.toggle('is-active', k === i));
  };
  items.forEach((it, i) => {
    it.addEventListener('click', () => setSvc(i));
    it.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setSvc(i); } });
    if (matchMedia('(hover:hover)').matches) it.addEventListener('mouseenter', () => setSvc(i));
  });

  /* ---------- تشغيل الفيديوهات عند الوصول لها فقط ---------- */
  const vidObs = new IntersectionObserver(es => es.forEach(e => {
    const v = e.target;
    if (e.isIntersecting) {
      if (window.RMG_VIDEO === 'none') return; // إنترنت ضعيف: نكتفوا بالصورة
      if (!v.dataset.loaded) {
        v.querySelectorAll('source[data-src]').forEach(s => (s.src = window.RMG_VIDEO === 'm' && s.dataset.srcM ? s.dataset.srcM : s.dataset.src));
        v.load(); v.dataset.loaded = 1;
      }
      v.play().catch(() => {});
    } else v.pause();
  }), { rootMargin: '200px 0px' });
  $$('[data-lazy-video]').forEach(v => vidObs.observe(v));

  /* ---------- خط المنهجية ---------- */
  const line = $('.steps__line span'), steps = $$('.step'), method = $('.method');
  const methodProgress = () => {
    const r = method.getBoundingClientRect();
    const p = Math.min(Math.max((innerHeight * 0.85 - r.top) / (r.height * 0.8), 0), 1);
    if (line) line.style.transform = `scaleX(${p})`;
    steps.forEach((s, i) => s.classList.toggle('is-in', p > (i + 0.5) / steps.length || s.classList.contains('is-in') && p > i / steps.length));
  };
  addEventListener('scroll', () => requestAnimationFrame(methodProgress), { passive: true });

  /* ---------- خريطة ليبيا ---------- */
  // حدود تقريبية (خط الطول، خط العرض) — رسم توضيحي فقط
  const LIBYA = [[11.56,33.17],[12.08,32.93],[12.6,32.8],[13.19,32.89],[13.9,32.75],[14.26,32.65],[14.57,32.47],[15.1,32.37],[15.4,32.0],[15.7,31.55],[16.0,31.3],[16.59,31.21],[17.4,31.0],[18.2,30.65],[18.57,30.5],[19.2,30.3],[19.57,30.41],[19.9,30.6],[20.07,30.95],[19.98,31.5],[20.07,32.12],[20.4,32.45],[20.95,32.71],[21.6,32.9],[21.96,32.9],[22.64,32.76],[23.2,32.3],[23.97,32.08],[24.6,31.95],[25.15,31.65],[24.85,30.5],[24.95,29.2],[24.98,22.0],[24.0,20.0],[24.0,19.5],[15.99,23.45],[15.0,23.0],[14.2,22.6],[13.6,23.1],[11.98,23.52],[11.6,24.2],[10.4,24.5],[10.2,25.3],[9.9,26.1],[9.4,26.5],[9.5,27.5],[9.8,28.0],[9.9,29.0],[9.6,30.2],[10.3,30.9],[10.25,31.4],[10.9,31.9],[11.5,32.4]];
  const K = 38, X0 = 36, Y0 = 60, LON0 = 9.3, LAT0 = 33.3;
  const P = ([lon, lat]) => [((lon - LON0) * K + X0).toFixed(1), ((LAT0 - lat) * K + Y0).toFixed(1)];
  $('#libya').setAttribute('d', 'M' + LIBYA.map(c => P(c).join(',')).join('L') + 'Z');

  // المدن تُقرأ من مربعات المدن في الصفحة (تتعبّى من قاعدة البيانات)
  const CITIES = $$('.tile[data-city][data-lat]').map(t => ({
    id: t.dataset.city, name: t.dataset.name || '', sub: t.dataset.sub || '',
    ll: [Number(t.dataset.lng), Number(t.dataset.lat)], hq: t.dataset.hq === '1',
  }));
  const HQ = CITIES.find(c => c.hq) || CITIES[0];
  CITIES.forEach(c => {
    const right = HQ && c !== HQ && c.ll[0] >= HQ.ll[0];
    c.dx = right ? 14 : -14; c.anchor = right ? 'start' : 'end';
  });
  const NS = 'http://www.w3.org/2000/svg';
  const mk = (tag, attrs, parent) => { const el = document.createElementNS(NS, tag); for (const k in attrs) el.setAttribute(k, attrs[k]); parent && parent.appendChild(el); return el; };
  const pins = $('#pins');
  const svg = $('.map__svg');
  mk('text', { x: P([17.3, 34.1])[0], y: P([17.3, 34.1])[1], 'text-anchor': 'middle', fill: 'rgba(255,255,255,.35)', 'font-size': 13, 'font-family': 'Rubik', 'letter-spacing': 2 }, svg).textContent = EN ? 'MEDITERRANEAN SEA' : 'البحر الأبيض المتوسط';
  if (HQ) {
    const [mx, my] = P(HQ.ll).map(Number);
    $('#route').setAttribute('d', CITIES.filter(c => c !== HQ).map(c => {
      const [bx, by] = P(c.ll).map(Number);
      const bend = Math.min(120, Math.hypot(bx - mx, by - my) * 0.35);
      return `M${mx},${my} Q${(mx + bx) / 2},${Math.max(my, by) + bend} ${bx},${by}`;
    }).join(' '));
  }
  CITIES.forEach(c => {
    const [x, y] = P(c.ll).map(Number);
    const g = mk('g', { class: 'pin' + (c.ph ? ' pin--ph' : ''), 'data-city': c.id, tabindex: c.ph ? -1 : 0, role: c.ph ? 'presentation' : 'button', 'aria-label': c.name }, pins);
    if (!c.ph) mk('circle', { class: 'pin__pulse', cx: x, cy: y, r: 9 }, g);
    mk('circle', { class: 'pin__dot', cx: x, cy: y, r: c.ph ? 7 : 7.5 }, g);
    mk('text', { class: 'pin__label', x: x + c.dx, y: y + (c.ph ? 5 : 30), 'text-anchor': c.anchor }, g).textContent = c.name;
    if (c.sub) mk('text', { class: 'pin__sub', x: x + c.dx, y: y + 50, 'text-anchor': c.anchor }, g).textContent = c.sub;
  });
  const setCity = id => {
    $$('.tile[data-city]').forEach(el => el.classList.toggle('is-active', el.dataset.city === id));
    $$('.pin').forEach(el => el.classList.toggle('is-active', el.dataset.city === id));
  };
  $$('.pin:not(.pin--ph)').forEach(p => {
    p.addEventListener('click', () => setCity(p.dataset.city));
    p.addEventListener('keydown', e => { if (e.key === 'Enter') setCity(p.dataset.city); });
  });
  $$('.tile[data-city]').forEach(c => {
    c.addEventListener('click', () => setCity(c.dataset.city));
    c.addEventListener('mouseenter', () => setCity(c.dataset.city));
    c.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setCity(c.dataset.city); } });
  });
  if (HQ) setCity(HQ.id);

  /* ---------- سحب معرض الهوية بالماوس ---------- */
  const rail = $('.identity__rail');
  let down = false, sx = 0, sl = 0;
  rail.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse') return; down = true; sx = e.clientX; sl = rail.scrollLeft; rail.classList.add('is-drag'); });
  addEventListener('pointerup', () => { down = false; rail.classList.remove('is-drag'); });
  rail.addEventListener('pointermove', e => { if (down) rail.scrollLeft = sl - (e.clientX - sx); });

  /* ---------- الجملة الافتتاحية: الكلمات تتلوّن مع النزول ---------- */
  const st = $('[data-fill]');
  if (st) {
    [...st.childNodes].forEach(n => {
      if (n.nodeType !== 3) return;
      const frag = document.createDocumentFragment();
      n.textContent.split(/(\s+)/).forEach(w => {
        if (!w) return;
        if (/^\s+$/.test(w)) frag.appendChild(document.createTextNode(w));
        else { const sp = document.createElement('span'); sp.className = 'w'; sp.textContent = w; frag.appendChild(sp); }
      });
      n.replaceWith(frag);
    });
    const bits = $$('.w, .pill', st);
    const fill = () => {
      const r = st.getBoundingClientRect();
      const p = reduce ? 1 : Math.min(Math.max((innerHeight * 0.85 - r.top) / (r.height + innerHeight * 0.35), 0), 1);
      const n = Math.round(p * bits.length);
      bits.forEach((b, i) => b.classList.toggle('on', i < n));
    };
    addEventListener('scroll', () => requestAnimationFrame(fill), { passive: true }); fill();
  }

  /* ---------- معرض الميدان: يتحرك أفقياً مع النزول ---------- */
  const field = $('.field'), ftrack = $('.field__track');
  const fieldMove = () => {
    if (!field || innerWidth <= 900) { if (ftrack) ftrack.style.transform = ''; return; }
    const r = field.getBoundingClientRect();
    const p = Math.min(Math.max(-r.top / (r.height - innerHeight), 0), 1);
    const dist = Math.max(ftrack.scrollWidth - innerWidth, 0);
    ftrack.style.transform = `translate3d(${(RTL ? 1 : -1) * p * dist}px,0,0)`;
  };
  addEventListener('scroll', () => requestAnimationFrame(fieldMove), { passive: true });
  addEventListener('resize', fieldMove); fieldMove();

  /* ---------- الخوذة تدور بخفة مع النزول ---------- */
  const helmet = $('.helmet');
  if (helmet && !reduce) {
    const spin = () => {
      const r = helmet.getBoundingClientRect();
      if (r.bottom < -200 || r.top > innerHeight + 200) return;
      const p = (r.top + r.height / 2 - innerHeight / 2) / innerHeight;
      helmet.style.transform = `translate3d(0, ${(p * 40).toFixed(1)}px, 0) rotate(${((RTL ? -12 : 12) + p * (RTL ? 22 : -22)).toFixed(1)}deg)`;
    };
    addEventListener('scroll', () => requestAnimationFrame(spin), { passive: true }); spin();
  }

  /* ---------- نموذج التواصل (يرسل على واتساب الشركة) ---------- */
  const WHATSAPP = '218916891999'; // 0916891999 بالصيغة الدولية
  $('#contactForm').addEventListener('submit', e => {
    e.preventDefault();
    const f = e.target;
    let ok = true;
    ['name', 'phone', 'message'].forEach(n => {
      const bad = !f[n].value.trim();
      f[n].classList.toggle('is-invalid', bad);
      if (bad) ok = false;
    });
    if (!ok) return;
    const text = EN
      ? `*Website enquiry — RMGCO*\nName: ${f.name.value.trim()}\nPhone: ${f.phone.value.trim()}\nService: ${f.service.value}\n\n${f.message.value.trim()}`
      : `*استفسار من موقع الرواد الحديثة*\nالاسم: ${f.name.value.trim()}\nالهاتف: ${f.phone.value.trim()}\nالخدمة: ${f.service.value}\n\n${f.message.value.trim()}`;
    window.open(`https://wa.me/${WHATSAPP}?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
  });
})();

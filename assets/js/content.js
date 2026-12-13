/* يقرأ محتوى الموقع من قاعدة البيانات (api/content.php) ويعبّي الأقسام.
   لو ما فيش سيرفر (مثل GitHub Pages) يقعد المحتوى المكتوب في الصفحة كما هو. */
window.RMG_READY = (async () => {
  if (location.protocol === 'file:' || /\.github\.io$/.test(location.hostname)) return false;
  const EN = document.documentElement.lang === 'en';
  const L = (r, k) => (EN ? r[k + '_en'] || r[k + '_ar'] : r[k + '_ar']) || '';
  const $ = (s, r = document) => r.querySelector(s);

  function h(tag, attrs = {}, ...kids) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (v == null || v === false) continue;
      if (k === 'class') el.className = v;
      else if (k === 'text') el.textContent = v;
      else el.setAttribute(k, v === true ? '' : v);
    }
    kids.flat().forEach(c => c != null && el.append(c instanceof Node ? c : document.createTextNode(String(c))));
    return el;
  }
  const pad = n => String(n).padStart(2, '0');

  let d;
  try {
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), 4000);
    const res = await fetch('api/content.php', { cache: 'no-store', signal: ctl.signal });
    clearTimeout(t);
    if (!res.ok) return false;
    d = await res.json();
    if (!d || d.error) return false;
  } catch (e) {
    return false;
  }

  /* الأرقام */
  const grid = $('.numbers__grid');
  if (grid && d.stats) {
    grid.replaceChildren(...d.stats.map(s => h('div', { class: 'stat reveal' },
      h('b', { class: 'count', 'data-to': s.value, 'data-suffix': s.suffix || null }, '0'),
      h('span', { text: L(s, 'label') }))));
  }

  /* صور الميدان */
  const track = $('.field__track');
  if (track && d.gallery) {
    track.replaceChildren(...d.gallery.map((g, i) => h('figure', { class: 'fcard' + (i % 2 === 0 ? ' fcard--tall' : '') },
      h('img', { src: g.image, alt: L(g, 'caption'), loading: 'lazy' }),
      h('figcaption', {}, h('b', { text: pad(i + 1) }), ' ' + L(g, 'caption')))));
  }

  /* المشاريع */
  const proj = $('#projects .container');
  if (proj && d.projects) {
    proj.querySelectorAll('article.project').forEach(a => a.remove());
    const next = proj.querySelector('.project-next');
    d.projects.forEach((p, i) => {
      const meta = [L(p, 'city'), L(p, 'kind'), p.year ? (EN ? 'Year: ' : 'السنة: ') + p.year : ''].filter(Boolean);
      const art = h('article', { class: 'project reveal' + (i % 2 ? ' project--flip' : '') },
        h('div', { class: 'project__media' }, h('div', { class: 'parallax' }, h('img', { src: p.image, alt: L(p, 'title'), loading: 'lazy' }))),
        h('div', { class: 'project__info' },
          h('span', { class: 'project__tag', text: pad(i + 1) + (L(p, 'category') ? ' · ' + L(p, 'category') : '') }),
          h('h3', { text: L(p, 'title') }),
          h('ul', { class: 'meta' }, meta.map(m => h('li', { text: m }))),
          L(p, 'desc') ? h('p', { text: L(p, 'desc') }) : null,
          h('a', { class: 'link-arrow is-soon', href: '#', 'aria-disabled': 'true' }, EN ? 'Project details ' : 'تفاصيل المشروع ', h('i', { class: 'arrow' }))));
      proj.insertBefore(art, next);
    });
  }

  /* النصوص */
  const tx = d.texts || {};
  const setNote = (sel, key) => {
    const v = EN ? tx[key + '_en'] || tx[key + '_ar'] : tx[key + '_ar'];
    const el = $(sel);
    if (el && v) el.textContent = v;
  };
  setNote('#projects .section__note', 'projects_note');
  setNote('#presence .section__note', 'presence_note');

  /* المدن (المقر الرئيسي أولاً) */
  const tiles = $('.tiles');
  if (tiles && d.cities && d.cities.length) {
    const cities = [...d.cities].sort((a, b) => b.is_hq - a.is_hq);
    tiles.replaceChildren(...cities.map((c, i) => {
      const coord = `${Math.abs(c.lat).toFixed(2)}°${c.lat >= 0 ? 'N' : 'S'} ${Math.abs(c.lng).toFixed(2)}°${c.lng >= 0 ? 'E' : 'W'}`;
      const list = L(c, 'list').split('\n').map(x => x.trim()).filter(Boolean);
      return h('article', {
        class: 'tile' + (i === 0 ? ' is-active' : ''), 'data-city': 'c' + c.id, tabindex: '0', role: 'button', 'aria-label': L(c, 'name'),
        'data-lat': c.lat, 'data-lng': c.lng, 'data-hq': c.is_hq ? '1' : null, 'data-name': L(c, 'name'), 'data-sub': L(c, 'tag'),
      },
        c.photo ? h('img', { class: 'tile__photo', src: c.photo, alt: '', loading: 'lazy' }) : null,
        c.streets ? h('img', { class: 'tile__lines', src: c.streets, alt: '', loading: 'lazy' }) : null,
        h('div', { class: 'tile__body' },
          L(c, 'tag') ? h('span', { class: 'tile__tag', text: L(c, 'tag') }) : null,
          h('h3', { text: L(c, 'name') }),
          h('span', { class: 'tile__coord', dir: 'ltr', text: EN ? coord : `${(c.name_en || '').toUpperCase()} · ${coord}` }),
          list.length ? h('ul', { class: 'tile__list' }, list.map(x => h('li', { text: x }))) : null));
    }));
  }

  /* العملاء */
  const clients = $('.clients');
  if (clients && d.clients) {
    clients.replaceChildren(...d.clients.map(c => h('figure', { class: 'client reveal' }, h('img', { src: c.logo, alt: c.name, loading: 'lazy' }))));
    clients.closest('section').hidden = d.clients.length === 0;
  }
  return true;
})();

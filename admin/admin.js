/* لوحة تحكم موقع الرواد الحديثة العالمية */
(() => {
  'use strict';
  const API = '../api/admin.php';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  let csrf = null, data = null, tab = 'stats';

  /* ---------- أدوات بناء العناصر (نص آمن دائماً) ---------- */
  function h(tag, attrs = {}, ...kids) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v == null || v === false) continue;
      if (k === 'class') el.className = v;
      else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
      else if (k === 'text') el.textContent = v;
      else el.setAttribute(k, v === true ? '' : v);
    }
    kids.flat().forEach(c => c != null && el.append(c instanceof Node ? c : document.createTextNode(String(c))));
    return el;
  }
  const NS = 'http://www.w3.org/2000/svg';
  const s = (tag, attrs = {}) => { const el = document.createElementNS(NS, tag); for (const k in attrs) el.setAttribute(k, attrs[k]); return el; };
  const src = p => (p ? '../' + p : '');

  function toast(msg, err = false) {
    const t = $('#toast');
    t.textContent = msg;
    t.classList.toggle('is-err', err);
    t.classList.add('is-on');
    clearTimeout(toast.t);
    toast.t = setTimeout(() => t.classList.remove('is-on'), 2600);
  }

  /* ---------- الاتصال بالسيرفر ---------- */
  async function api(action, body, isForm = false) {
    const opt = { method: body === undefined ? 'GET' : 'POST', credentials: 'same-origin', headers: {} };
    if (csrf) opt.headers['X-CSRF'] = csrf;
    if (body !== undefined) {
      if (isForm) opt.body = body;
      else { opt.headers['Content-Type'] = 'application/json'; opt.body = JSON.stringify(body); }
    }
    let res, json;
    try {
      res = await fetch(`${API}?action=${action}`, opt);
      json = await res.json();
    } catch (e) {
      throw new Error('ما فيش اتصال بالسيرفر');
    }
    if (!res.ok || json.error) {
      if (res.status === 401 && action !== 'login') showLogin();
      throw new Error(json.error || 'صار خطأ');
    }
    return json;
  }

  /* ---------- خريطة ليبيا (نفس رسم الموقع) ---------- */
  const LIBYA = [[11.56,33.17],[12.08,32.93],[12.6,32.8],[13.19,32.89],[13.9,32.75],[14.26,32.65],[14.57,32.47],[15.1,32.37],[15.4,32.0],[15.7,31.55],[16.0,31.3],[16.59,31.21],[17.4,31.0],[18.2,30.65],[18.57,30.5],[19.2,30.3],[19.57,30.41],[19.9,30.6],[20.07,30.95],[19.98,31.5],[20.07,32.12],[20.4,32.45],[20.95,32.71],[21.6,32.9],[21.96,32.9],[22.64,32.76],[23.2,32.3],[23.97,32.08],[24.6,31.95],[25.15,31.65],[24.85,30.5],[24.95,29.2],[24.98,22.0],[24.0,20.0],[24.0,19.5],[15.99,23.45],[15.0,23.0],[14.2,22.6],[13.6,23.1],[11.98,23.52],[11.6,24.2],[10.4,24.5],[10.2,25.3],[9.9,26.1],[9.4,26.5],[9.5,27.5],[9.8,28.0],[9.9,29.0],[9.6,30.2],[10.3,30.9],[10.25,31.4],[10.9,31.9],[11.5,32.4]];
  const K = 38, X0 = 36, Y0 = 60, LON0 = 9.3, LAT0 = 33.3;
  const P = ([lon, lat]) => [(lon - LON0) * K + X0, (LAT0 - lat) * K + Y0];
  const unP = (x, y) => [+((x - X0) / K + LON0).toFixed(3), +(LAT0 - (y - Y0) / K).toFixed(3)];

  /* ---------- معالجة الصور في المتصفح قبل الرفع (تصغير = موقع أخف) ---------- */
  function loadImage(file) {
    return new Promise((ok, bad) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => ok(img);
      img.onerror = () => bad(new Error('الملف مش صورة'));
      img.src = url;
    });
  }
  function canvasFor(img, max) {
    const r = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement('canvas');
    c.width = Math.round(img.naturalWidth * r);
    c.height = Math.round(img.naturalHeight * r);
    return c;
  }
  const toBlob = (c, type, q) => new Promise(ok => c.toBlob(ok, type, q));

  async function prepare(file, kind) {
    const img = await loadImage(file);
    if (kind === 'photo') {
      const c = canvasFor(img, 2000);
      const x = c.getContext('2d');
      x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
      x.drawImage(img, 0, 0, c.width, c.height);
      return toBlob(c, 'image/jpeg', 0.85);
    }
    if (kind === 'logo') {
      const c = canvasFor(img, 800);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      return toBlob(c, 'image/png');
    }
    if (kind === 'lines') {
      // يحوّل خريطة المدينة لخطوط ذهبية بخلفية شفافة (نفس شكل خرائط الموقع)
      const c = canvasFor(img, 900);
      const x = c.getContext('2d');
      x.drawImage(img, 0, 0, c.width, c.height);
      const d = x.getImageData(0, 0, c.width, c.height), p = d.data;
      let sum = 0;
      for (let i = 0; i < p.length; i += 4) sum += 0.299 * p[i] + 0.587 * p[i + 1] + 0.114 * p[i + 2];
      const light = sum / (p.length / 4) > 128; // خلفية فاتحة = الخطوط غامقة
      for (let i = 0; i < p.length; i += 4) {
        const l = 0.299 * p[i] + 0.587 * p[i + 1] + 0.114 * p[i + 2];
        const v = light ? 255 - l : l;
        p[i] = 222; p[i + 1] = 190; p[i + 2] = 122;
        p[i + 3] = Math.max(0, Math.min(255, (v - 50) * 1.7));
      }
      x.putImageData(d, 0, 0);
      return toBlob(c, 'image/png');
    }
    return file;
  }

  async function upload(file, kind) {
    const blob = await prepare(file, kind);
    if (!blob) throw new Error('ما قدرناش نجهزوا الصورة');
    const fd = new FormData();
    fd.append('file', blob, kind === 'photo' ? 'image.jpg' : 'image.png');
    const r = await api('upload', fd, true);
    return r.path;
  }

  /* ---------- تعريف الأقسام ---------- */
  const T = (name, label, extra = {}) => ({ name, label, type: 'text', ...extra });
  const DEF = {
    stats: {
      title: 'الأرقام', note: 'قسم «الرواد بالأرقام». الرقم يتحرك ويعد لما الزائر يوصله.', add: 'إضافة رقم',
      rows: [
        [T('value', 'الرقم', { type: 'number', required: true }), T('suffix', 'علامة بعد الرقم', { type: 'select', options: [['', 'بدون'], ['+', '+'], ['%', '%']] })],
        [T('label_ar', 'الوصف بالعربي', { required: true }), T('label_en', 'الوصف بالإنجليزي', { dir: 'ltr' })],
      ],
      thumb: r => h('div', { class: 'item__num', text: r.value + (r.suffix || '') }),
      name: r => r.label_ar, sub: r => r.label_en,
      blank: { value: 0, suffix: '+' },
    },
    projects: {
      title: 'المشاريع', note: 'قسم «أعمال على أرض الواقع». كل مشروع بصورته وتفاصيله.', add: 'إضافة مشروع',
      rows: [
        [T('title_ar', 'اسم المشروع بالعربي', { required: true }), T('title_en', 'اسم المشروع بالإنجليزي', { dir: 'ltr' })],
        [T('category_ar', 'المجال (مثال: الطرق والبنية التحتية)'), T('category_en', 'المجال بالإنجليزي', { dir: 'ltr' })],
        [T('city_ar', 'المدينة (مثال: مصراتة، ليبيا)'), T('city_en', 'المدينة بالإنجليزي', { dir: 'ltr' })],
        [T('kind_ar', 'نوع العمل (مثال: طرق ورصف)'), T('kind_en', 'نوع العمل بالإنجليزي', { dir: 'ltr' })],
        [T('year', 'السنة', { dir: 'ltr' })],
        [T('desc_ar', 'وصف قصير بالعربي', { type: 'textarea' }), T('desc_en', 'وصف قصير بالإنجليزي', { type: 'textarea', dir: 'ltr' })],
        [T('image', 'صورة المشروع', { type: 'image', kind: 'photo', required: true })],
      ],
      thumb: r => h('img', { class: 'item__thumb', src: src(r.image), alt: '' }),
      name: r => r.title_ar, sub: r => [r.city_ar, r.year].filter(Boolean).join(' · '),
      blank: { year: String(new Date().getFullYear()) },
    },
    cities: {
      title: 'المدن والخريطة', note: 'قسم «حضورنا في ليبيا». كل مدينة تظهر كنقطة على الخريطة ومربع فيه خريطتها وصورتها.', add: 'إضافة مدينة',
      rows: [
        [T('name_ar', 'اسم المدينة بالعربي', { required: true }), T('name_en', 'اسم المدينة بالإنجليزي', { dir: 'ltr', required: true })],
        [T('tag_ar', 'وصف قصير (مثال: مشاريع منفّذة)'), T('tag_en', 'الوصف بالإنجليزي', { dir: 'ltr' })],
        [T('lat', 'مكانها على الخريطة', { type: 'location' })],
        [T('is_hq', 'هذي المدينة هي المقر الرئيسي (تطلع منها الخطوط للمدن الثانية)', { type: 'check' })],
        [T('list_ar', 'المشاريع في المدينة (كل مشروع في سطر)', { type: 'textarea' }), T('list_en', 'المشاريع بالإنجليزي (كل مشروع في سطر)', { type: 'textarea', dir: 'ltr' })],
        [T('photo', 'صورة معلم من المدينة (تظهر لما الماوس يوقف على المربع)', { type: 'image', kind: 'photo' })],
        [T('streets', 'خريطة شوارع المدينة (تتحول تلقائياً لخطوط ذهبية)', { type: 'image', kind: 'lines' })],
      ],
      thumb: r => h('img', { class: 'item__thumb', src: src(r.photo), alt: '' }),
      name: r => r.name_ar + (r.is_hq ? ' ★' : ''), sub: r => (r.list_ar || '').split('\n').filter(Boolean).join(' · '),
      blank: { lat: 27, lng: 17, is_hq: 0 },
    },
    clients: {
      title: 'العملاء', note: 'قسم «شركاؤنا وعملاؤنا». حط شعار الشركة بس بعد موافقتها.', add: 'إضافة عميل',
      rows: [
        [T('name', 'اسم الجهة أو الشركة', { required: true })],
        [T('logo', 'الشعار (PNG بخلفية شفافة أو بيضاء)', { type: 'image', kind: 'logo', required: true })],
      ],
      thumb: r => h('img', { class: 'item__thumb item__thumb--logo', src: src(r.logo), alt: '' }),
      name: r => r.name, sub: () => '',
      blank: {},
    },
    gallery: {
      title: 'صور الميدان', note: 'قسم «من الميدان»: الصور اللي تتحرك يمين ويسار مع النزول.', add: 'إضافة صورة',
      rows: [
        [T('image', 'الصورة', { type: 'image', kind: 'photo', required: true })],
        [T('caption_ar', 'عنوان قصير بالعربي'), T('caption_en', 'العنوان بالإنجليزي', { dir: 'ltr' })],
      ],
      thumb: r => h('img', { class: 'item__thumb', src: src(r.image), alt: '' }),
      name: r => r.caption_ar || 'صورة', sub: r => r.caption_en,
      blank: {},
    },
  };

  /* ---------- عرض قائمة قسم ---------- */
  function renderList() {
    const d = DEF[tab], rows = data[tab] || [];
    const main = $('#main');
    main.replaceChildren(
      h('div', { class: 'head' },
        h('div', {}, h('h1', { text: d.title }), h('p', { text: d.note })),
        h('button', { class: 'btn btn--gold', type: 'button', onclick: () => openForm(tab, { ...d.blank }) }, '+ ' + d.add)
      ),
      rows.length
        ? h('div', { class: 'list' }, rows.map((r, i) => h('div', { class: 'item' + (r.visible ? '' : ' is-hidden') },
            d.thumb(r),
            h('div', {},
              h('div', { class: 'item__title' }, d.name(r) || '—', r.visible ? null : h('span', { class: 'item__badge', text: 'مخفي' })),
              h('div', { class: 'item__sub', text: d.sub(r) || '' })
            ),
            h('div', { class: 'item__actions' },
              h('button', { class: 'icon-btn', type: 'button', title: 'لفوق', 'aria-label': 'تحريك لفوق', disabled: i === 0, onclick: () => move(i, -1) }, '▲'),
              h('button', { class: 'icon-btn', type: 'button', title: 'لتحت', 'aria-label': 'تحريك لتحت', disabled: i === rows.length - 1, onclick: () => move(i, 1) }, '▼'),
              h('button', { class: 'btn btn--ghost btn--sm', type: 'button', onclick: () => toggle(r) }, r.visible ? 'إخفاء' : 'إظهار'),
              h('button', { class: 'btn btn--sm', type: 'button', onclick: () => openForm(tab, r) }, 'تعديل'),
              h('button', { class: 'btn btn--danger btn--sm', type: 'button', onclick: () => remove(r) }, 'حذف')
            )
          )))
        : h('div', { class: 'empty', text: 'ما فيش عناصر بعد. اضغط «' + d.add + '».' })
    );
  }

  async function reload() {
    data = await api('all', {});
    render();
  }
  function render() {
    $$('#tabs button').forEach(b => b.classList.toggle('is-active', b.dataset.tab === tab));
    if (DEF[tab]) renderList();
    else if (tab === 'texts') renderTexts();
    else renderAccount();
  }

  async function move(i, dir) {
    const ids = data[tab].map(r => r.id);
    [ids[i], ids[i + dir]] = [ids[i + dir], ids[i]];
    try { await api('reorder', { table: tab, ids }); await reload(); } catch (e) { toast(e.message, true); }
  }
  async function toggle(r) {
    try { await api('save', { table: tab, row: { id: r.id, visible: r.visible ? 0 : 1 } }); await reload(); toast(r.visible ? 'تم الإخفاء من الموقع' : 'رجع يظهر في الموقع'); }
    catch (e) { toast(e.message, true); }
  }
  async function remove(r) {
    if (!confirm('متأكد تبي تحذف «' + (DEF[tab].name(r) || 'العنصر') + '»؟ الحذف ما يترجعش. (لو تبيه يختفي بس، استخدم «إخفاء»)')) return;
    try { await api('delete', { table: tab, id: r.id }); await reload(); toast('تم الحذف'); } catch (e) { toast(e.message, true); }
  }

  /* ---------- نموذج الإضافة والتعديل ---------- */
  let current = null, busy = 0;
  function openForm(table, row) {
    const d = DEF[table];
    current = { table, row: { ...row } };
    $('#modalTitle').textContent = (row.id ? 'تعديل: ' : '') + (row.id ? (d.name(row) || '') : d.add);
    $('#modalErr').hidden = true;
    const body = $('#modalBody');
    body.replaceChildren(...d.rows.map(fields => h('div', { class: fields.length > 1 ? 'grid2' : '' }, fields.map(f => fieldEl(f, current.row)))));
    $('#modal').showModal();
  }

  function fieldEl(f, row) {
    const set = v => { row[f.name] = v; };
    if (f.type === 'textarea') {
      return h('div', { class: 'field' }, h('label', {}, f.label, h('textarea', { name: f.name, dir: f.dir, rows: 4, oninput: e => set(e.target.value) }, row[f.name] || '')));
    }
    if (f.type === 'select') {
      const sel = h('select', { name: f.name, onchange: e => set(e.target.value) }, f.options.map(([v, t]) => h('option', { value: v, text: t })));
      sel.value = row[f.name] ?? '';
      return h('div', { class: 'field' }, h('label', {}, f.label, sel));
    }
    if (f.type === 'check') {
      return h('div', { class: 'field' }, h('label', { class: 'check' }, h('input', { type: 'checkbox', name: f.name, checked: !!row[f.name], onchange: e => set(e.target.checked ? 1 : 0) }), f.label));
    }
    if (f.type === 'image') return imageField(f, row);
    if (f.type === 'location') return locationField(f, row);
    return h('div', { class: 'field' }, h('label', {}, f.label,
      h('input', { name: f.name, type: f.type === 'number' ? 'number' : 'text', dir: f.dir, value: row[f.name] ?? '', oninput: e => set(f.type === 'number' ? Number(e.target.value) : e.target.value) })));
  }

  function imageField(f, row) {
    const prev = h('img', { class: 'up__prev' + (f.kind === 'logo' ? ' up__prev--logo' : f.kind === 'lines' ? ' up__prev--lines' : ''), src: src(row[f.name]), alt: '' });
    const status = h('span', { text: row[f.name] ? 'الصورة الحالية' : 'ما فيش صورة' });
    const input = h('input', {
      type: 'file', accept: 'image/jpeg,image/png,image/webp',
      onchange: async e => {
        const file = e.target.files[0];
        if (!file) return;
        busy++; $('#modalSave').disabled = true; status.textContent = 'جاري التجهيز والرفع…';
        try {
          const path = await upload(file, f.kind);
          row[f.name] = path; prev.src = src(path); status.textContent = 'تم رفع الصورة ✓ (اضغط حفظ)';
        } catch (err) {
          status.textContent = err.message; toast(err.message, true);
        } finally {
          busy--; if (!busy) $('#modalSave').disabled = false;
          e.target.value = '';
        }
      },
    });
    const hint = f.kind === 'photo' ? 'تتصغر تلقائياً لـ 2000 بكسل باش الموقع يقعد خفيف.' : f.kind === 'lines' ? 'ارفع صورة خريطة المدينة (شوارع)، وتتحول لخطوط ذهبية.' : 'يتصغر تلقائياً.';
    return h('div', { class: 'field' }, h('label', { text: f.label }),
      h('div', { class: 'up' }, prev, h('div', { class: 'up__info' }, status, input, h('small', { text: hint }))));
  }

  function locationField(f, row) {
    const svg = s('svg', { viewBox: '0 0 680 600', role: 'img', 'aria-label': 'اضغط على الخريطة لتحديد مكان المدينة' });
    svg.append(s('path', { class: 'land', d: 'M' + LIBYA.map(c => P(c).join(',')).join('L') + 'Z' }));
    (data.cities || []).filter(c => c.id !== row.id).forEach(c => {
      const [x, y] = P([c.lng, c.lat]);
      svg.append(s('circle', { class: 'other', cx: x, cy: y, r: 5 }));
      const t = s('text', { class: 'other-t', x: x + 9, y: y + 4 }); t.textContent = c.name_ar; svg.append(t);
    });
    const me = s('circle', { class: 'me', r: 8 });
    svg.append(me);
    const lat = h('input', { type: 'number', step: '0.01', dir: 'ltr', value: row.lat ?? 27 });
    const lng = h('input', { type: 'number', step: '0.01', dir: 'ltr', value: row.lng ?? 17 });
    const draw = () => { const [x, y] = P([Number(row.lng), Number(row.lat)]); me.setAttribute('cx', x); me.setAttribute('cy', y); };
    const sync = () => { row.lat = Number(lat.value); row.lng = Number(lng.value); draw(); };
    lat.oninput = sync; lng.oninput = sync;
    svg.addEventListener('click', e => {
      const pt = svg.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY;
      const { x, y } = pt.matrixTransform(svg.getScreenCTM().inverse());
      const [lo, la] = unP(x, y);
      lat.value = la; lng.value = lo; sync();
    });
    row.lat = Number(lat.value); row.lng = Number(lng.value); draw();
    return h('div', { class: 'field' }, h('label', { text: f.label }),
      h('div', { class: 'picker' }, svg,
        h('div', { class: 'form' },
          h('small', { text: 'اضغط على الخريطة في مكان المدينة، أو اكتب الإحداثيات (تلقاها في Google Maps).' }),
          h('label', {}, 'خط العرض (N)', lat), h('label', {}, 'خط الطول (E)', lng))));
  }

  $('#modalForm').addEventListener('submit', async e => {
    e.preventDefault();
    if (busy) return;
    const d = DEF[current.table], row = current.row;
    const missing = d.rows.flat().filter(f => f.required && (row[f.name] === undefined || row[f.name] === '' || row[f.name] === null));
    const err = $('#modalErr');
    if (missing.length) { err.textContent = 'عبّي: ' + missing.map(f => f.label).join('، '); err.hidden = false; return; }
    $('#modalSave').disabled = true;
    try {
      await api('save', { table: current.table, row });
      $('#modal').close();
      await reload();
      toast('تم الحفظ ✓ وتحدّث الموقع');
    } catch (ex) {
      err.textContent = ex.message; err.hidden = false;
    } finally {
      $('#modalSave').disabled = false;
    }
  });
  $$('[data-close]').forEach(b => b.addEventListener('click', () => $('#modal').close()));

  /* ---------- النصوص ---------- */
  function renderTexts() {
    const t = { ...(data.texts || {}) };
    const area = (k, label, dir) => h('label', {}, label, h('textarea', { dir, rows: 3, oninput: e => { t[k] = e.target.value; } }, t[k] || ''));
    $('#main').replaceChildren(
      h('div', { class: 'head' }, h('div', {}, h('h1', { text: 'النصوص' }), h('p', { text: 'جمل قصيرة تحت عناوين الأقسام.' }))),
      h('form', { class: 'panel form', onsubmit: async e => {
        e.preventDefault();
        try { await api('texts', { texts: t }); await reload(); toast('تم حفظ النصوص ✓'); } catch (ex) { toast(ex.message, true); }
      } },
        h('h3', { text: 'قسم المشاريع («أعمال على أرض الواقع»)' }),
        area('projects_note_ar', 'بالعربي'), area('projects_note_en', 'بالإنجليزي', 'ltr'),
        h('h3', { text: 'قسم الخريطة («حضورنا في ليبيا»)' }),
        area('presence_note_ar', 'بالعربي'), area('presence_note_en', 'بالإنجليزي', 'ltr'),
        h('div', {}, h('button', { class: 'btn', type: 'submit' }, 'حفظ النصوص'))
      )
    );
  }

  /* ---------- كلمة السر ---------- */
  function renderAccount() {
    $('#main').replaceChildren(
      h('div', { class: 'head' }, h('div', {}, h('h1', { text: 'تغيير كلمة السر' }), h('p', { text: 'استخدم كلمة سر قوية وما تعطيهاش لحد.' }))),
      h('form', { class: 'panel form', onsubmit: async e => {
        e.preventDefault();
        const f = e.target;
        if (f.new1.value !== f.new2.value) return toast('كلمتي السر الجديدتين مش متطابقتين', true);
        try { await api('password', { old: f.old.value, new: f.new1.value }); f.reset(); toast('تم تغيير كلمة السر ✓'); } catch (ex) { toast(ex.message, true); }
      } },
        h('label', {}, 'كلمة السر الحالية', h('input', { name: 'old', type: 'password', dir: 'ltr', required: true, autocomplete: 'current-password' })),
        h('label', {}, 'كلمة السر الجديدة (8 حروف على الأقل)', h('input', { name: 'new1', type: 'password', dir: 'ltr', required: true, minlength: 8, autocomplete: 'new-password' })),
        h('label', {}, 'أعد كلمة السر الجديدة', h('input', { name: 'new2', type: 'password', dir: 'ltr', required: true, minlength: 8, autocomplete: 'new-password' })),
        h('div', {}, h('button', { class: 'btn', type: 'submit' }, 'تغيير'))
      )
    );
  }

  /* ---------- الدخول والخروج ---------- */
  function showLogin(mode = 'login') {
    $('#appView').hidden = true;
    $('#authView').hidden = false;
    $('#loginForm').hidden = mode !== 'login';
    $('#authNeedInstall').hidden = mode !== 'install';
    $('#authNoServer').hidden = mode !== 'noserver';
  }
  async function showApp(user) {
    $('#who').textContent = user;
    $('#authView').hidden = true;
    $('#appView').hidden = false;
    await reload();
  }

  $('#loginForm').addEventListener('submit', async e => {
    e.preventDefault();
    const f = e.target, err = $('#loginErr');
    err.hidden = true;
    try {
      const r = await api('login', { username: f.username.value, password: f.password.value });
      csrf = r.csrf; f.reset();
      await showApp(r.user);
    } catch (ex) { err.textContent = ex.message; err.hidden = false; }
  });
  $('#logoutBtn').addEventListener('click', async () => {
    try { await api('logout', {}); } catch (e) { /* تجاهل */ }
    csrf = null; showLogin();
  });
  $$('#tabs button').forEach(b => b.addEventListener('click', () => { tab = b.dataset.tab; render(); scrollTo(0, 0); }));

  (async () => {
    try {
      const me = await api('me');
      if (!me.installed) return showLogin('install');
      if (!me.user) return showLogin('login');
      csrf = me.csrf;
      await showApp(me.user);
    } catch (e) {
      showLogin('noserver');
    }
  })();
})();

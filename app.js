/* My Umrah Guide — app logic. Everything is stored on the device (localStorage). */
(function () {
  'use strict';

  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
  const store = {
    get(k, d) { try { const v = localStorage.getItem('ug.' + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('ug.' + k, JSON.stringify(v)); } catch (e) {} }
  };

  function toast(msg) {
    const t = $('#toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toast._t);
    toast._t = setTimeout(() => t.classList.remove('show'), 2200);
  }

  /* Jump to an element, leaving room for the sticky header (instant: works everywhere) */
  function jumpTo(el, center) {
    if (!el) return;
    const head = $('.topbar').offsetHeight + 8;
    const r = el.getBoundingClientRect();
    const top = center ? r.top + window.scrollY - (window.innerHeight - r.height) / 2 : r.top + window.scrollY - head;
    window.scrollTo({ top: Math.max(0, top) });
  }

  /* ---------------- Tabs (bottom nav) ---------------- */
  const onShow = {}; // per-tab hooks, filled in below
  function showTab(name, opts = {}) {
    $$('.screen').forEach(s => s.classList.toggle('active', s.id === 'screen-' + name));
    $$('.nav button').forEach(b => b.classList.toggle('on', b.dataset.tab === name));
    const scr = $('#screen-' + name);
    $('#title').textContent = scr ? scr.dataset.title : '';
    store.set('tab', name);
    if (!opts.keepScroll) window.scrollTo({ top: 0 });
    if (name === 'counter') wake.apply();
    else wake.release();
    if (onShow[name]) onShow[name]();
  }
  $$('.nav button').forEach(b => b.addEventListener('click', () => showTab(b.dataset.tab)));

  /* ---------------- Steps ---------------- */
  function showStep(n) {
    n = String(n);
    $$('.seg button').forEach(b => b.classList.toggle('on', b.dataset.step === n));
    $$('.step-panel').forEach(p => p.classList.toggle('on', p.dataset.panel === n));
    store.set('step', n);
    window.scrollTo({ top: 0 });
  }
  $$('.seg button').forEach(b => b.addEventListener('click', () => showStep(b.dataset.step)));
  $$('[data-next]').forEach(b => b.addEventListener('click', () => showStep(b.dataset.next)));
  $$('[data-reset-steps]').forEach(b => b.addEventListener('click', () => showStep(1)));

  /* Cross-links: data-goto="tab" + optional data-mode / data-dua / data-open / data-step-go */
  document.addEventListener('click', e => {
    const a = e.target.closest('[data-goto]');
    if (!a) return;
    e.preventDefault();
    const tab = a.dataset.goto;
    showTab(tab);
    if (a.dataset.mode) counter.setMode(a.dataset.mode);
    if (a.dataset.stepGo) showStep(a.dataset.stepGo);
    if (a.dataset.dua) {
      const el = document.getElementById('dua-' + a.dataset.dua);
      if (el) setTimeout(() => jumpTo(el, true), 30);
    }
    if (a.dataset.open) {
      const d = document.getElementById('more-' + a.dataset.open);
      if (d) { d.open = true; setTimeout(() => jumpTo(d), 30); }
    }
  });

  /* ---------------- Counter ---------------- */
  const CIRC = 2 * Math.PI * 52;
  const counter = {
    mode: store.get('mode', 'tawaf'),
    counts: store.get('counts', { tawaf: 0, sai: 0 }),

    setMode(m) {
      this.mode = m;
      store.set('mode', m);
      $$('.mode button').forEach(b => b.classList.toggle('on', b.dataset.mode === m));
      this.render();
    },
    add() {
      const c = this.counts[this.mode];
      if (c >= 7) return;
      this.counts[this.mode] = c + 1;
      this.save();
      if (navigator.vibrate) navigator.vibrate(this.counts[this.mode] === 7 ? [80, 60, 80, 60, 160] : 60);
      this.render();
    },
    undo() {
      if (this.counts[this.mode] > 0) { this.counts[this.mode]--; this.save(); this.render(); toast('Undone'); }
    },
    reset() {
      const label = this.mode === 'tawaf' ? 'Tawaf' : "Sa'i";
      if (this.counts[this.mode] === 0) return;
      if (confirm('Reset the ' + label + ' count to 0?')) { this.counts[this.mode] = 0; this.save(); this.render(); }
    },
    save() { store.set('counts', this.counts); },

    render() {
      const m = this.mode, c = this.counts[m];
      $('#countBig').textContent = c;
      $('#countOf').textContent = m === 'tawaf' ? 'of 7 rounds done' : 'of 7 walks done';
      $('#ringBar').setAttribute('stroke-dashoffset', String(CIRC * (1 - c / 7)));
      const btn = $('#tapBtn');
      const next = c + 1;
      const dir = $('#direction'), hint = $('#hint');

      if (m === 'tawaf') {
        btn.textContent = c >= 7 ? 'Tawaf complete' : 'Round ' + next + ' done';
        dir.textContent = c >= 7 ? '' : 'Now on round ' + next;
        if (c >= 7) hint.textContent = '';
        else if (next <= 3) hint.textContent = 'Kaaba on your left. Men: walk briskly if there\'s space (rounds 1–3). Tap when you reach the green light again.';
        else hint.textContent = 'Kaaba on your left. Walk normally. Tap when you reach the Black Stone green light again.';
      } else {
        btn.textContent = c >= 7 ? "Sa'i complete" : 'Walk ' + next + ' done';
        if (c >= 7) { dir.textContent = ''; hint.textContent = ''; }
        else {
          const fromSafa = next % 2 === 1;
          dir.textContent = 'Walk ' + next + ': ' + (fromSafa ? 'Safa → Marwah' : 'Marwah → Safa');
          hint.textContent = (next === 7 ? 'Last one! You will finish at Marwah. ' : '') +
            'Men: jog lightly between the green lights. Tap when you arrive at ' + (fromSafa ? 'Marwah' : 'Safa') + ' and have made du\'a.';
        }
      }
      btn.disabled = c >= 7;
      $('#doneTawaf').classList.toggle('show', m === 'tawaf' && c >= 7);
      $('#doneSai').classList.toggle('show', m === 'sai' && c >= 7);
    }
  };
  $$('.mode button').forEach(b => b.addEventListener('click', () => counter.setMode(b.dataset.mode)));
  $('#tapBtn').addEventListener('click', () => counter.add());
  $('#undoBtn').addEventListener('click', () => counter.undo());
  $('#resetBtn').addEventListener('click', () => counter.reset());
  $$('[data-mode-switch]').forEach(b => b.addEventListener('click', () => { counter.setMode(b.dataset.modeSwitch); window.scrollTo({ top: 0, behavior: 'smooth' }); }));

  /* Keep screen awake while on the counter (if the browser supports it) */
  const wake = {
    lock: null,
    wanted: store.get('wake', true),
    async apply() {
      if (!this.wanted || !('wakeLock' in navigator) || this.lock) return;
      try { this.lock = await navigator.wakeLock.request('screen'); this.lock.addEventListener('release', () => { this.lock = null; }); } catch (e) {}
    },
    release() { if (this.lock) { this.lock.release(); this.lock = null; } }
  };
  const wakeToggle = $('#wakeToggle');
  if (!('wakeLock' in navigator)) wakeToggle.closest('.toggle-line').style.display = 'none';
  wakeToggle.checked = wake.wanted;
  wakeToggle.addEventListener('change', () => {
    wake.wanted = wakeToggle.checked; store.set('wake', wake.wanted);
    if (wake.wanted) wake.apply(); else wake.release();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && store.get('tab') === 'counter') wake.apply();
  });

  /* ---------------- Checklists ---------------- */
  const CHECKLISTS = [
    { id: 'prep', title: 'Before you go', items: [
      'Check your travel agency has a valid MOTAC Umrah licence',
      'Passport valid for 6+ months from arrival',
      'Name spelled the same on passport, ticket, visa and vaccine certificate',
      'Visa approved (check the latest rules just before booking and flying)',
      'Nusuk app installed and visa linked',
      'Umrah permit booked in Nusuk',
      'Rawdah permit booked in Nusuk (book weeks ahead)',
      'Meningitis ACWY vaccine (at least 10 days before arrival) + official certificate',
      'Flu / pneumonia vaccine (recommended)',
      'Doctor\'s letter for your regular medicines',
      'Debts settled, will written, asked family for forgiveness',
      'Walking 3–5 km a day to build stamina'
    ]},
    { id: 'docs', title: 'Documents & money', items: [
      'Passport + 2 passport photos (white background)',
      '2 printed copies of all documents',
      'Offline copies on phone: visa, permits, vaccine book, insurance, tickets, hotels',
      'Saudi Riyal cash in small notes (5, 10, 50)',
      'Debit / multi-currency card, phone tap-to-pay set up'
    ]},
    { id: 'men', title: 'Men', items: [
      '2 sets of Ihram (2 white unstitched sheets each)',
      'Ihram belt / money belt',
      'Open sandals (worn in already)',
      'Normal modest clothes for after Umrah',
      'Ihram in cabin bag if flying straight to Jeddah'
    ]},
    { id: 'women', title: 'Women', items: [
      'Loose, modest, non-see-through clothes',
      'Easy-to-wear hijabs / telekung tops',
      'Arm sleeves (handsocks)',
      '4–5 pairs of thick socks + non-slip socks',
      'Comfortable walking shoes'
    ]},
    { id: 'kit', title: 'Toiletries, health & gadgets', items: [
      'Unscented soap, shampoo, lip balm, moisturiser, wet wipes',
      'Plain Vaseline (stops thighs rubbing)',
      'Small scissors for hair, in CHECKED luggage + nail clippers',
      'Drawstring bag for shoes',
      'Travel bidet bottle + tissues',
      'ORS, paracetamol, lozenges, allergy tablets, blister plasters, masks',
      'Your regular medicines in original boxes',
      'Power bank + phone lanyard / crossbody pouch',
      'Saudi eSIM or roaming plan',
      'Universal plug adapter (backup)',
      'Finger counter or Tawaf ring (or use this app)'
    ]}
  ];
  const checked = store.get('checks', {});
  function renderChecklists() {
    const wrap = $('#checklists');
    wrap.innerHTML = '';
    CHECKLISTS.forEach(g => {
      const card = document.createElement('div');
      card.className = 'card check-group';
      const done = g.items.filter((_, i) => checked[g.id + i]).length;
      card.innerHTML = '<h3 style="margin-top:0">' + g.title + ' <span>' + done + '/' + g.items.length + '</span></h3>';
      const ul = document.createElement('ul');
      ul.className = 'check';
      g.items.forEach((txt, i) => {
        const key = g.id + i;
        const li = document.createElement('li');
        li.innerHTML = '<label><input type="checkbox"' + (checked[key] ? ' checked' : '') + '><span></span></label>';
        li.querySelector('span').textContent = txt;
        li.querySelector('input').addEventListener('change', ev => {
          if (ev.target.checked) checked[key] = true; else delete checked[key];
          store.set('checks', checked);
          const n = g.items.filter((_, j) => checked[g.id + j]).length;
          card.querySelector('h3 span').textContent = n + '/' + g.items.length;
        });
        ul.appendChild(li);
      });
      card.appendChild(ul);
      wrap.appendChild(card);
    });
  }
  renderChecklists();
  $('#clearChecks').addEventListener('click', () => {
    if (!confirm('Untick every item?')) return;
    Object.keys(checked).forEach(k => delete checked[k]);
    store.set('checks', checked);
    renderChecklists();
  });

  /* ---------------- Notes ---------------- */
  const notes = $('#notes');
  notes.value = store.get('notes', '');
  let notesT;
  notes.addEventListener('input', () => {
    clearTimeout(notesT);
    notesT = setTimeout(() => { store.set('notes', notes.value); toast('Notes saved'); }, 600);
  });

  /* ---------------- Glossary ---------------- */
  const GLOSSARY = [
    ['The main parts of Umrah', [
      ['Ihram', 'The special state you enter for Umrah, with its own clothes and rules'],
      ['Niyyah', 'Intention: deciding in your heart (and saying) that you are doing Umrah'],
      ['Miqat', 'The boundary around Makkah you must not cross without Ihram'],
      ['Talbiyah', 'The "Labbayk Allahumma labbayk" chant'],
      ['Tawaf', 'Walking 7 rounds around the Kaaba'],
      ["Sa'i", 'Walking 7 times between Safa and Marwah'],
      ['Halq / Taqsir', 'Shaving the head / trimming the hair'],
      ['Tahallul', 'Leaving Ihram by cutting your hair'],
      ['Ishtirat', 'An optional condition in your intention that lets you leave Ihram if illness or a delay stops you']
    ]],
    ['Rules and rulings', [
      ['Rukun', "Must-do part. Umrah isn't complete without it."],
      ['Wajib', 'Required part. Missing it means a penalty, but Umrah still counts.'],
      ['Dam', 'Penalty: paying for a goat or sheep to be slaughtered, or fasting'],
      ['Sunnah / Sunat', "Recommended. You're rewarded for doing it, and it's not a sin to skip it."],
      ['Makruh', 'Disliked, best avoided'],
      ["Shafi'i", 'The school of Islamic law followed in Malaysia'],
      ['Halal', 'Lawful, allowed']
    ]],
    ['Cleanliness and prayer', [
      ['Wudhu', 'Washing before prayer (needed for Tawaf)'],
      ['Ghusl', 'Full-body ritual shower'],
      ["Rak'ah", 'One unit of prayer. "Pray 2 rak\'ah" means a short 2-unit prayer.'],
      ["Du'a", 'Your own personal prayer to Allah, in any language'],
      ['Dhikr', 'Short phrases remembering Allah, e.g. SubhanAllah, Allahu Akbar'],
      ['Qiblah', 'The direction of the Kaaba'],
      ['Aurat', 'Parts of the body that must be covered'],
      ['Mahram', "A close male relative a woman can't marry (father, brother, son), or her husband"]
    ]],
    ['Places', [
      ['Masjid al-Haram / Haram', 'The Grand Mosque in Makkah, with the Kaaba in the middle'],
      ['Kaaba', 'The black cube-shaped building Muslims face when praying'],
      ['Mataf', 'The open floor around the Kaaba where Tawaf is done'],
      ['Hajar al-Aswad', 'The Black Stone, where each round of Tawaf starts and ends (look for the green light)'],
      ['Rukn al-Yamani', 'The Yemeni corner, the corner just before the Black Stone'],
      ['Hijr Ismail', 'The low curved wall next to the Kaaba. Walk outside it.'],
      ['Shazarwan', 'The sloping marble base along the bottom of the Kaaba'],
      ['Maqam Ibrahim', 'The small gold-and-glass structure near the Kaaba. Pray your 2 units behind it.'],
      ['Safa and Marwah', "The two small hills at each end of the Sa'i corridor"],
      ["Mas'a", 'The long corridor between Safa and Marwah'],
      ['Zamzam', 'Blessed water from the well in Makkah, free from taps all over the mosque'],
      ["Tan'im / Masjid Aisha", 'The nearest Miqat to Makkah, used for a second Umrah'],
      ['Bir Ali', 'The Miqat for people coming from Madinah'],
      ['Masjid an-Nabawi', "The Prophet's Mosque in Madinah"],
      ['Rawdah', 'A special small area inside it. You need a Nusuk booking to pray there.']
    ]],
    ['Men-only actions', [
      ["Izar / Rida'", 'The lower and upper white Ihram sheets'],
      ["Idtiba'", 'Leaving the right shoulder bare (only during Tawaf)'],
      ['Ramal', 'Walking briskly in rounds 1–3 of Tawaf'],
      ['Harwalah', "Jogging between the green lights during Sa'i"]
    ]],
    ['Travel and other', [
      ['Nusuk', 'The official Saudi app for visas and permits'],
      ['MOTAC', 'The Malaysian ministry that licenses Umrah agencies'],
      ['Mutawwif', 'Your Umrah group guide'],
      ['Ziarah', 'Visiting holy and historic places'],
      ['Adab', 'Good manners'],
      ['ﷺ', '"Sallallahu \'alaihi wasallam", peace and blessings be upon him (said after the Prophet\'s name)']
    ]]
  ];
  function renderGlossary(q) {
    q = (q || '').trim().toLowerCase();
    const dl = $('#glossList');
    dl.innerHTML = '';
    let any = false;
    GLOSSARY.forEach(([group, items]) => {
      const hits = items.filter(([t, d]) => !q || t.toLowerCase().includes(q) || d.toLowerCase().includes(q));
      if (!hits.length) return;
      any = true;
      const g = document.createElement('div'); g.className = 'grp'; g.textContent = group; dl.appendChild(g);
      hits.forEach(([t, d]) => {
        const dt = document.createElement('dt'); dt.textContent = t;
        const dd = document.createElement('dd'); dd.textContent = d;
        dl.append(dt, dd);
      });
    });
    if (!any) { const p = document.createElement('p'); p.className = 'muted'; p.textContent = 'No match.'; dl.appendChild(p); }
  }
  renderGlossary('');
  $('#glossSearch').addEventListener('input', e => renderGlossary(e.target.value));

  /* ---------------- Settings: theme & text size ---------------- */
  const root = document.documentElement;
  const mq = matchMedia('(prefers-color-scheme: dark)');
  function applyTheme(t) {
    try { localStorage.setItem('ug.theme', t); } catch (e) {}
    const dark = t === 'dark' || (t === 'auto' && mq.matches);
    root.dataset.theme = dark ? 'dark' : 'light';
    $('meta[name="theme-color"]').setAttribute('content', dark ? '#16382d' : '#1d5c47');
    $$('#themePill button').forEach(b => b.classList.toggle('on', b.dataset.theme === t));
  }
  const curTheme = () => { try { return localStorage.getItem('ug.theme') || 'auto'; } catch (e) { return 'auto'; } };
  $$('#themePill button').forEach(b => b.addEventListener('click', () => applyTheme(b.dataset.theme)));
  mq.addEventListener && mq.addEventListener('change', () => { if (curTheme() === 'auto') applyTheme('auto'); });
  applyTheme(curTheme());

  const SCALES = [0.9, 1, 1.15, 1.3];
  function applyScale(s) {
    s = Math.min(1.3, Math.max(0.9, Number(s) || 1));
    root.style.setProperty('--scale', String(s));
    try { localStorage.setItem('ug.scale', String(s)); } catch (e) {}
    $$('#sizePill button').forEach(b => b.classList.toggle('on', Number(b.dataset.scale) === s));
  }
  const curScale = () => { try { return Number(localStorage.getItem('ug.scale')) || 1; } catch (e) { return 1; } };
  $$('#sizePill button').forEach(b => b.addEventListener('click', () => applyScale(b.dataset.scale)));
  $('#textBigger').addEventListener('click', () => { const i = SCALES.indexOf(curScale()); applyScale(SCALES[Math.min(SCALES.length - 1, (i < 0 ? 1 : i) + 1)]); });
  $('#textSmaller').addEventListener('click', () => { const i = SCALES.indexOf(curScale()); applyScale(SCALES[Math.max(0, (i < 0 ? 1 : i) - 1)]); });
  applyScale(curScale());

  /* ---------------- Install (PWA) ---------------- */
  const isStandalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  let deferredPrompt = null;
  const tip = $('#installTip'), tipText = $('#installText'), installBtn = $('#installBtn');
  if (!isStandalone) {
    tip.classList.add('show');
    tipText.innerHTML = isIOS
      ? 'In <strong>Safari</strong>, tap the <strong>Share</strong> button, then <strong>Add to Home Screen</strong>.'
      : 'In <strong>Chrome</strong>, tap <strong>⋮</strong> then <strong>Install app</strong> (or <strong>Add to Home screen</strong>).';
  }
  window.addEventListener('beforeinstallprompt', e => {
    e.preventDefault();
    deferredPrompt = e;
    installBtn.style.display = 'block';
  });
  installBtn.addEventListener('click', async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    await deferredPrompt.userChoice;
    deferredPrompt = null;
    installBtn.style.display = 'none';
  });
  window.addEventListener('appinstalled', () => { tip.classList.remove('show'); toast('Installed. You can use it offline.'); });

  /* ---------------- Offline (service worker) ---------------- */
  const offlineState = $('#offlineState');
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('sw.js').then(reg => {
      reg.addEventListener('updatefound', () => {
        const nw = reg.installing;
        nw && nw.addEventListener('statechange', () => {
          if (nw.state === 'installed' && navigator.serviceWorker.controller) toast('Guide updated. Reopen the app to see changes.');
        });
      });
    }).catch(() => { offlineState.textContent = 'Not available'; });
    navigator.serviceWorker.ready.then(() => { offlineState.textContent = '✅ Yes, works offline'; });
  } else {
    offlineState.textContent = 'Not supported in this browser';
  }

  /* ---------------- Gate guides (data in gates.js) ---------------- */
  (function renderGates() {
    const G = window.GATES;
    if (!G) return;
    const been = store.get('gates', {});
    $$('[data-gates]').forEach(wrap => {
      const city = wrap.dataset.gates;
      wrap.innerHTML = '';
      const intro = document.createElement('p');
      intro.className = 'muted';
      intro.textContent = 'Tick the places you have been to. ' + G.credit;
      wrap.append(intro);
      (G[city] || []).forEach((sec, si) => {
        const h = document.createElement('div'); h.className = 'gate-sec'; h.textContent = sec.section;
        wrap.append(h);
        sec.items.forEach((it, ii) => {
          const key = city + ':' + si + ':' + ii;
          const lab = document.createElement('label'); lab.className = 'gate';
          const cb = document.createElement('input'); cb.type = 'checkbox'; cb.checked = !!been[key];
          cb.addEventListener('change', () => { if (cb.checked) been[key] = true; else delete been[key]; store.set('gates', been); });
          const body = document.createElement('div');
          const g = document.createElement('div'); g.className = 'g'; g.textContent = it.gate;
          const n = document.createElement('div'); n.className = 'n'; n.textContent = it.name;
          body.append(g, n);
          (it.notes || []).forEach(t => { const p = document.createElement('div'); p.className = 'note'; p.textContent = t; body.append(p); });
          if (it.warn) { const w = document.createElement('div'); w.className = 'note warn-t'; w.textContent = '⚠️ ' + it.warn; body.append(w); }
          if (it.ok) { const o = document.createElement('div'); o.className = 'note ok-t'; o.textContent = '✓ ' + it.ok; body.append(o); }
          lab.append(cb, body);
          wrap.append(lab);
        });
      });
    });
  })();

  /* ---------------- My Trip (stored only on this device) ---------------- */
  const trip = (function () {
    const view = $('#tripView'), edit = $('#tripEdit'), fileIn = $('#tripFile');
    let data = store.get('trip', null);

    const pad = n => String(n).padStart(2, '0');
    const todayStr = () => { const d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
    const parse = s => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || ''); return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null; };
    const fmt = (s, o) => { const d = parse(s); return d ? d.toLocaleDateString('en-GB', o) : ''; };
    const addDays = (s, n) => { const d = parse(s) || new Date(); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
    const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
    const btn = (label, cls, fn) => { const b = el('button', cls, label); b.type = 'button'; b.addEventListener('click', fn); return b; };

    function clean(obj) {
      // Accept only the fields we know, as plain strings (protects against odd files)
      if (!obj || typeof obj !== 'object' || !Array.isArray(obj.days)) throw new Error('Not a trip file');
      const str = v => (typeof v === 'string' ? v : '').slice(0, 4000);
      return {
        title: str(obj.title) || 'My Umrah trip',
        contacts: str(obj.contacts), hotels: str(obj.hotels), flights: str(obj.flights), notes: str(obj.notes),
        days: obj.days.slice(0, 60).map(d => ({ date: /^\d{4}-\d{2}-\d{2}$/.test(d && d.date) ? d.date : '', label: str(d && d.label), place: str(d && d.place), plan: str(d && d.plan) }))
      };
    }
    function save(d) { data = d; store.set('trip', d); renderView(); renderToday(); }

    function dayLabel(d, i) { return d.label || String(i + 1); }

    /* ----- View ----- */
    function renderView() {
      view.innerHTML = '';
      view.hidden = false; edit.hidden = true;
      if (!data) {
        const c = el('div', 'card');
        c.append(el('h2', null, 'Add your trip plan'));
        c.append(el('p', null, 'Type in your dates, hotels, flights and the day-by-day plan from your travel agency. You will see what is planned for today at the top of the Steps screen.'));
        const b = el('div', 'btns');
        b.append(btn('Create my trip', 'primary', () => openEdit(null)), btn('Load a trip file', '', () => fileIn.click()));
        c.append(b);
        view.append(c);
        return;
      }
      const head = el('div', 'trip-head');
      head.append(el('h2', null, data.title));
      const first = data.days.find(d => d.date), last = [...data.days].reverse().find(d => d.date);
      if (first && last) head.append(el('p', 'muted', fmt(first.date, { day: 'numeric', month: 'short', year: 'numeric' }) + ' – ' + fmt(last.date, { day: 'numeric', month: 'short', year: 'numeric' })));
      view.append(head);

      [['📞 Contacts', data.contacts], ['🏨 Hotels', data.hotels], ['✈️ Flights', data.flights], ['📌 Notes', data.notes]].forEach(([t, v]) => {
        if (!v || !v.trim()) return;
        const d = el('details', 'card');
        const s = el('summary'); s.textContent = t; d.append(s);
        const inner = el('div', 'inner info', v); d.append(inner);
        view.append(d);
      });

      const today = todayStr();
      data.days.forEach((d, i) => {
        const c = el('div', 'card day');
        if (d.date === today) { c.classList.add('today'); c.id = 'tripToday'; }
        else if (d.date && d.date < today) c.classList.add('past');
        const dn = el('div', 'dn'); dn.append(el('span', null, 'Day'), el('b', null, dayLabel(d, i)));
        const dd = el('div', 'dd');
        dd.append(el('div', 'meta', fmt(d.date, { weekday: 'short', day: 'numeric', month: 'short' }) || 'No date'));
        if (d.place) dd.append(el('div', 'place', d.place));
        if (d.plan) dd.append(el('div', 'plan', d.plan));
        c.append(dn, dd);
        view.append(c);
      });

      const b = el('div', 'btns');
      b.append(
        btn('Edit', 'primary', () => openEdit(data)),
        btn('Save a backup file', '', exportFile),
        btn('Load a trip file', '', () => fileIn.click()),
        btn('Delete trip', 'danger', () => { if (confirm('Delete your trip plan from this phone? Save a backup file first if you want to keep it.')) { data = null; store.set('trip', null); renderView(); renderToday(); } })
      );
      view.append(b);
    }

    /* ----- Edit ----- */
    function openEdit(src) {
      const d = src ? JSON.parse(JSON.stringify(src)) : { title: 'My Umrah trip', contacts: '', hotels: '', flights: '', notes: '', days: [{ date: todayStr(), label: '', place: '', plan: '' }] };
      view.hidden = true; edit.hidden = false; edit.innerHTML = '';
      const card = el('div', 'card');
      const field = (label, key, multi, ph) => {
        const f = el('div', 'field');
        const l = el('label', null, label);
        const inp = multi ? el('textarea') : el('input');
        if (!multi) inp.type = 'text';
        inp.value = d[key] || ''; inp.placeholder = ph || '';
        inp.addEventListener('input', () => { d[key] = inp.value; });
        f.append(l, inp); return f;
      };
      card.append(el('h2', null, 'Edit my trip'),
        field('Trip name', 'title', false, 'e.g. Umrah Dec 2026'),
        field('Contacts', 'contacts', true, 'Agency phone, mutawwif name and phone, family…'),
        field('Hotels', 'hotels', true, 'Makkah: …\nMadinah: …'),
        field('Flights', 'flights', true, 'Date, flight number, from → to, times'),
        field('Notes', 'notes', true, 'Anything else: meeting point, room numbers…'));
      edit.append(card);

      const daysWrap = el('div');
      function drawDays() {
        daysWrap.innerHTML = '';
        daysWrap.append(el('h3', null, 'Day by day'));
        d.days.forEach((day, i) => {
          const c = el('div', 'card edit-day');
          const r = el('div', 'row2');
          r.append(el('strong', null, 'Day ' + dayLabel(day, i)));
          const date = el('input'); date.type = 'date'; date.value = day.date; date.addEventListener('change', () => { day.date = date.value; });
          r.append(date, btn('✕', 'del', () => { if (d.days.length > 1 && confirm('Remove this day?')) { d.days.splice(i, 1); drawDays(); } }));
          const place = el('input'); place.type = 'text'; place.placeholder = 'Where (e.g. Makkah)'; place.value = day.place; place.addEventListener('input', () => { day.place = place.value; });
          const plan = el('textarea'); plan.placeholder = 'What is planned'; plan.value = day.plan; plan.addEventListener('input', () => { day.plan = plan.value; });
          c.append(r, place, plan);
          daysWrap.append(c);
        });
        const addB = el('div', 'btns');
        addB.append(btn('+ Add a day', '', () => {
          const prev = d.days[d.days.length - 1];
          const lbl = prev && /^\d+$/.test(prev.label) ? String(+prev.label + 1) : '';
          d.days.push({ date: prev && prev.date ? addDays(prev.date, 1) : todayStr(), label: lbl, place: prev ? prev.place : '', plan: '' });
          drawDays();
          jumpTo(daysWrap.lastElementChild.previousElementSibling, true);
        }));
        daysWrap.append(addB);
      }
      drawDays();
      edit.append(daysWrap);

      const b = el('div', 'btns');
      b.append(btn('Save', 'primary', () => { save(clean(d)); toast('Trip saved on this phone'); window.scrollTo({ top: 0 }); }),
               btn('Cancel', '', () => { renderView(); window.scrollTo({ top: 0 }); }));
      edit.append(b);
      window.scrollTo({ top: 0 });
    }

    /* ----- Import / export ----- */
    function exportFile() {
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'my-umrah-trip.json';
      document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    }
    fileIn.addEventListener('change', async () => {
      const f = fileIn.files && fileIn.files[0];
      fileIn.value = '';
      if (!f) return;
      try {
        const obj = clean(JSON.parse(await f.text()));
        if (data && !confirm('Replace your current trip with the one in this file?')) return;
        save(obj);
        toast('Trip loaded');
      } catch (e) { alert('Sorry, that file is not a trip file from this app.'); }
    });

    /* ----- "Today" card on the Steps screen ----- */
    function renderToday() {
      const card = $('#todayCard');
      const t = todayStr();
      const i = data ? data.days.findIndex(d => d.date === t) : -1;
      if (i < 0) { card.hidden = true; return; }
      const d = data.days[i];
      card.innerHTML = '';
      card.append(el('div', 'k', 'Today · Day ' + dayLabel(d, i) + (d.place ? ' · ' + d.place : '')));
      const plan = d.plan || '';
      card.append(el('div', 'p', plan.length > 160 ? plan.slice(0, 157) + '…' : plan));
      card.hidden = false;
    }

    onShow.trip = () => {
      if (edit.hidden) renderView();
      const t = $('#tripToday');
      if (t) setTimeout(() => jumpTo(t, true), 30);
    };
    renderView();
    renderToday();
    return { renderToday };
  })();
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') trip.renderToday(); });

  /* ---------------- Restore last position ---------------- */
  counter.setMode(counter.mode);
  showStep(store.get('step', '1'));
  showTab(store.get('tab', 'steps'));
})();

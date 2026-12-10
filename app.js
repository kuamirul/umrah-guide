/* My Umrah Guide — app logic. Everything is stored on the device (localStorage).
   Text shown by this script comes in pairs: L('English', 'Bahasa Melayu'). */
(function () {
  'use strict';

  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
  const store = {
    get(k, d) { try { const v = localStorage.getItem('ug.' + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('ug.' + k, JSON.stringify(v)); } catch (e) {} }
  };
  const root = document.documentElement;

  /* ---------------- Language ---------------- */
  let lang = root.dataset.lang === 'ms' ? 'ms' : 'en';
  const L = (en, ms) => (lang === 'ms' ? ms : en);
  const rerender = []; // functions to call when the language changes

  function setLang(l) {
    lang = l === 'ms' ? 'ms' : 'en';
    root.dataset.lang = lang;
    root.lang = lang;
    try { localStorage.setItem('ug.lang', lang); } catch (e) {}
    $$('[data-ph-ms]').forEach(el => {
      if (!el.dataset.phEn) el.dataset.phEn = el.placeholder;
      el.placeholder = lang === 'ms' ? el.dataset.phMs : el.dataset.phEn;
    });
    $$('#langPill button').forEach(b => b.classList.toggle('on', b.dataset.lang === lang));
    rerender.forEach(fn => fn());
  }
  $('#langBtn').addEventListener('click', () => { setLang(lang === 'ms' ? 'en' : 'ms'); toast(L('English', 'Bahasa Melayu')); });
  $$('#langPill button').forEach(b => b.addEventListener('click', () => setLang(b.dataset.lang)));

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
  let currentTab = 'steps';
  function setTitle() {
    const scr = $('#screen-' + currentTab);
    $('#title').textContent = scr ? (lang === 'ms' && scr.dataset.titleMs ? scr.dataset.titleMs : scr.dataset.title) : '';
  }
  rerender.push(setTitle);
  function showTab(name, opts = {}) {
    currentTab = name;
    $$('.screen').forEach(s => s.classList.toggle('active', s.id === 'screen-' + name));
    $$('.nav button').forEach(b => b.classList.toggle('on', b.dataset.tab === name));
    setTitle();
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
    showTab(a.dataset.goto);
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
      if (this.counts[this.mode] > 0) { this.counts[this.mode]--; this.save(); this.render(); toast(L('Undone', 'Dibatalkan')); }
    },
    reset() {
      if (this.counts[this.mode] === 0) return;
      const q = this.mode === 'tawaf'
        ? L('Reset the Tawaf count to 0?', 'Set semula kiraan tawaf kepada 0?')
        : L("Reset the Sa'i count to 0?", 'Set semula kiraan saie kepada 0?');
      if (confirm(q)) { this.counts[this.mode] = 0; this.save(); this.render(); }
    },
    save() { store.set('counts', this.counts); },

    render() {
      const m = this.mode, c = this.counts[m];
      $('#countBig').textContent = c;
      $('#countOf').textContent = m === 'tawaf' ? L('of 7 rounds done', 'daripada 7 pusingan') : L('of 7 walks done', 'daripada 7 kali');
      $('#ringBar').setAttribute('stroke-dashoffset', String(CIRC * (1 - c / 7)));
      const btn = $('#tapBtn');
      const next = c + 1;
      const dir = $('#direction'), hint = $('#hint');

      if (m === 'tawaf') {
        btn.textContent = c >= 7 ? L('Tawaf complete', 'Tawaf selesai') : L('Round ' + next + ' done', 'Pusingan ' + next + ' selesai');
        dir.textContent = c >= 7 ? '' : L('Now on round ' + next, 'Sekarang pusingan ke-' + next);
        if (c >= 7) hint.textContent = '';
        else if (next <= 3) hint.textContent = L("Kaaba on your left. Men: walk briskly if there's space (rounds 1–3). Tap when you reach the green light again.",
                                                  'Kaabah di sebelah kiri. Lelaki: berjalan cepat jika ada ruang (pusingan 1–3). Tekan apabila sampai semula ke lampu hijau.');
        else hint.textContent = L('Kaaba on your left. Walk normally. Tap when you reach the Black Stone green light again.',
                                  'Kaabah di sebelah kiri. Berjalan biasa. Tekan apabila sampai semula ke lampu hijau Hajar Aswad.');
      } else {
        btn.textContent = c >= 7 ? L("Sa'i complete", 'Saie selesai') : L('Walk ' + next + ' done', 'Kali ke-' + next + ' selesai');
        if (c >= 7) { dir.textContent = ''; hint.textContent = ''; }
        else {
          const fromSafa = next % 2 === 1;
          const route = fromSafa ? 'Safa → Marwah' : 'Marwah → Safa';
          const to = fromSafa ? 'Marwah' : 'Safa';
          dir.textContent = L('Walk ' + next + ': ', 'Kali ke-' + next + ': ') + route;
          hint.textContent = (next === 7 ? L('Last one! You will finish at Marwah. ', 'Yang terakhir! Anda akan tamat di Marwah. ') : '') +
            L('Men: jog lightly between the green lights. Tap when you arrive at ' + to + " and have made du'a.",
              'Lelaki: berlari-lari anak antara lampu hijau. Tekan apabila sampai di ' + to + ' dan selesai berdoa.');
        }
      }
      btn.disabled = c >= 7;
      $('#doneTawaf').classList.toggle('show', m === 'tawaf' && c >= 7);
      $('#doneSai').classList.toggle('show', m === 'sai' && c >= 7);
    }
  };
  rerender.push(() => counter.render());
  $$('.mode button').forEach(b => b.addEventListener('click', () => counter.setMode(b.dataset.mode)));
  $('#tapBtn').addEventListener('click', () => counter.add());
  $('#undoBtn').addEventListener('click', () => counter.undo());
  $('#resetBtn').addEventListener('click', () => counter.reset());
  $$('[data-mode-switch]').forEach(b => b.addEventListener('click', () => { counter.setMode(b.dataset.modeSwitch); window.scrollTo({ top: 0 }); }));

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

  /* ---------------- Checklists: [English, Melayu] ---------------- */
  const CHECKLISTS = [
    { id: 'prep', title: ['Before you go', 'Sebelum berlepas'], items: [
      ['Check your travel agency has a valid MOTAC Umrah licence', 'Pastikan agensi mempunyai lesen umrah MOTAC yang sah'],
      ['Passport valid for 6+ months from arrival', 'Pasport sah lebih 6 bulan dari tarikh tiba'],
      ['Name spelled the same on passport, ticket, visa and vaccine certificate', 'Ejaan nama sama pada pasport, tiket, visa dan sijil vaksin'],
      ['Visa approved (check the latest rules just before booking and flying)', 'Visa diluluskan (semak peraturan terkini sebelum menempah dan berlepas)'],
      ['Nusuk app installed and visa linked', 'Aplikasi Nusuk dipasang dan visa dipautkan'],
      ['Umrah permit booked in Nusuk', 'Permit umrah ditempah dalam Nusuk'],
      ['Rawdah permit booked in Nusuk (book weeks ahead)', 'Permit Raudhah ditempah dalam Nusuk (tempah beberapa minggu awal)'],
      ['Meningitis ACWY vaccine (at least 10 days before arrival) + official certificate', 'Vaksin meningitis ACWY (sekurang-kurangnya 10 hari sebelum tiba) + sijil rasmi'],
      ['Flu / pneumonia vaccine (recommended)', 'Vaksin influenza / pneumokokal (digalakkan)'],
      ["Doctor's letter for your regular medicines", 'Surat doktor untuk ubat-ubatan harian'],
      ['Debts settled, will written, asked family for forgiveness', 'Hutang dijelaskan, wasiat ditulis, memohon maaf daripada keluarga'],
      ['Walking 3–5 km a day to build stamina', 'Berjalan 3–5 km sehari untuk stamina']
    ]},
    { id: 'docs', title: ['Documents & money', 'Dokumen & wang'], items: [
      ['Passport + 2 passport photos (white background)', 'Pasport + 2 keping gambar pasport (latar putih)'],
      ['2 printed copies of all documents', '2 salinan bercetak semua dokumen'],
      ['Offline copies on phone: visa, permits, vaccine book, insurance, tickets, hotels', 'Salinan dalam telefon (luar talian): visa, permit, buku vaksin, insurans, tiket, hotel'],
      ['Saudi Riyal cash in small notes (5, 10, 50)', 'Tunai Riyal Saudi dalam not kecil (5, 10, 50)'],
      ['Debit / multi-currency card, phone tap-to-pay set up', 'Kad debit / pelbagai mata wang, bayaran tap telefon disediakan']
    ]},
    { id: 'men', title: ['Men', 'Lelaki'], items: [
      ['2 sets of Ihram (2 white unstitched sheets each)', '2 set kain ihram (setiap set 2 helai kain putih tidak berjahit)'],
      ['Ihram belt / money belt', 'Tali pinggang ihram / tali pinggang duit'],
      ['Open sandals (worn in already)', 'Selipar terbuka (sudah biasa dipakai)'],
      ['Normal modest clothes for after Umrah', 'Pakaian biasa untuk selepas umrah'],
      ['Ihram in cabin bag if flying straight to Jeddah', 'Ihram dalam beg kabin jika terbang ke Jeddah']
    ]},
    { id: 'women', title: ['Women', 'Wanita'], items: [
      ['Loose, modest, non-see-through clothes', 'Pakaian longgar, menutup aurat, tidak jarang'],
      ['Easy-to-wear hijabs / telekung tops', 'Tudung sarung / telekung atas'],
      ['Arm sleeves (handsocks)', 'Sarung lengan (handsock)'],
      ['4–5 pairs of thick socks + non-slip socks', '4–5 pasang stokin tebal + stokin tidak licin'],
      ['Comfortable walking shoes', 'Kasut berjalan yang selesa']
    ]},
    { id: 'kit', title: ['Toiletries, health & gadgets', 'Kebersihan, kesihatan & gajet'], items: [
      ['Unscented soap, shampoo, lip balm, moisturiser, wet wipes', 'Sabun, syampu, pelembap bibir, losyen, tisu basah tanpa bau'],
      ['Plain Vaseline (stops thighs rubbing)', 'Vaseline biasa (elak peha melecet)'],
      ['Small scissors for hair, in CHECKED luggage + nail clippers', 'Gunting kecil untuk tahallul dalam bagasi DAFTAR MASUK + pemotong kuku'],
      ['Drawstring bag for shoes', 'Beg serut untuk kasut'],
      ['Travel bidet bottle + tissues', 'Botol bidet mudah alih + tisu'],
      ['ORS, paracetamol, lozenges, allergy tablets, blister plasters, masks', 'Garam rehidrasi (ORS), paracetamol, gula-gula tekak, ubat alahan, plaster lecet, pelitup muka'],
      ['Your regular medicines in original boxes', 'Ubat harian dalam kotak asal'],
      ['Power bank + phone lanyard / crossbody pouch', 'Power bank + tali telefon / beg silang'],
      ['Saudi eSIM or roaming plan', 'eSIM Saudi atau pelan perayauan'],
      ['Universal plug adapter (backup)', 'Penyesuai palam universal (simpanan)'],
      ['Finger counter or Tawaf ring (or use this app)', 'Pembilang jari atau cincin tawaf (atau guna aplikasi ini)']
    ]}
  ];
  const checked = store.get('checks', {});
  function renderChecklists() {
    const wrap = $('#checklists');
    wrap.innerHTML = '';
    CHECKLISTS.forEach(g => {
      const card = document.createElement('div');
      card.className = 'card check-group';
      const h = document.createElement('h3'); h.style.marginTop = '0';
      const count = document.createElement('span');
      const upd = () => { count.textContent = g.items.filter((_, j) => checked[g.id + j]).length + '/' + g.items.length; };
      h.append(document.createTextNode(L(g.title[0], g.title[1]) + ' '), count); upd();
      card.append(h);
      const ul = document.createElement('ul');
      ul.className = 'check';
      g.items.forEach((txt, i) => {
        const key = g.id + i;
        const li = document.createElement('li');
        const lab = document.createElement('label');
        const cb = document.createElement('input'); cb.type = 'checkbox'; cb.checked = !!checked[key];
        const sp = document.createElement('span'); sp.textContent = L(txt[0], txt[1]);
        cb.addEventListener('change', () => {
          if (cb.checked) checked[key] = true; else delete checked[key];
          store.set('checks', checked); upd();
        });
        lab.append(cb, sp); li.append(lab); ul.append(li);
      });
      card.append(ul);
      wrap.append(card);
    });
  }
  rerender.push(renderChecklists);
  $('#clearChecks').addEventListener('click', () => {
    if (!confirm(L('Untick every item?', 'Buang semua tanda?'))) return;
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
    notesT = setTimeout(() => { store.set('notes', notes.value); toast(L('Notes saved', 'Nota disimpan')); }, 600);
  });

  /* ---------------- Glossary: [term EN, term BM, meaning EN, meaning BM] ---------------- */
  const GLOSSARY = [
    [['The main parts of Umrah', 'Bahagian utama umrah'], [
      ['Ihram', 'Ihram', 'The special state you enter for Umrah, with its own clothes and rules', 'Keadaan khas semasa umrah, dengan pakaian dan larangannya sendiri'],
      ['Niyyah', 'Niat', 'Intention: deciding in your heart (and saying) that you are doing Umrah', 'Berazam dalam hati (dan melafazkan) untuk mengerjakan umrah'],
      ['Miqat', 'Miqat', 'The boundary around Makkah you must not cross without Ihram', 'Sempadan sekitar Makkah yang tidak boleh dilepasi tanpa ihram'],
      ['Talbiyah', 'Talbiah', 'The "Labbayk Allahumma labbayk" chant', 'Bacaan "Labbaik Allahumma labbaik"'],
      ['Tawaf', 'Tawaf', 'Walking 7 rounds around the Kaaba', 'Mengelilingi Kaabah sebanyak 7 pusingan'],
      ["Sa'i", 'Saie', 'Walking 7 times between Safa and Marwah', 'Berjalan 7 kali antara Safa dan Marwah'],
      ['Halq / Taqsir', 'Bercukur / bergunting', 'Shaving the head / trimming the hair', 'Mencukur kepala / menggunting rambut'],
      ['Tahallul', 'Tahallul', 'Leaving Ihram by cutting your hair', 'Keluar daripada ihram dengan bercukur atau bergunting'],
      ['Ishtirat', 'Isytirat', 'An optional condition in your intention that lets you leave Ihram if illness or a delay stops you', 'Syarat dalam niat yang membolehkan keluar ihram jika terhalang oleh sakit atau kelewatan']
    ]],
    [['Rules and rulings', 'Hukum'], [
      ['Rukun', 'Rukun', "Must-do part. Umrah isn't complete without it.", 'Perkara yang mesti dilakukan. Umrah tidak sah tanpanya.'],
      ['Wajib', 'Wajib', 'Required part. Missing it means a penalty, but Umrah still counts.', 'Jika ditinggalkan, umrah tetap sah tetapi dikenakan dam.'],
      ['Dam', 'Dam', 'Penalty: paying for a goat or sheep to be slaughtered, or fasting', 'Denda: menyembelih kambing atau biri-biri, atau berpuasa'],
      ['Sunnah / Sunat', 'Sunat', "Recommended. You're rewarded for doing it, and it's not a sin to skip it.", 'Digalakkan. Berpahala jika dilakukan, tidak berdosa jika ditinggalkan.'],
      ['Makruh', 'Makruh', 'Disliked, best avoided', 'Tidak digalakkan, lebih baik dielakkan'],
      ["Shafi'i", 'Syafie', 'The school of Islamic law followed in Malaysia', 'Mazhab yang diamalkan di Malaysia'],
      ['Halal', 'Halal', 'Lawful, allowed', 'Dibenarkan']
    ]],
    [['Cleanliness and prayer', 'Bersuci dan solat'], [
      ['Wudhu', 'Wuduk', 'Washing before prayer (needed for Tawaf)', 'Bersuci sebelum solat (wajib untuk tawaf)'],
      ['Ghusl', 'Mandi wajib / sunat', 'Full-body ritual shower', 'Mandi meratakan air ke seluruh badan'],
      ["Rak'ah", 'Rakaat', 'One unit of prayer. "Pray 2 rak\'ah" means a short 2-unit prayer.', 'Satu unit solat. "Solat 2 rakaat" bermaksud solat pendek dua rakaat.'],
      ["Du'a", 'Doa', 'Your own personal prayer to Allah, in any language', 'Permohonan kepada Allah, dalam apa jua bahasa'],
      ['Dhikr', 'Zikir', 'Short phrases remembering Allah, e.g. SubhanAllah, Allahu Akbar', 'Lafaz mengingati Allah, cth. SubhanAllah, Allahu Akbar'],
      ['Qiblah', 'Kiblat', 'The direction of the Kaaba', 'Arah Kaabah'],
      ['Aurat', 'Aurat', 'Parts of the body that must be covered', 'Bahagian tubuh yang wajib ditutup'],
      ['Mahram', 'Mahram', "A close male relative a woman can't marry (father, brother, son), or her husband", 'Lelaki yang haram dikahwini (bapa, adik-beradik, anak), atau suami']
    ]],
    [['Places', 'Tempat'], [
      ['Masjid al-Haram / Haram', 'Masjidil Haram', 'The Grand Mosque in Makkah, with the Kaaba in the middle', 'Masjid besar di Makkah, dengan Kaabah di tengahnya'],
      ['Kaaba', 'Kaabah', 'The black cube-shaped building Muslims face when praying', 'Binaan berbentuk kiub yang menjadi kiblat umat Islam'],
      ['Mataf', 'Mataf', 'The open floor around the Kaaba where Tawaf is done', 'Dataran sekeliling Kaabah tempat bertawaf'],
      ['Hajar al-Aswad', 'Hajar Aswad', 'The Black Stone, where each round of Tawaf starts and ends (look for the green light)', 'Batu hitam, tempat mula dan tamat setiap pusingan tawaf (lihat lampu hijau)'],
      ['Rukn al-Yamani', 'Rukun Yamani', 'The Yemeni corner, the corner just before the Black Stone', 'Penjuru sebelum Hajar Aswad'],
      ['Hijr Ismail', 'Hijir Ismail', 'The low curved wall next to the Kaaba. Walk outside it.', 'Tembok rendah separa bulatan di sisi Kaabah. Tawaf di luarnya.'],
      ['Shazarwan', 'Syazarwan', 'The sloping marble base along the bottom of the Kaaba', 'Tapak marmar condong di bahagian bawah dinding Kaabah'],
      ['Maqam Ibrahim', 'Makam Ibrahim', 'The small gold-and-glass structure near the Kaaba. Pray your 2 units behind it.', 'Binaan kecil berwarna emas dan kaca berhampiran Kaabah. Solat sunat tawaf di belakangnya.'],
      ['Safa and Marwah', 'Safa dan Marwah', "The two small hills at each end of the Sa'i corridor", 'Dua bukit kecil di hujung laluan saie'],
      ["Mas'a", "Mas'a", 'The long corridor between Safa and Marwah', 'Laluan panjang antara Safa dan Marwah'],
      ['Zamzam', 'Zamzam', 'Blessed water from the well in Makkah, free from taps all over the mosque', 'Air berkat dari telaga di Makkah, percuma di seluruh masjid'],
      ["Tan'im / Masjid Aisha", "Tan'im / Masjid Aisyah", 'The nearest Miqat to Makkah, used for a second Umrah', 'Miqat terdekat dengan Makkah, untuk umrah kedua'],
      ['Bir Ali', 'Bir Ali', 'The Miqat for people coming from Madinah', 'Miqat bagi jemaah dari Madinah'],
      ['Masjid an-Nabawi', 'Masjid Nabawi', "The Prophet's Mosque in Madinah", 'Masjid Rasulullah ﷺ di Madinah'],
      ['Rawdah', 'Raudhah', 'A special small area inside it. You need a Nusuk booking to pray there.', 'Kawasan khas di dalamnya. Perlu tempahan Nusuk untuk solat di situ.']
    ]],
    [['Men-only actions', 'Khusus lelaki'], [
      ["Izar / Rida'", "Izar / Rida'", 'The lower and upper white Ihram sheets', 'Kain ihram bawah dan atas'],
      ["Idtiba'", "Idtiba'", 'Leaving the right shoulder bare (only during Tawaf)', 'Mendedahkan bahu kanan (semasa tawaf sahaja)'],
      ['Ramal', 'Ramal', 'Walking briskly in rounds 1–3 of Tawaf', 'Berjalan cepat pada pusingan 1–3 tawaf'],
      ['Harwalah', 'Harwalah', "Jogging between the green lights during Sa'i", 'Berlari-lari anak antara lampu hijau semasa saie']
    ]],
    [['Travel and other', 'Perjalanan dan lain-lain'], [
      ['Nusuk', 'Nusuk', 'The official Saudi app for visas and permits', 'Aplikasi rasmi Saudi untuk visa dan permit'],
      ['MOTAC', 'MOTAC', 'The Malaysian ministry that licenses Umrah agencies', 'Kementerian Pelancongan, Seni dan Budaya yang melesenkan agensi umrah'],
      ['Mutawwif', 'Mutawwif', 'Your Umrah group guide', 'Pembimbing jemaah umrah'],
      ['Ziarah', 'Ziarah', 'Visiting holy and historic places', 'Melawat tempat suci dan bersejarah'],
      ['Adab', 'Adab', 'Good manners', 'Tatasusila'],
      ['ﷺ', 'ﷺ', '"Sallallahu \'alaihi wasallam", peace and blessings be upon him (said after the Prophet\'s name)', '"Sallallahu \'alaihi wasallam", selawat selepas menyebut nama Nabi']
    ]]
  ];
  function renderGlossary() {
    const q = ($('#glossSearch').value || '').trim().toLowerCase();
    const dl = $('#glossList');
    dl.innerHTML = '';
    let any = false;
    GLOSSARY.forEach(([group, items]) => {
      const hits = items.filter(x => !q || x.some(s => s.toLowerCase().includes(q)));
      if (!hits.length) return;
      any = true;
      const g = document.createElement('div'); g.className = 'grp'; g.textContent = L(group[0], group[1]); dl.appendChild(g);
      hits.forEach(([tEn, tMs, dEn, dMs]) => {
        const dt = document.createElement('dt'); dt.textContent = L(tEn, tMs === tEn ? tMs : tMs + ' (' + tEn + ')');
        const dd = document.createElement('dd'); dd.textContent = L(dEn, dMs);
        dl.append(dt, dd);
      });
    });
    if (!any) { const p = document.createElement('p'); p.className = 'muted'; p.textContent = L('No match.', 'Tiada padanan.'); dl.appendChild(p); }
  }
  rerender.push(renderGlossary);
  $('#glossSearch').addEventListener('input', renderGlossary);

  /* ---------------- Settings: theme & text size ---------------- */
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
  function renderInstallTip() {
    if (isStandalone) return;
    tip.classList.add('show');
    tipText.innerHTML = isIOS
      ? L('In <strong>Safari</strong>, tap the <strong>Share</strong> button, then <strong>Add to Home Screen</strong>.',
          'Dalam <strong>Safari</strong>, tekan butang <strong>Kongsi (Share)</strong>, kemudian <strong>Tambah ke Skrin Utama (Add to Home Screen)</strong>.')
      : L('In <strong>Chrome</strong>, tap <strong>⋮</strong> then <strong>Install app</strong> (or <strong>Add to Home screen</strong>).',
          'Dalam <strong>Chrome</strong>, tekan <strong>⋮</strong> kemudian <strong>Pasang aplikasi (Install app)</strong> atau <strong>Tambah ke skrin utama</strong>.');
  }
  rerender.push(renderInstallTip);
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
  window.addEventListener('appinstalled', () => { tip.classList.remove('show'); toast(L('Installed. You can use it offline.', 'Dipasang. Boleh digunakan tanpa internet.')); });

  /* ---------------- Offline (service worker) ---------------- */
  let offline = 'checking';
  function renderOffline() {
    $('#offlineState').textContent = {
      checking: L('Checking…', 'Menyemak…'),
      ok: L('✅ Yes, works offline', '✅ Ya, boleh guna tanpa internet'),
      na: L('Not available', 'Tidak tersedia'),
      unsupported: L('Not supported in this browser', 'Tidak disokong oleh pelayar ini')
    }[offline];
  }
  rerender.push(renderOffline);
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('sw.js').then(reg => {
      reg.addEventListener('updatefound', () => {
        const nw = reg.installing;
        nw && nw.addEventListener('statechange', () => {
          if (nw.state === 'installed' && navigator.serviceWorker.controller) toast(L('Guide updated. Reopen the app to see changes.', 'Panduan dikemas kini. Buka semula aplikasi untuk melihatnya.'));
        });
      });
    }).catch(() => { offline = 'na'; renderOffline(); });
    navigator.serviceWorker.ready.then(() => { offline = 'ok'; renderOffline(); });
  } else {
    offline = 'unsupported';
  }

  /* ---------------- Gate guides (data in gates.js; *_ms fields are Malay) ---------------- */
  function mapLink(href) {
    const a = document.createElement('a');
    a.className = 'maplink'; a.href = href; a.target = '_blank'; a.rel = 'noopener';
    a.textContent = L('🗺️ Open in Maps', '🗺️ Buka dalam peta');
    a.addEventListener('click', e => e.stopPropagation());
    return a;
  }
  const pick = (o, k) => (lang === 'ms' && o[k + '_ms'] != null ? o[k + '_ms'] : o[k]);
  function renderGates() {
    const G = window.GATES;
    if (!G) return;
    const been = store.get('gates', {});
    $$('[data-gates]').forEach(wrap => {
      const city = wrap.dataset.gates;
      wrap.innerHTML = '';
      const intro = document.createElement('p');
      intro.className = 'muted';
      intro.textContent = L('Tick the places you have been to. ', 'Tandakan tempat yang sudah dilawati. ') + pick(G, 'credit');
      wrap.append(intro);
      (G[city] || []).forEach((sec, si) => {
        const h = document.createElement('div'); h.className = 'gate-sec'; h.textContent = pick(sec, 'section');
        wrap.append(h);
        sec.items.forEach((it, ii) => {
          const key = city + ':' + si + ':' + ii;
          const lab = document.createElement('label'); lab.className = 'gate';
          const cb = document.createElement('input'); cb.type = 'checkbox'; cb.checked = !!been[key];
          cb.addEventListener('change', () => { if (cb.checked) been[key] = true; else delete been[key]; store.set('gates', been); });
          const body = document.createElement('div');
          const g = document.createElement('div'); g.className = 'g'; g.textContent = pick(it, 'gate');
          g.dataset.been = L('been', 'sudah');
          const n = document.createElement('div'); n.className = 'n'; n.textContent = pick(it, 'name');
          body.append(g, n);
          (pick(it, 'notes') || []).forEach(t => { const p = document.createElement('div'); p.className = 'note'; p.textContent = t; body.append(p); });
          const w = pick(it, 'warn'), ok = pick(it, 'ok');
          if (w) { const e = document.createElement('div'); e.className = 'note warn-t'; e.textContent = '⚠️ ' + w; body.append(e); }
          if (ok) { const e = document.createElement('div'); e.className = 'note ok-t'; e.textContent = '✓ ' + ok; body.append(e); }
          if (it.map) body.append(mapLink('https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(it.map)));
          lab.append(cb, body);
          wrap.append(lab);
        });
      });
    });
  }
  rerender.push(renderGates);

  /* ---------------- My Trip (stored only on this device) ---------------- */
  const trip = (function () {
    const view = $('#tripView'), edit = $('#tripEdit'), fileIn = $('#tripFile');
    let data = store.get('trip', null);

    const pad = n => String(n).padStart(2, '0');
    const todayStr = () => { const d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
    const parse = s => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || ''); return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null; };
    const fmt = (s, o) => { const d = parse(s); return d ? d.toLocaleDateString(lang === 'ms' ? 'ms-MY' : 'en-GB', o) : ''; };
    const addDays = (s, n) => { const d = parse(s) || new Date(); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
    const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
    const btn = (label, cls, fn) => { const b = el('button', cls, label); b.type = 'button'; b.addEventListener('click', fn); return b; };
    const dayWord = () => L('Day', 'Hari');

    function clean(obj) {
      // Accept only the fields we know, as plain strings (protects against odd files)
      if (!obj || typeof obj !== 'object' || !Array.isArray(obj.days)) throw new Error('Not a trip file');
      const str = v => (typeof v === 'string' ? v : '').slice(0, 4000);
      return {
        title: str(obj.title) || L('My Umrah trip', 'Trip umrah saya'),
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
        c.append(el('h2', null, L('Add your trip plan', 'Masukkan jadual trip anda')));
        c.append(el('p', null, L('Type in your dates, hotels, flights and the day-by-day plan from your travel agency. You will see what is planned for today at the top of the Steps screen.',
                                 'Masukkan tarikh, hotel, penerbangan dan jadual harian daripada agensi anda. Aktiviti hari ini akan dipaparkan di bahagian atas skrin Langkah.')));
        const b = el('div', 'btns');
        b.append(btn(L('Create my trip', 'Cipta trip saya'), 'primary', () => openEdit(null)), btn(L('Load a trip file', 'Buka fail trip'), '', () => fileIn.click()));
        c.append(b);
        view.append(c);
        return;
      }
      const head = el('div', 'trip-head');
      head.append(el('h2', null, data.title));
      const first = data.days.find(d => d.date), last = [...data.days].reverse().find(d => d.date);
      const o = { day: 'numeric', month: 'short', year: 'numeric' };
      if (first && last) head.append(el('p', 'muted', fmt(first.date, o) + ' – ' + fmt(last.date, o)));
      view.append(head);

      [[L('📞 Contacts', '📞 Hubungan'), data.contacts], [L('🏨 Hotels', '🏨 Hotel'), data.hotels], [L('✈️ Flights', '✈️ Penerbangan'), data.flights], [L('📌 Notes', '📌 Nota'), data.notes]].forEach(([t, v]) => {
        if (!v || !v.trim()) return;
        const d = el('details', 'card');
        const s = el('summary'); s.textContent = t; d.append(s);
        d.append(el('div', 'inner info', v));
        view.append(d);
      });

      const today = todayStr();
      data.days.forEach((d, i) => {
        const c = el('div', 'card day');
        if (d.date === today) { c.classList.add('today'); c.id = 'tripToday'; }
        else if (d.date && d.date < today) c.classList.add('past');
        const dn = el('div', 'dn'); dn.append(el('span', null, dayWord()), el('b', null, dayLabel(d, i)));
        const dd = el('div', 'dd');
        const meta = el('div', 'meta', fmt(d.date, { weekday: 'short', day: 'numeric', month: 'short' }) || L('No date', 'Tiada tarikh'));
        meta.dataset.today = L('TODAY', 'HARI INI');
        dd.append(meta);
        if (d.place) dd.append(el('div', 'place', d.place));
        if (d.plan) dd.append(el('div', 'plan', d.plan));
        c.append(dn, dd);
        view.append(c);
      });

      const b = el('div', 'btns');
      b.append(
        btn(L('Edit', 'Ubah'), 'primary', () => openEdit(data)),
        btn(L('Save a backup file', 'Simpan fail sandaran'), '', exportFile),
        btn(L('Load a trip file', 'Buka fail trip'), '', () => fileIn.click()),
        btn(L('Delete trip', 'Padam trip'), 'danger', () => {
          if (confirm(L('Delete your trip plan from this phone? Save a backup file first if you want to keep it.',
                        'Padam jadual trip daripada telefon ini? Simpan fail sandaran dahulu jika mahu menyimpannya.'))) {
            data = null; store.set('trip', null); renderView(); renderToday();
          }
        })
      );
      view.append(b);
    }

    /* ----- Edit ----- */
    function openEdit(src) {
      const d = src ? JSON.parse(JSON.stringify(src)) : { title: L('My Umrah trip', 'Trip umrah saya'), contacts: '', hotels: '', flights: '', notes: '', days: [{ date: todayStr(), label: '', place: '', plan: '' }] };
      view.hidden = true; edit.hidden = false; edit.innerHTML = '';
      const card = el('div', 'card');
      const field = (label, key, multi, ph) => {
        const f = el('div', 'field');
        const inp = multi ? el('textarea') : el('input');
        if (!multi) inp.type = 'text';
        inp.value = d[key] || ''; inp.placeholder = ph || '';
        inp.addEventListener('input', () => { d[key] = inp.value; });
        f.append(el('label', null, label), inp); return f;
      };
      card.append(el('h2', null, L('Edit my trip', 'Ubah trip saya')),
        field(L('Trip name', 'Nama trip'), 'title', false, L('e.g. Umrah Dec 2026', 'cth. Umrah Dis 2026')),
        field(L('Contacts', 'Hubungan'), 'contacts', true, L('Agency phone, mutawwif name and phone, family…', 'Telefon agensi, nama dan telefon mutawwif, keluarga…')),
        field(L('Hotels', 'Hotel'), 'hotels', true, 'Makkah: …\nMadinah: …'),
        field(L('Flights', 'Penerbangan'), 'flights', true, L('Date, flight number, from → to, times', 'Tarikh, nombor penerbangan, dari → ke, masa')),
        field(L('Notes', 'Nota'), 'notes', true, L('Anything else: meeting point, room numbers…', 'Lain-lain: tempat berkumpul, nombor bilik…')));
      edit.append(card);

      const daysWrap = el('div');
      function drawDays() {
        daysWrap.innerHTML = '';
        daysWrap.append(el('h3', null, L('Day by day', 'Jadual harian')));
        d.days.forEach((day, i) => {
          const c = el('div', 'card edit-day');
          const r = el('div', 'row2');
          r.append(el('strong', null, dayWord() + ' ' + dayLabel(day, i)));
          const date = el('input'); date.type = 'date'; date.value = day.date; date.addEventListener('change', () => { day.date = date.value; });
          r.append(date, btn('✕', 'del', () => { if (d.days.length > 1 && confirm(L('Remove this day?', 'Buang hari ini?'))) { d.days.splice(i, 1); drawDays(); } }));
          const place = el('input'); place.type = 'text'; place.placeholder = L('Where (e.g. Makkah)', 'Di mana (cth. Makkah)'); place.value = day.place; place.addEventListener('input', () => { day.place = place.value; });
          const plan = el('textarea'); plan.placeholder = L('What is planned', 'Aktiviti'); plan.value = day.plan; plan.addEventListener('input', () => { day.plan = plan.value; });
          c.append(r, place, plan);
          daysWrap.append(c);
        });
        const addB = el('div', 'btns');
        addB.append(btn(L('+ Add a day', '+ Tambah hari'), '', () => {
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
      b.append(btn(L('Save', 'Simpan'), 'primary', () => { save(clean(d)); toast(L('Trip saved on this phone', 'Trip disimpan dalam telefon ini')); window.scrollTo({ top: 0 }); }),
               btn(L('Cancel', 'Batal'), '', () => { renderView(); window.scrollTo({ top: 0 }); }));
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
        if (data && !confirm(L('Replace your current trip with the one in this file?', 'Ganti trip semasa dengan trip dalam fail ini?'))) return;
        save(obj);
        toast(L('Trip loaded', 'Trip dimuatkan'));
      } catch (e) { alert(L('Sorry, that file is not a trip file from this app.', 'Maaf, fail itu bukan fail trip daripada aplikasi ini.')); }
    });

    /* ----- "Today" card on the Steps screen ----- */
    function renderToday() {
      const card = $('#todayCard');
      const t = todayStr();
      const i = data ? data.days.findIndex(d => d.date === t) : -1;
      if (i < 0) { card.hidden = true; return; }
      const d = data.days[i];
      card.innerHTML = '';
      card.append(el('div', 'k', L('Today', 'Hari ini') + ' · ' + dayWord() + ' ' + dayLabel(d, i) + (d.place ? ' · ' + d.place : '')));
      const plan = d.plan || '';
      card.append(el('div', 'p', plan.length > 160 ? plan.slice(0, 157) + '…' : plan));
      card.hidden = false;
    }

    onShow.trip = () => {
      if (edit.hidden) renderView();
      const t = $('#tripToday');
      if (t) setTimeout(() => jumpTo(t, true), 30);
    };
    rerender.push(() => { if (edit.hidden) renderView(); renderToday(); });
    return { renderToday };
  })();
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') trip.renderToday(); });

  /* ---------------- My places (stored only on this device) ---------------- */
  (function () {
    const wrap = $('#places');
    if (!wrap) return;
    const TYPES = [
      ['food', '🍽️', 'Food', 'Makanan'], ['toilet', '🚻', 'Toilet / wudu', 'Tandas / wuduk'],
      ['baby', '🍼', 'Baby / family', 'Bayi / keluarga'], ['meet', '📍', 'Meeting point', 'Tempat berkumpul'],
      ['other', '⭐', 'Other', 'Lain-lain']
    ];
    const CITIES = [['makkah', 'Makkah', 'Makkah'], ['madinah', 'Madinah', 'Madinah'], ['other', 'Other', 'Lain-lain']];
    const str = (v, n) => (typeof v === 'string' ? v : '').slice(0, n);
    const ok = (list, v) => (list.some(x => x[0] === v) ? v : 'other');
    const coords = p => {
      const lat = Number(p.lat), lng = Number(p.lng);
      return (isFinite(lat) && isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180 && p.lat != null && p.lng != null)
        ? { lat: Math.round(lat * 1e6) / 1e6, lng: Math.round(lng * 1e6) / 1e6 } : {};
    };
    let places = (store.get('places', []) || []).filter(p => p && typeof p === 'object').slice(0, 300)
      .map(p => ({ type: ok(TYPES, p.type), city: ok(CITIES, p.city), name: str(p.name, 120), where: str(p.where, 120), note: str(p.note, 500), ...coords(p) }));
    const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
    const select = (list, value) => {
      const s = el('select');
      list.forEach(x => { const o = el('option', null, (x.length > 3 ? x[1] + ' ' : '') + L(x[x.length - 2], x[x.length - 1])); o.value = x[0]; s.append(o); });
      s.value = value; return s;
    };
    let draft = { type: 'food', city: 'makkah', name: '', where: '', note: '' };

    function render() {
      wrap.innerHTML = '';
      wrap.append(el('p', 'muted', L('Saved on this phone only. Add places you find useful, like a clean toilet block or a cheap food stall.',
                                     'Disimpan dalam telefon ini sahaja. Tambah tempat yang berguna, seperti blok tandas yang bersih atau gerai makanan murah.')));
      const form = el('div', 'place-form');
      const type = select(TYPES, draft.type), city = select(CITIES, draft.city);
      const name = el('input'); name.type = 'text'; name.maxLength = 120; name.value = draft.name;
      name.placeholder = L('Name (e.g. Yemeni rice stall)', 'Nama (cth. gerai nasi Yaman)');
      const where = el('input'); where.type = 'text'; where.maxLength = 120; where.value = draft.where;
      where.placeholder = L('Where (e.g. near WC3, Gate 1)', 'Lokasi (cth. dekat WC3, Pintu 1)');
      const note = el('input'); note.type = 'text'; note.maxLength = 500; note.value = draft.note;
      note.placeholder = L('Note (price, opening time…)', 'Nota (harga, waktu buka…)');
      type.addEventListener('change', () => { draft.type = type.value; });
      city.addEventListener('change', () => { draft.city = city.value; });
      name.addEventListener('input', () => { draft.name = name.value; });
      where.addEventListener('input', () => { draft.where = where.value; });
      note.addEventListener('input', () => { draft.note = note.value; });
      const row = el('div', 'row2'); row.append(type, city);
      const loc = el('button', null, draft.lat != null ? L('📍 Location added ✓ (tap to remove)', '📍 Lokasi ditambah ✓ (ketik untuk buang)')
                                                      : L('📍 Save where I am', '📍 Simpan lokasi saya sekarang'));
      loc.type = 'button';
      loc.addEventListener('click', () => {
        if (draft.lat != null) { delete draft.lat; delete draft.lng; render(); return; }
        if (!navigator.geolocation) { toast(L('Location is not available on this phone', 'Lokasi tidak tersedia pada telefon ini')); return; }
        loc.disabled = true; loc.textContent = L('Finding your location…', 'Mencari lokasi anda…');
        navigator.geolocation.getCurrentPosition(pos => {
          Object.assign(draft, coords({ lat: pos.coords.latitude, lng: pos.coords.longitude }));
          toast(L('Location added. Now tap + Add place.', 'Lokasi ditambah. Sekarang ketik + Tambah tempat.'));
          render();
        }, () => {
          toast(L('Could not get your location. Allow location for this app and try again.', 'Tidak dapat lokasi. Benarkan akses lokasi untuk aplikasi ini dan cuba lagi.'));
          render();
        }, { enableHighAccuracy: true, timeout: 20000, maximumAge: 30000 });
      });
      const add = el('button', 'primary', L('+ Add place', '+ Tambah tempat')); add.type = 'button';
      add.addEventListener('click', () => {
        if (!draft.name.trim() && !draft.where.trim() && draft.lat == null) { toast(L('Type a name or where it is', 'Tulis nama atau lokasinya')); name.focus(); return; }
        places.push({ type: draft.type, city: draft.city, name: draft.name.trim(), where: draft.where.trim(), note: draft.note.trim(), ...coords(draft) });
        store.set('places', places);
        draft = { type: draft.type, city: draft.city, name: '', where: '', note: '' };
        toast(L('Place saved on this phone', 'Tempat disimpan dalam telefon ini'));
        render();
      });
      const btns = el('div', 'btns'); btns.append(add);
      form.append(row, name, where, note, loc, btns);
      wrap.append(form);

      if (!places.length) { wrap.append(el('p', 'muted', L('No places yet.', 'Belum ada tempat.'))); return; }
      CITIES.forEach(([c]) => {
        const items = places.map((p, i) => [p, i]).filter(([p]) => p.city === c)
          .sort((a, b) => TYPES.findIndex(t => t[0] === a[0].type) - TYPES.findIndex(t => t[0] === b[0].type));
        if (!items.length) return;
        const cityRow = CITIES.find(x => x[0] === c);
        wrap.append(el('div', 'gate-sec', L(cityRow[1], cityRow[2])));
        items.forEach(([p, i]) => {
          const t = TYPES.find(x => x[0] === p.type);
          const item = el('div', 'place');
          item.append(el('span', 'pi', t[1]));
          const body = el('div', 'pb');
          body.append(el('div', 'g', p.name || L(t[2], t[3])));
          if (p.where) body.append(el('div', 'n', p.where));
          if (p.note) body.append(el('div', 'note', p.note));
          if (p.lat != null) body.append(mapLink('https://www.google.com/maps/search/?api=1&query=' + p.lat + ',' + p.lng));
          const del = el('button', 'del', '✕'); del.type = 'button';
          del.setAttribute('aria-label', L('Delete', 'Padam'));
          del.addEventListener('click', () => {
            if (!confirm(L('Delete this place?', 'Padam tempat ini?'))) return;
            places.splice(i, 1); store.set('places', places); render();
          });
          item.append(body, del);
          wrap.append(item);
        });
      });
    }
    rerender.push(render);
  })();

  /* Links that open another card on the More screen */
  document.addEventListener('click', e => {
    const a = e.target.closest('[data-open]');
    if (!a) return;
    e.preventDefault();
    const d = document.getElementById(a.dataset.open);
    if (d) { d.open = true; jumpTo(d); }
  });

  /* ---------------- Start ---------------- */
  setLang(lang);              // draws every language-dependent part
  counter.setMode(counter.mode);
  showStep(store.get('step', '1'));
  showTab(store.get('tab', 'steps'));
})();

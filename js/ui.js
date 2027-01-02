/* Godziny — elementy wspólne interfejsu: ikony, arkusze, toast, pigułka zapisu, wybór godziny. */
(function () {
  'use strict';
  const G = window.G, esc = G.esc;
  const sv = (d, x) => '<svg class="ik" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="' + (x || 2) + '" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>';
  const IK = {
    dzien: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    miesiac: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4M8 14h2M14 14h2M8 17h2"/>',
    rozl: '<path d="M4 20V10M10 20V4M16 20v-7M21 20H3"/>',
    wiecej: '<circle cx="5" cy="12" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="19" cy="12" r="1.4"/>',
    prac: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6M16 4.8a3.5 3.5 0 0 1 0 6.4M18 14.5c2.1.8 3.5 2.7 3.5 5.5"/>',
    ust: '<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>',
    lewo: '<path d="M15 5l-7 7 7 7"/>', prawo: '<path d="M9 5l7 7-7 7"/>',
    x: '<path d="M6 6l12 12M18 6L6 18"/>', plus: '<path d="M12 5v14M5 12h14"/>', ok: '<path d="M5 12.5l4.5 4.5L19 7"/>',
    oko: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    okoOff: '<path d="M3 3l18 18M10.6 5.1A10 10 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3.2 4M6.5 6.6C3.6 8.500 2 12 2 12s3.6 7 10 7c1.700 0 3.200-.5 4.500-1.200M9.900 9.900a3 3 0 0 0 4.200 4.200"/>',
    klodka: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
    slonce: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.900 4.900l1.400 1.400M17.700 17.700l1.400 1.400M4.900 19.100l1.400-1.400M17.700 6.300l1.400-1.400"/>',
    ksiezyc: '<path d="M20 14.500A8 8 0 0 1 9.500 4a8 8 0 1 0 10.500 10.500z"/>',
    kopiuj: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
    druk: '<path d="M7 8V4h10v4M7 17H5a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="7" y="14" width="10" height="6"/>',
    kosz: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6"/>',
    gora: '<path d="M12 19V5M6 11l6-6 6 6"/>', dol: '<path d="M12 5v14M6 13l6 6 6-6"/>',
  };
  G.ik = n => sv(IK[n] || '');
  G.znak = (px) => '<svg class="znak" viewBox="0 0 512 512" width="' + px + '" height="' + px + '" aria-hidden="true"><rect width="512" height="512" rx="96" fill="#0E1114"/><path d="M256 440A184 184 0 1 1 415.350 164" fill="none" stroke="#F6A723" stroke-width="41" stroke-linecap="round"/><g fill="#F2F4F5"><rect x="235.500" y="151" width="41" height="210"/><rect x="169" y="130.500" width="174" height="41"/><rect x="169" y="340.500" width="174" height="41"/></g></svg>';

  /* ---- motyw ---- */
  G.motyw = function (m) {
    if (m) { G.lok.motyw = m; G.zapiszLok(); }
    const ciemny = G.lok.motyw === 'dark' || (G.lok.motyw === 'system' && window.matchMedia('(prefers-color-scheme:dark)').matches);
    document.documentElement.dataset.theme = ciemny ? 'dark' : 'light';
    const mt = document.querySelector('meta[name="theme-color"]'); if (mt) mt.content = ciemny ? '#0E1114' : '#F3F1EC';
    try { localStorage.setItem('godziny.motyw', G.lok.motyw); } catch (e) { /* nic */ }
  };
  window.matchMedia('(prefers-color-scheme:dark)').addEventListener('change', () => G.motyw());

  /* ---- elementy ---- */
  G.plakietka = st => '<span class="pl st-' + st + '" title="' + G.ST_N[st] + '">' + G.ST_L[st] + '</span>';
  G.seg = (nazwa, akcja, opcje, wybrana, klasa) => '<div class="seg ' + (klasa || '') + '" role="radiogroup" aria-label="' + esc(nazwa) + '">' +
    opcje.map(o => '<button type="button" role="radio" aria-checked="' + (o[0] === wybrana) + '" data-a="' + akcja + '" data-v="' + esc(o[0]) + '">' + o[1] + '</button>').join('') + '</div>';

  /* Pasek zmiany: oś doby 0–24, część w normie i część ponad normę. */
  G.pasekZmiany = function (w) {
    let seg = '';
    if (w && w.status === 'praca' && w.start_t && w.koniec_t) {
      const s = G.min(w.start_t); let e = G.min(w.koniec_t); if (e < s) e += 1440;
      const wk = G.weekend(w.dzien), ne = wk ? s : Math.min(e, s + G.S.ust.norma_dzienna * 60 + (w.przerwa_min || 0));
      const kaw = [[s, ne, 'n'], [ne, e, 'x']];
      kaw.forEach(k => {
        if (k[1] <= k[0]) return;
        [[k[0], Math.min(k[1], 1440)], [Math.max(k[0], 1440), k[1]]].forEach(p => {
          if (p[1] <= p[0]) return;
          const a = p[0] >= 1440 ? p[0] - 1440 : p[0];
          seg += '<i class="pz-' + k[2] + '" style="left:' + (a / 14.4).toFixed(2) + '%;width:' + ((p[1] - p[0]) / 14.4).toFixed(2) + '%"></i>';
        });
      });
    }
    return '<div class="pz" aria-hidden="true">' + seg + '</div>';
  };

  /* ---- pigułka zapisu ---- */
  G.pigulka = function () {
    /* Rola kontrola nic nie zapisuje: zamiast stanu zapisu stała, spokojna plakietka trybu podglądu. */
    if (G.kontrola()) return '<span class="pig pig-podgl">' + G.ik('oko') + 'Podgląd — bez zmian</span>';
    const z = G.S.zapis, n = G.S.kolejka.length, off = !navigator.onLine;
    if (z.stan === 'blad') return '<button type="button" class="pig pig-zle" data-a="ponow"><i></i>Nie zapisano · Ponów</button>';
    if (z.stan === 'offline' || off) return '<span class="pig pig-off"><i></i>Offline' + (n ? ' · ' + n + ' ' + G.odm(n, 'czeka', 'czekają', 'czeka') : '') + '</span>';
    if (z.stan === 'zapis') return '<span class="pig pig-zap"><i></i>Zapisuję…</span>';
    /* Telefon pionowo: sama kropka i godzina, żeby nagłówek nie zawijał się obok przycisku „Dziś". */
    return '<span class="pig pig-ok"><i></i>' + (G.uklad === 'tel' ? '<span class="sr">Zapisano</span>' : 'Zapisano') + (z.czas ? ' ' + G.fmtCzas(z.czas) : '') + '</span>';
  };
  /* Czytnik ekranu słyszy stan zapisu ze stałych regionów (#zywy, #zywyPilny), i tylko gdy stan się zmienił. */
  let ostStan = 'ok';
  G.pigOdswiez = () => {
    document.querySelectorAll('.pig').forEach(el => { el.outerHTML = G.pigulka(); });
    if (G.kontrola()) return; /* podgląd: nie ma stanu zapisu do ogłaszania */
    const z = G.S.zapis, n = G.S.kolejka.length, off = z.stan === 'offline' || !navigator.onLine;
    const klucz = z.stan === 'blad' ? 'blad' : off ? 'off' + n : z.stan === 'zapis' ? 'zapis' : 'ok';
    if (klucz === ostStan) return;
    ostStan = klucz;
    const zy = document.getElementById('zywy'), zp = document.getElementById('zywyPilny');
    if (!zy || !zp) return;
    zp.textContent = klucz === 'blad' ? 'Nie zapisano' : '';
    zy.textContent = klucz === 'ok' ? 'Zapisano' : off && klucz !== 'blad' ? 'Offline' + (n ? ', ' + n + ' ' + G.odm(n, 'czeka', 'czekają', 'czeka') : '') : '';
  };

  /* Zachowuje fokus i wpisywaną wartość przy przerysowaniu fragmentu.
     Klucz główny to data-f; zapasowy to data-a (+ data-v, + wiersz data-pid). Gdy elementu już nie ma, fokus trafia na arkusz. */
  const cyt = s => String(s).replace(/["\\]/g, '\\$&');
  let cichyFokus = false;
  G.zFokusem = function (korzen, fn) {
    const ae = document.activeElement, wSrodku = !!(ae && ae !== document.body && korzen.contains(ae) && ae.dataset);
    const f = wSrodku ? ae.dataset.f : null;
    let val, ss, se, zap = null, zapV = null;
    if (f && (ae.tagName === 'INPUT' || ae.tagName === 'TEXTAREA')) { val = ae.value; try { ss = ae.selectionStart; se = ae.selectionEnd; } catch (e) { /* nic */ } }
    if (wSrodku && !f && ae.dataset.a) {
      const w = ae.closest('[data-pid]');
      zap = (w && w !== ae ? '[data-pid="' + cyt(w.dataset.pid) + '"] ' : '') + '[data-a="' + cyt(ae.dataset.a) + '"]';
      zapV = ae.dataset.v;
    }
    const zach = {};
    korzen.querySelectorAll('[data-zach]').forEach(i => { zach[i.dataset.f] = i.value; });
    fn();
    korzen.querySelectorAll('[data-zach]').forEach(i => { if (i.dataset.f in zach) i.value = zach[i.dataset.f]; });
    if (!wSrodku) return;
    let el = null;
    if (f) el = korzen.querySelector('[data-f="' + cyt(f) + '"]');
    else if (zap) el = (zapV != null && korzen.querySelector(zap + '[data-v="' + cyt(zapV) + '"]')) || korzen.querySelector(zap);
    if (el && el.disabled) el = null;
    if (!el) el = korzen.closest('.ark');
    if (!el) return;
    cichyFokus = true;
    el.focus({ preventScroll: true });
    cichyFokus = false;
    if (val != null && document.activeElement === el) { el.value = val; try { el.setSelectionRange(ss, se); } catch (e) { /* nic */ } }
  };

  /* ---- klawiatura ekranowa: arkusz i pola zostają nad nią (iOS nie zmniejsza okna układu) ---- */
  if (window.visualViewport) {
    const vv = window.visualViewport;
    const kbUst = () => {
      const kb = vv.scale > 1.01 ? 0 : Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop));
      document.documentElement.style.setProperty('--kb', kb + 'px');
      document.body.classList.toggle('kb', kb > 120);
    };
    vv.addEventListener('resize', kbUst);
    vv.addEventListener('scroll', kbUst);
  }

  /* ---- arkusz dolny / okno ---- */
  G.arkusze = [];
  const warstwy = () => document.getElementById('warstwy');
  G.arkusz = function (o) {
    const wstecz = document.activeElement, id = 'ark' + Date.now() + G.arkusze.length;
    const tlo = document.createElement('div');
    tlo.className = 'ark-tlo';
    tlo.innerHTML = '<div class="ark ' + (o.klasa || '') + '" role="dialog" aria-modal="true" aria-labelledby="' + id + '" tabindex="-1"><div class="ark-uchwyt" aria-hidden="true"></div>' +
      '<div class="ark-gl"><h2 id="' + id + '"></h2><button type="button" class="b b-ik" data-a="zamknij" aria-label="Zamknij">' + G.ik('x') + '</button></div><div class="ark-tr"></div></div>';
    const el = tlo.firstChild, tr = el.querySelector('.ark-tr'), h = el.querySelector('h2');
    const a = {
      el: el, akcje: o.akcje || {}, zmiana: o.zmiana, wyslanie: o.wyslanie, zamkniety: false,
      /* suwak godzin w ruchu — patrz G.render; nowy arkusz (jeszcze pusty) rysuje się od razu */
      odswiez() { if (a.zamkniety) return; if (a.narys && G.suTrwa && G.suTrwa()) { G.suOdloz = true; return; } a.narys = true; h.innerHTML = typeof o.tytul === 'function' ? o.tytul() : o.tytul; G.zFokusem(tr, () => { const st = tr.scrollTop; tr.innerHTML = o.tresc(a); tr.scrollTop = st; }); },
      zamknij(wynik) {
        if (a.zamkniety) return; a.zamkniety = true;
        G.arkusze.splice(G.arkusze.indexOf(a), 1);
        if (!G.arkusze.length) document.documentElement.classList.remove('blok');
        tlo.classList.remove('widac');
        setTimeout(() => tlo.remove(), 160);
        if (wstecz && document.contains(wstecz)) wstecz.focus({ preventScroll: true });
        if (o.poZamknieciu) o.poZamknieciu(wynik);
      },
    };
    /* Tło zamyka dopiero po pełnym stuknięciu w samo tło: naciśnięcie zaczęte na arkuszu i puszczone obok nie zamyka. */
    /* Drugie stuknięcie podwójnego kliknięcia w przycisk, który otworzył arkusz, trafia już w tło — przez chwilę po otwarciu go nie liczymy. */
    let tloDol = false;
    const otwarto = Date.now();
    tlo.addEventListener('pointerdown', e => { tloDol = e.target === tlo && Date.now() - otwarto > 350; });
    tlo.addEventListener('click', e => { if (e.target === tlo && tloDol) a.zamknij(); tloDol = false; });
    /* Pole z klawiaturą ekranową przewija się na środek widocznej części arkusza. */
    tr.addEventListener('focusin', e => {
      const t = e.target;
      if (cichyFokus || !(t.tagName === 'TEXTAREA' || (t.tagName === 'INPUT' && !/^(checkbox|radio|date)$/.test(t.type)))) return;
      setTimeout(() => { if (document.activeElement === t && !a.zamkniety) t.scrollIntoView({ block: 'center' }); }, 250);
    });
    /* Ściągnięcie arkusza w dół za uchwyt lub nagłówek — tylko telefon pionowo. */
    let g = null;
    const start = e => {
      if (G.uklad !== 'tel' || G.niski || !e.isPrimary || (e.target.closest && e.target.closest('button'))) return;
      g = { id: e.pointerId, y: e.clientY, dy: 0, ly: e.clientY, lt: e.timeStamp, v: 0 };
      try { e.currentTarget.setPointerCapture(e.pointerId); } catch (x) { /* nic */ }
    };
    const ruch = e => {
      if (!g || e.pointerId !== g.id) return;
      const dt = e.timeStamp - g.lt;
      if (dt > 0) g.v = (e.clientY - g.ly) / dt;
      g.ly = e.clientY; g.lt = e.timeStamp; g.dy = Math.max(0, e.clientY - g.y);
      el.style.transition = 'none'; el.style.transform = 'translateY(' + g.dy + 'px)';
    };
    const koniec = e => {
      if (!g || e.pointerId !== g.id) return;
      const x = g; g = null;
      el.style.transition = '';
      if (e.type === 'pointerup' && (x.dy > 96 || (x.v > 0.5 && x.dy > 8))) { el.style.transform = 'translateY(100%)'; a.zamknij(); }
      else el.style.transform = '';
    };
    [el.querySelector('.ark-uchwyt'), el.querySelector('.ark-gl')].forEach(u => {
      u.addEventListener('pointerdown', start); u.addEventListener('pointermove', ruch);
      u.addEventListener('pointerup', koniec); u.addEventListener('pointercancel', koniec);
    });
    warstwy().appendChild(tlo);
    G.arkusze.push(a);
    document.documentElement.classList.add('blok');
    a.odswiez();
    requestAnimationFrame(() => { tlo.classList.add('widac'); const f = el.querySelector('[autofocus]'); cichyFokus = true; (f || el).focus({ preventScroll: true }); cichyFokus = false; });
    return a;
  };
  /* Jedna obsługa klawiatury dla arkusza na wierzchu: Esc, pętla Tab, Enter w polach, strzałki w kaflach godzin i minut. */
  document.addEventListener('keydown', e => {
    const a = G.arkusze[G.arkusze.length - 1];
    if (!a) return;
    const el = a.el, t = e.target;
    if (e.key === 'Escape') { e.preventDefault(); a.zamknij(); return; }
    if (e.key === 'Tab') {
      const fok = Array.from(el.querySelectorAll('button,input,select,textarea,a[href],[tabindex="0"]')).filter(x => !x.disabled && x.tabIndex >= 0 && x.offsetParent !== null);
      if (!fok.length) { e.preventDefault(); el.focus(); return; }
      const p = fok[0], k = fok[fok.length - 1], ae = document.activeElement;
      if (!el.contains(ae) || ae === el) { e.preventDefault(); (e.shiftKey ? k : p).focus(); }
      else if (e.shiftKey && ae === p) { e.preventDefault(); k.focus(); }
      else if (!e.shiftKey && ae === k) { e.preventDefault(); p.focus(); }
      return;
    }
    if (!t || !t.closest || !el.contains(t)) return;
    if (e.key === 'Enter' && t.tagName === 'INPUT' && t.getAttribute('enterkeyhint') === 'done' && !t.form) { e.preventDefault(); t.blur(); return; }
    const kaf = t.closest('.ark-godz [role="radiogroup"] .kaf');
    if (!kaf || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'Enter') { e.preventDefault(); if (kaf.getAttribute('aria-checked') !== 'true') kaf.click(); const u = el.querySelector('[data-a="ustaw"]'); if (u) u.click(); return; }
    const gr = Array.from(kaf.parentNode.querySelectorAll('.kaf')), kolumn = gr.filter(x => x.offsetTop === gr[0].offsetTop).length || 1;
    const d = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -kolumn, ArrowDown: kolumn }[e.key];
    if (!d) return;
    e.preventDefault();
    const n = gr[gr.indexOf(kaf) + d];
    if (n) { n.click(); n.focus(); }
  });
  G.potwierdz = o => new Promise(ok => {
    let wynik = false;
    G.arkusz({
      tytul: esc(o.tytul), poZamknieciu: () => ok(wynik),
      tresc: () => '<p class="ark-p">' + (o.tekst || '') + '</p><div class="kol"><button type="button" class="b b-64 ' + (o.niebezp ? 'b-zle' : 'b-gl') + '" data-a="tak">' + esc(o.tak || 'Tak') + '</button><button type="button" class="b b-dr" data-a="zamknij">Anuluj</button></div>',
      akcje: { tak(el, e, a) { wynik = true; a.zamknij(); } },
    });
  });

  /* ---- toast ----
     Jeden element: nowy komunikat podmienia tekst i „Cofnij" bez ponownego wjazdu. Zegar staje pod palcem,
     pod fokusem i gdy karta jest w tle, żeby „Cofnij" nie znikło, zanim da się w nie trafić. */
  let toastEl = null, toastZegar = null, toastZostalo = 0, toastOd = 0, toastCof = null, toastTrzyma = false;
  function toastUsun() {
    const t = toastEl; if (!t) return;
    toastEl = null; toastCof = null; clearTimeout(toastZegar);
    t.classList.remove('widac');
    setTimeout(() => t.remove(), 160);
  }
  function toastStop() { clearTimeout(toastZegar); if (toastOd) { toastZostalo = Math.max(1500, toastZostalo - (Date.now() - toastOd)); toastOd = 0; } }
  function toastBiegnij() {
    clearTimeout(toastZegar); toastOd = 0;
    if (!toastEl || toastTrzyma || document.hidden) return;
    toastOd = Date.now(); toastZegar = setTimeout(toastUsun, toastZostalo);
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden) toastStop(); else toastBiegnij(); });
  G.toast = function (tekst, cofnij) {
    const w = warstwy();
    let t = toastEl && w.contains(toastEl) ? toastEl : null;
    if (!t) {
      t = toastEl = document.createElement('div');
      t.className = 'toast'; t.setAttribute('role', 'status');
      t.innerHTML = '<span></span><button type="button" class="toast-b">Cofnij</button>';
      t.querySelector('button').addEventListener('click', () => { const c = toastCof; toastUsun(); if (c) c(); });
      const trzymaj = () => { toastTrzyma = true; toastStop(); }, pusc = () => { toastTrzyma = false; toastBiegnij(); };
      t.addEventListener('pointerenter', trzymaj); t.addEventListener('focusin', trzymaj);
      t.addEventListener('pointerleave', pusc); t.addEventListener('focusout', pusc);
      toastTrzyma = false;
      w.appendChild(t);
      requestAnimationFrame(() => t.classList.add('widac'));
    }
    t.querySelector('span').textContent = tekst;
    t.querySelector('button').hidden = !cofnij;
    toastCof = cofnij || null;
    toastZostalo = cofnij ? 8000 : 4000;
    toastBiegnij();
  };
  G.kopiuj = async function (tekst) {
    try { await navigator.clipboard.writeText(tekst); G.toast('Skopiowano'); }
    catch (e) {
      const ta = document.createElement('textarea'); ta.value = tekst; ta.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(ta); ta.select();
      let ok = false; try { ok = document.execCommand('copy'); } catch (x) { /* nic */ }
      ta.remove(); G.toast(ok ? 'Skopiowano' : 'Nie udało się skopiować — zaznacz i skopiuj ręcznie');
    }
  };

  /* ---- wybór godziny (duże kafle, bez kółka systemowego) ----
     Kolejność: szybkie wybory (jedno stuknięcie ustawia i zamyka), duża wartość z krokiem, godziny 5–18,
     reszta doby po rozwinięciu, minuty, „Ustaw" przyklejone do dołu. o.domyslna = godzina zmiany grupy. */
  G.wybierzGodzine = function (o) {
    return new Promise(ok => {
      let m = G.min(o.wartosc || G.teraz(G.lok.krok)), wynik = null;
      const krok = G.lok.krok, t = () => G.zMin(m), dzienna = h => h >= 5 && h <= 18;
      let inne = !dzienna(Math.floor(m / 60));
      const etyk = () => o.etykieta ? o.etykieta(t()) : 'Ustaw ' + G.fmtT(t());
      const kafel = (akcja, v, wybr, pierwszy, tekst) => '<button type="button" class="kaf" role="radio" aria-checked="' + wybr + '" tabindex="' + (wybr || pierwszy ? 0 : -1) + '" data-a="' + akcja + '" data-v="' + v + '">' + tekst + '</button>';
      /* Zmiana wartości bez przerysowania arkusza: stan naciśnięcia nie urywa się, a „+15" da się stukać seriami. */
      const naMiejscu = a => {
        const h = Math.floor(m / 60), mi = m % 60, el = a.el, wart = el.querySelector('.g-wart'), ust = el.querySelector('[data-a="ustaw"]');
        if (!wart || !ust || (!inne && !dzienna(h))) { inne = inne || !dzienna(h); a.odswiez(); return; }
        wart.textContent = G.fmtT(t());
        ust.textContent = etyk();
        [['.g-h .kaf', h], ['.g-m .kaf', mi]].forEach(x => {
          const k = Array.from(el.querySelectorAll(x[0])); let jest = false;
          k.forEach(b => { const w = +b.dataset.v === x[1]; jest = jest || w; b.setAttribute('aria-checked', w); b.tabIndex = w ? 0 : -1; });
          if (!jest && k[0]) k[0].tabIndex = 0;
        });
      };
      G.arkusz({
        tytul: esc(o.tytul || 'Godzina'), klasa: 'ark-godz', poZamknieciu: () => ok(wynik),
        tresc: () => {
          const h = Math.floor(m / 60), mi = m % 60, tz = G.teraz(krok), godz = [5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18].concat(inne ? [19, 20, 21, 22, 23, 0, 1, 2, 3, 4] : []);
          const minuty = []; for (let i = 0; i < 60; i += krok) minuty.push(i);
          const maMin = minuty.indexOf(mi) >= 0;
          return '<div class="g-szyb"><button type="button" class="b b-64 b-dr" data-a="szybko" data-v="' + tz + '"><small>Teraz</small><b>' + G.fmtT(tz) + '</b></button>' +
            (o.domyslna ? '<button type="button" class="b b-64 b-dr" data-a="szybko" data-v="' + o.domyslna + '"><small>Zmiana</small><b>' + G.fmtT(o.domyslna) + '</b></button>' : '') + '</div>' +
            '<div class="g-duza"><button type="button" class="b b-dr b-kw" data-a="krok" data-v="-1" aria-label="Minus ' + krok + ' minut">−' + krok + '</button><output class="g-wart">' + G.fmtT(t()) + '</output><button type="button" class="b b-dr b-kw" data-a="krok" data-v="1" aria-label="Plus ' + krok + ' minut">+' + krok + '</button></div>' +
            '<div class="g-siatki"><div class="g-h" role="radiogroup" aria-label="Godzina">' + godz.map(i => kafel('h', i, i === h, false, i)).join('') + '</div>' +
            (inne ? '' : '<button type="button" class="b b-dr g-inne" data-a="inne" aria-expanded="false">Inne godziny (19–4)</button>') +
            '<div class="g-m g-m' + krok + '" role="radiogroup" aria-label="Minuty">' + minuty.map((i, nr) => kafel('m', i, i === mi, !maMin && nr === 0, String(i).padStart(2, '0'))).join('') + '</div></div>' +
            '<div class="kol"><button type="button" class="b b-64 b-gl" data-a="ustaw">' + esc(etyk()) + '</button></div>';
        },
        akcje: {
          krok(el, e, a) { m = ((m + el.dataset.v * krok) % 1440 + 1440) % 1440; naMiejscu(a); },
          h(el, e, a) { m = el.dataset.v * 60 + m % 60; naMiejscu(a); },
          m(el, e, a) { m = Math.floor(m / 60) * 60 + +el.dataset.v; naMiejscu(a); },
          inne(el, e, a) { inne = true; a.odswiez(); const k = a.el.querySelector('.g-h .kaf[data-v="19"]'); if (k) k.focus({ preventScroll: true }); },
          szybko(el, e, a) { wynik = el.dataset.v; a.zamknij(); },
          ustaw(el, e, a) { wynik = t(); a.zamknij(); },
        },
      });
    });
  };

  /* ---- wspólne nagłówki ---- */
  G.paskiStanu = function (zamk, m) {
    let s = '';
    const ro = G.kontrola();
    if (!navigator.onLine) s += '<div class="pas pas-syg pas-36">' + (ro ? 'Bez internetu — widzisz dane pobrane wcześniej' : 'Bez internetu — wpisy zostają w telefonie i wyślą się same') + '</div>';
    /* Miesiąc nigdy nie został pobrany (brak sieci i brak kopii): lista wygląda na pustą, choć w bazie mogą być wpisy. */
    if (m && m.stan === 'offline' && !m.czas) s += '<button type="button" class="pas pas-syg pas-b" data-a="ponowMies">Nie udało się wczytać wpisów tego miesiąca' + (ro ? '' : '. To, co wpiszesz teraz, zastąpi wpisy z innych urządzeń') + ' · Spróbuj ponownie</button>';
    if (zamk) s += '<div class="pas pas-zamk">' + G.ik('klodka') + '<span>' + esc(zamk) + ' — miesiąc zamknięty, tylko podgląd</span>' + (G.wlasciciel() ? '<button type="button" class="b b-dr" data-a="otworzMies">Otwórz ponownie</button>' : '') + '</div>';
    return s;
  };
  G.segGrup = function () {
    if (!G.widziKwoty()) return '';
    const a = G.S.prac.filter(p => p.aktywny), t = a.filter(p => p.grupa !== 'produkcja').length;
    return G.seg('Grupa', 'grupa', [['teren', 'Teren (' + t + ')'], ['produkcja', 'Produkcja (' + (a.length - t) + ')'], ['wszyscy', 'Wszyscy (' + a.length + ')']], G.lok.grupa, 'seg-gr');
  };
  G.szkielet = n => '<div class="szk" aria-busy="true" aria-label="Wczytywanie">' + Array(n || 7).fill('<div></div>').join('') + '</div>';
})();

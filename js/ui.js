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
    const z = G.S.zapis, n = G.S.kolejka.length, off = !navigator.onLine;
    if (z.stan === 'blad') return '<button type="button" class="pig pig-zle" data-a="ponow" role="alert"><i></i>Nie zapisano · Ponów</button>';
    if (z.stan === 'offline' || off) return '<span class="pig pig-off" aria-live="polite"><i></i>Offline' + (n ? ' · ' + n + ' ' + G.odm(n, 'czeka', 'czekają', 'czeka') : '') + '</span>';
    if (z.stan === 'zapis') return '<span class="pig pig-zap" aria-live="polite"><i></i>Zapisuję…</span>';
    return '<span class="pig pig-ok" aria-live="polite"><i></i>Zapisano' + (z.czas ? ' ' + G.fmtCzas(z.czas) : '') + '</span>';
  };
  G.pigOdswiez = () => document.querySelectorAll('.pig').forEach(el => { el.outerHTML = G.pigulka(); });

  /* Zachowuje fokus i wpisywaną wartość przy przerysowaniu fragmentu. */
  G.zFokusem = function (korzen, fn) {
    const ae = document.activeElement, f = ae && korzen.contains(ae) && ae.dataset ? ae.dataset.f : null;
    let val, ss, se;
    if (f && (ae.tagName === 'INPUT' || ae.tagName === 'TEXTAREA')) { val = ae.value; try { ss = ae.selectionStart; se = ae.selectionEnd; } catch (e) { /* nic */ } }
    const zach = {};
    korzen.querySelectorAll('[data-zach]').forEach(i => { zach[i.dataset.f] = i.value; });
    fn();
    korzen.querySelectorAll('[data-zach]').forEach(i => { if (i.dataset.f in zach) i.value = zach[i.dataset.f]; });
    if (!f) return;
    const el = korzen.querySelector('[data-f="' + f + '"]');
    if (!el) return;
    el.focus({ preventScroll: true });
    if (val != null && document.activeElement === el) { el.value = val; try { el.setSelectionRange(ss, se); } catch (e) { /* nic */ } }
  };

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
      odswiez() { if (a.zamkniety) return; h.innerHTML = typeof o.tytul === 'function' ? o.tytul() : o.tytul; G.zFokusem(tr, () => { const st = tr.scrollTop; tr.innerHTML = o.tresc(a); tr.scrollTop = st; }); },
      zamknij(wynik) {
        if (a.zamkniety) return; a.zamkniety = true;
        G.arkusze.splice(G.arkusze.indexOf(a), 1);
        tlo.classList.remove('widac');
        setTimeout(() => tlo.remove(), 210);
        if (wstecz && document.contains(wstecz)) wstecz.focus({ preventScroll: true });
        if (o.poZamknieciu) o.poZamknieciu(wynik);
      },
    };
    tlo.addEventListener('mousedown', e => { if (e.target === tlo) a.zamknij(); });
    tlo.addEventListener('keydown', e => {
      if (e.key === 'Escape') { e.stopPropagation(); a.zamknij(); return; }
      if (e.key !== 'Tab') return;
      const fok = Array.from(el.querySelectorAll('button,input,select,textarea,a[href],[tabindex="0"]')).filter(x => !x.disabled && x.offsetParent !== null);
      if (!fok.length) return;
      const p = fok[0], k = fok[fok.length - 1];
      if (e.shiftKey && document.activeElement === p) { e.preventDefault(); k.focus(); }
      else if (!e.shiftKey && document.activeElement === k) { e.preventDefault(); p.focus(); }
    });
    warstwy().appendChild(tlo);
    G.arkusze.push(a);
    a.odswiez();
    requestAnimationFrame(() => { tlo.classList.add('widac'); const f = el.querySelector('[autofocus]'); (f || el).focus({ preventScroll: true }); });
    return a;
  };
  G.potwierdz = o => new Promise(ok => {
    let wynik = false;
    G.arkusz({
      tytul: esc(o.tytul), poZamknieciu: () => ok(wynik),
      tresc: () => '<p class="ark-p">' + (o.tekst || '') + '</p><div class="kol"><button type="button" class="b b-64 ' + (o.niebezp ? 'b-zle' : 'b-gl') + '" data-a="tak">' + esc(o.tak || 'Tak') + '</button><button type="button" class="b b-dr" data-a="zamknij">Anuluj</button></div>',
      akcje: { tak(el, e, a) { wynik = true; a.zamknij(); } },
    });
  });

  /* ---- toast ---- */
  let toastZegar = null;
  G.toast = function (tekst, cofnij) {
    const w = warstwy(); let t = w.querySelector('.toast');
    if (t) t.remove();
    clearTimeout(toastZegar);
    t = document.createElement('div');
    t.className = 'toast'; t.setAttribute('role', 'status');
    t.innerHTML = '<span>' + esc(tekst) + '</span>' + (cofnij ? '<button type="button" class="toast-b">Cofnij</button>' : '');
    if (cofnij) t.querySelector('button').addEventListener('click', () => { t.remove(); cofnij(); });
    w.appendChild(t);
    requestAnimationFrame(() => t.classList.add('widac'));
    toastZegar = setTimeout(() => { t.classList.remove('widac'); setTimeout(() => t.remove(), 210); }, cofnij ? 8000 : 4000);
  };
  G.kopiuj = async function (tekst) {
    try { await navigator.clipboard.writeText(tekst); G.toast('Skopiowano'); }
    catch (e) {
      const ta = document.createElement('textarea'); ta.value = tekst; ta.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(ta); ta.select();
      let ok = false; try { ok = document.execCommand('copy'); } catch (x) { /* nic */ }
      ta.remove(); G.toast(ok ? 'Skopiowano' : 'Nie udało się skopiować — zaznacz i skopiuj ręcznie');
    }
  };

  /* ---- wybór godziny (duże kafle, bez kółka systemowego) ---- */
  G.wybierzGodzine = function (o) {
    return new Promise(ok => {
      let m = G.min(o.wartosc || G.teraz(G.lok.krok)), wynik = null;
      const krok = G.lok.krok, t = () => G.zMin(m);
      G.arkusz({
        tytul: esc(o.tytul || 'Godzina'), klasa: 'ark-godz', poZamknieciu: () => ok(wynik),
        tresc: () => {
          const h = Math.floor(m / 60), mi = m % 60;
          let s = '<div class="g-duza"><button type="button" class="b b-dr b-kw" data-a="krok" data-v="-1" aria-label="Minus ' + krok + ' minut">−' + krok + '</button><output class="g-wart">' + G.fmtT(t()) + '</output><button type="button" class="b b-dr b-kw" data-a="krok" data-v="1" aria-label="Plus ' + krok + ' minut">+' + krok + '</button></div><div class="g-h" role="radiogroup" aria-label="Godzina">';
          for (let i = 0; i < 24; i++) s += '<button type="button" class="kaf" role="radio" aria-checked="' + (i === h) + '" data-a="h" data-v="' + i + '">' + i + '</button>';
          s += '</div><div class="g-m g-m' + krok + '" role="radiogroup" aria-label="Minuty">';
          for (let i = 0; i < 60; i += krok) s += '<button type="button" class="kaf" role="radio" aria-checked="' + (i === mi) + '" data-a="m" data-v="' + i + '">' + String(i).padStart(2, '0') + '</button>';
          const tz = G.teraz(krok);
          return s + '</div><div class="kol"><button type="button" class="b b-64 b-gl" data-a="ustaw">' + esc(o.etykieta ? o.etykieta(t()) : 'Ustaw ' + G.fmtT(t())) + '</button><button type="button" class="b b-dr" data-a="teraz">Teraz (' + G.fmtT(tz) + ')</button></div>';
        },
        akcje: {
          krok(el, e, a) { m = ((m + el.dataset.v * krok) % 1440 + 1440) % 1440; a.odswiez(); },
          h(el, e, a) { m = el.dataset.v * 60 + m % 60; a.odswiez(); },
          m(el, e, a) { m = Math.floor(m / 60) * 60 + +el.dataset.v; a.odswiez(); },
          teraz(el, e, a) { m = G.min(G.teraz(krok)); a.odswiez(); },
          ustaw(el, e, a) { wynik = t(); a.zamknij(); },
        },
      });
    });
  };

  /* ---- wspólne nagłówki ---- */
  G.paskiStanu = function (zamk, m) {
    let s = '';
    if (!navigator.onLine) s += '<div class="pas pas-syg pas-36">Bez internetu — wpisy zostają w telefonie i wyślą się same</div>';
    /* Miesiąc nigdy nie został pobrany (brak sieci i brak kopii): lista wygląda na pustą, choć w bazie mogą być wpisy. */
    if (m && m.stan === 'offline' && !m.czas) s += '<button type="button" class="pas pas-syg pas-b" data-a="ponowMies">Nie udało się wczytać wpisów tego miesiąca. To, co wpiszesz teraz, zastąpi wpisy z innych urządzeń · Spróbuj ponownie</button>';
    if (zamk) s += '<div class="pas pas-zamk">' + G.ik('klodka') + '<span>' + esc(zamk) + ' — miesiąc zamknięty, tylko podgląd</span>' + (G.wlasciciel() ? '<button type="button" class="b b-dr" data-a="otworzMies">Otwórz ponownie</button>' : '') + '</div>';
    return s;
  };
  G.segGrup = function () {
    if (!G.wlasciciel()) return '';
    const a = G.S.prac.filter(p => p.aktywny), t = a.filter(p => p.grupa !== 'produkcja').length;
    return G.seg('Grupa', 'grupa', [['teren', 'Teren (' + t + ')'], ['produkcja', 'Produkcja (' + (a.length - t) + ')'], ['wszyscy', 'Wszyscy (' + a.length + ')']], G.lok.grupa, 'seg-gr');
  };
  G.szkielet = n => '<div class="szk" aria-busy="true" aria-label="Wczytywanie">' + Array(n || 7).fill('<div></div>').join('') + '</div>';
})();

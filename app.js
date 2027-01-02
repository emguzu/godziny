/* Godziny — start aplikacji, nawigacja, obsługa zdarzeń, ekran „Brak dostępu", service worker. */
(function () {
  'use strict';
  const G = window.G, S = G.S, esc = G.esc, $ = id => document.getElementById(id);
  /* Trzy układy (opis na górze app.css): 'komp' = komputer z myszą od 1024 px, 'sr' = 700 px i więcej bez myszy
     (iPad pionowo i poziomo, telefon poziomo), 'tel' = telefon pionowo. G.niski = telefon poziomo (mało wysokości).
     Te same warunki ustawia skrypt w <head> index.html, zanim cokolwiek się narysuje. */
  const mqN = window.matchMedia('(orientation:landscape) and (max-height:500px)');
  const mqK = window.matchMedia('(min-width:1024px) and (hover:hover) and (pointer:fine)');
  const mqS = window.matchMedia('(min-width:700px)');
  function ustalUklad() {
    const niski = mqN.matches, komp = mqK.matches && !niski, r = document.documentElement;
    G.uklad = komp ? 'komp' : mqS.matches ? 'sr' : 'tel';
    G.niski = niski; G.komp = komp;
    r.dataset.uklad = G.uklad;
    if (niski) r.dataset.niski = '1'; else delete r.dataset.niski;
  }
  ustalUklad();
  /* „Więcej" jest tylko tam, gdzie nawigacja ma mało miejsca: telefon pionowo i telefon poziomo. */
  const maWiecej = () => G.uklad === 'tel' || G.niski;
  const t0 = new Date();
  G.stan = { widok: null, dzien: G.dzis(), rok: t0.getFullYear(), mies: t0.getMonth() + 1, zazn: new Set(), filtr: null, osoba: null, skad: null, kom: null, kot: null, cofki: [], zwin: new Set(), wykres: 'h', blysk: null };

  const NAV = { dzien: 'Dzień', miesiac: 'Miesiąc', rozl: 'Rozliczenie', wiecej: 'Więcej', prac: 'Pracownicy', ust: 'Ustawienia i linki' };
  /* Kontrola (podgląd): trzy widoki do przeglądania, bez zakładek administracyjnych. */
  const pozycje = () => G.kontrola() ? ['dzien', 'miesiac', 'rozl'] : !G.wlasciciel() ? ['dzien', 'miesiac'] : !maWiecej() ? ['dzien', 'miesiac', 'rozl', 'prac', 'ust'] : ['dzien', 'miesiac', 'rozl', 'wiecej'];

  /* Wysokość lepkiego nagłówka (--nagl-h) mierzy ResizeObserver, więc po obrocie ekranu nagłówki grup
     i wysokość siatki miesiąca nie liczą się ze starej wartości. */
  let naglRO = null;
  function mierzNagl() {
    const n = document.querySelector('#ekran .nagl');
    document.documentElement.style.setProperty('--nagl-h', (n ? n.offsetHeight : 0) + 'px');
  }
  function powloka() {
    $('app').innerHTML = '<a class="skok" href="#ekran">Przejdź do treści</a><nav class="nav" aria-label="Główna"></nav><div class="tresc"><div id="gora"></div><main id="ekran" tabindex="-1"></main></div><div id="pasek"></div>' +
      '<p class="sr" id="zywy" aria-live="polite"></p><p class="sr" id="zywyPilny" role="alert"></p>';
    if (naglRO) naglRO.disconnect();
    naglRO = window.ResizeObserver ? new ResizeObserver(mierzNagl) : null;
    if (naglRO) naglRO.observe($('ekran'));
  }
  function rysujNav() {
    const w = G.stan.widok, akt = maWiecej() && (w === 'prac' || w === 'ust') ? 'wiecej' : w;
    document.querySelector('.nav').innerHTML = '<div class="nav-znak">' + G.znak(32) + '<span>Godziny</span></div><ul>' + pozycje().map(p =>
      '<li><button type="button" data-a="nav" data-v="' + p + '"' + (p === akt ? ' aria-current="page"' : '') + '>' + G.ik(p) + '<span>' + NAV[p] + '</span></button></li>').join('') + '</ul>' +
      '<p class="nav-kto">' + esc(S.nazwa) + (G.kontrola() ? ' · podgląd' : '') + (G.demo ? ' · demo' : '') + '</p>';
  }

  let raf = 0;
  G.render = function () {
    if (!S.rola || !$('ekran')) return;
    cancelAnimationFrame(raf); raf = 0;
    /* Otwarta edycja komórki w siatce miesiąca: przerysowanie w tle (np. po zapisie) zgubiłoby wpisywany tekst. */
    if (document.querySelector('.siatka .c-in')) { G.renderOdlozony = true; return; }
    G.renderOdlozony = false;
    /* Przesuwany suwak godzin (js/suwak.js): pasek nie może zostać podmieniony pod palcem. Suwak sam rysuje ekran po geście. */
    if (G.suTrwa && G.suTrwa()) { G.suOdloz = true; return; }
    const s = G.stan; if (pozycje().indexOf(s.widok) < 0 && !(s.widok in { prac: 1, ust: 1 } && G.wlasciciel())) s.widok = G.komp ? 'miesiac' : 'dzien';
    const w = G.widoki[s.widok], main = $('ekran'), pas = $('pasek');
    rysujNav();
    main.dataset.w = s.widok;
    G.zFokusem(main, () => { main.innerHTML = w.render(); });
    pas.innerHTML = w.pasek ? w.pasek() : '';
    document.body.classList.toggle('ma-pasek', !!pas.innerHTML);
    if (w.po) w.po(main);
    /* Nagłówek jest po każdym rysowaniu nowym elementem: obserwator dostaje go od nowa i mierzy po ułożeniu strony. */
    const n = main.querySelector('.nagl');
    if (naglRO) { naglRO.disconnect(); naglRO.observe(main); if (n) naglRO.observe(n); } else mierzNagl();
    G.arkusze.slice().forEach(a => a.odswiez());
  };
  G.odswiez = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; G.render(); }); };
  G.idz = function (widok) {
    G.stan.widok = widok;
    const w = G.widoki[widok]; if (w && w.wejscie && (G.wlasciciel() || widok === 'dzien' || widok === 'miesiac' || (widok === 'rozl' && G.widziKwoty()))) w.wejscie();
    G.render(); window.scrollTo(0, 0);
  };
  function zmienMies(n) {
    const s = G.stan, t = new Date(), x = n == null ? [t.getFullYear(), t.getMonth() + 1] : G.przesunMies(s.rok, s.mies, n);
    s.rok = x[0]; s.mies = x[1]; s.kom = null; s.kot = null; s.cofki = [];
    G.render();
  }
  G.zmienMies = zmienMies;

  G.akcje = {
    nav(el) { const s = G.stan; s.osoba = null; s.skad = null; if (el.dataset.v === 'dzien' && s.widok === 'dzien' && s.dzien !== G.dzis()) s.dzien = G.dzis(); G.idz(el.dataset.v); },
    idz(el) { G.idz(el.dataset.v); },
    miesPop() { zmienMies(-1); }, miesNast() { zmienMies(1); }, miesBiez() { zmienMies(null); },
    ponow() { G.wyslij(); },
    ponowMies() { const s = G.stan; G.wczytajMies(s.widok === 'dzien' ? G.ym(s.dzien) : G.ymZ(s.rok, s.mies), true); G.render(); },
    async otworzMies() {
      const s = G.stan, k = s.widok === 'dzien' ? G.ym(s.dzien) : G.ymZ(s.rok, s.mies), nazwa = G.fmtMies(+k.slice(0, 4), +k.slice(5, 7));
      if (!await G.potwierdz({ tytul: 'Otworzyć ponownie: ' + nazwa + '?', tekst: 'Wpisy znów będzie można zmieniać, a zapisane rozliczenie tego miesiąca zostanie usunięte.', tak: 'Otwórz ponownie' })) return;
      if (!await G.wykonaj('godz_otworz_miesiac', { p_rok: +k.slice(0, 4), p_miesiac: +k.slice(5, 7) }, 'Nie udało się otworzyć miesiąca')) return;
      G.mies(k).zamkniety = false; G.wczytajMies(k, true); G.wczytajPods(); G.render(); G.toast('Otwarto: ' + nazwa);
      if (S.kolejka.length) G.wyslij();
    },
    banerOk() { G.lok.baner = true; G.zapiszLok(); $('gora').innerHTML = ''; },
    banerKopiuj() { G.kopiuj(location.origin + location.pathname + '#k=' + G.token); },
    nowaWersja() { if (czekajacy) czekajacy.postMessage('aktywuj'); else location.reload(); },
  };

  /* ---- zdarzenia ---- */
  const arkuszDla = el => { const a = el.closest && el.closest('.ark'); return a ? G.arkusze.find(x => x.el === a) : null; };
  const widok = () => G.widoki[G.stan.widok];
  document.addEventListener('click', e => {
    if (!S.rola) return;
    const el = e.target.closest('[data-a]'), a = arkuszDla(e.target);
    if (!el) { if (!a && widok() && widok().klik) widok().klik(e); return; }
    if (el.disabled || el.getAttribute('aria-disabled') === 'true') return;
    const n = el.dataset.a;
    if (a) { if (n === 'zamknij') return a.zamknij(); if (a.akcje[n]) return a.akcje[n](el, e, a); }
    else if (widok().akcje && widok().akcje[n]) return widok().akcje[n](el, e);
    if (G.akcje[n]) G.akcje[n](el, e);
  });
  document.addEventListener('change', e => {
    if (!S.rola) return;
    const a = arkuszDla(e.target);
    if (a) { if (a.zmiana) a.zmiana(e, a); } else if (widok().zmiana) widok().zmiana(e);
  });
  document.addEventListener('submit', e => {
    if (!S.rola) return;
    e.preventDefault();
    const a = arkuszDla(e.target);
    if (a) { if (a.wyslanie) a.wyslanie(e, a); } else if (widok().wyslanie) widok().wyslanie(e);
  });
  document.addEventListener('keydown', e => {
    if (!S.rola || G.arkusze.length) return;
    if (widok().klawisz) widok().klawisz(e);
    if (e.defaultPrevented || !G.komp || e.ctrlKey || e.metaKey || e.altKey) return;
    const tg = e.target.tagName;
    if (tg === 'INPUT' || tg === 'SELECT' || tg === 'TEXTAREA') return;
    const s = G.stan, k = e.key;
    if (k === 'ArrowLeft' || k === 'ArrowRight') {
      const n = k === 'ArrowLeft' ? -1 : 1;
      if (s.widok === 'dzien') { e.preventDefault(); G.widoki.dzien.idz(G.dodajDni(s.dzien, n)); }
      else if (s.widok === 'miesiac' || s.widok === 'rozl') { e.preventDefault(); zmienMies(n); }
    } else if (k === 't' || k === 'T') { if (s.widok === 'dzien') G.widoki.dzien.idz(G.dzis()); else if (s.widok === 'miesiac' || s.widok === 'rozl') zmienMies(null); }
    else if (/^[1-5]$/.test(k)) { const p = pozycje()[+k - 1]; if (p) { s.osoba = null; s.skad = null; G.idz(p); } }
  });
  const poZmianieUkladu = () => { ustalUklad(); const s = G.stan; if (S.rola) { if (!maWiecej() && s.widok === 'wiecej') s.widok = 'prac'; G.render(); } };
  [mqN, mqK, mqS].forEach(q => q.addEventListener('change', poZmianieUkladu));
  /* iPad obrócony zostaje w układzie 'sr', ale wykres rozliczenia dobiera proporcje do szerokości — rysujemy go od nowa.
     Tak samo próg 1600 px, od którego wykres stoi obok tabeli (app.css i wykres() w rozliczenie.js). */
  [window.matchMedia('(orientation:landscape)'), window.matchMedia('(min-width:1600px)')].forEach(q => q.addEventListener('change', () => { if (S.rola && G.stan.widok === 'rozl') G.odswiez(); }));
  setInterval(() => { if (S.rola && G.stan.widok === 'dzien' && G.stan.zazn.size && !G.arkusze.length) $('pasek').innerHTML = G.widoki.dzien.pasek(); }, 30000);
  /* Aplikacja zostawiona na noc: po powrocie ekran Dzień ma pokazywać dzisiejszą datę, a nie wczorajszą. */
  let ostDzis = G.dzis();
  function nowyDzien() {
    const dz = G.dzis(); if (dz === ostDzis) return;
    const s = G.stan, byl = ostDzis; ostDzis = dz;
    if (!S.rola || G.arkusze.length) return;
    if (s.dzien === byl) { s.dzien = dz; s.zazn.clear(); s.filtr = null; }
    const t = new Date(), p = G.data(byl);
    if (s.rok === p.getFullYear() && s.mies === p.getMonth() + 1) { s.rok = t.getFullYear(); s.mies = t.getMonth() + 1; }
    G.render();
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) nowyDzien(); });
  setInterval(nowyDzien, 60000);

  /* ---- brak dostępu ---- */
  const KOM = { zly: 'Ten link nie działa lub został unieważniony. Poproś Michała o nowy.', siec: 'Brak internetu. Sprawdzenie linku wymaga połączenia.', pusty: 'Wklej link, który dostałeś w wiadomości.' };
  function brama(powod) {
    document.body.classList.remove('ma-pasek');
    $('warstwy').innerHTML = '';
    $('app').innerHTML = '<main class="brama"><div class="brama-w">' + G.znak(96) + '<h1>Godziny</h1><p>Ta aplikacja otwiera się osobistym linkiem.</p>' +
      '<form id="bf" novalidate><label class="pole"><span>Wklej link</span><input id="bl" autocapitalize="off" autocorrect="off" spellcheck="false" autocomplete="off" aria-describedby="bb" placeholder="https://…#k=…"></label>' +
      '<p class="blad" id="bb" role="alert">' + (KOM[powod] || '') + '</p>' +
      '<button type="button" class="b b-64 b-dr" id="bw">Wklej ze schowka</button><button type="submit" class="b b-64 b-gl" id="be">Wejdź</button></form>' +
      '<p class="brama-s">Nie masz linku? Poproś Michała.</p></div></main>';
    const pole = $('bl'), bl = $('bb');
    $('bw').addEventListener('click', async () => { try { const t = await navigator.clipboard.readText(); if (t) { pole.value = t.trim(); $('be').focus(); } else pole.focus(); } catch (e) { pole.focus(); } });
    $('bf').addEventListener('submit', async e => {
      e.preventDefault();
      const v = pole.value.trim(), m = /[#?&]k=([^&#\s]+)/.exec(v), t = m ? decodeURIComponent(m[1]) : (v || (powod === 'siec' ? G.LS.get('token', '') : ''));
      if (!t || !/^[A-Za-z0-9_\-.~]{8,256}$/.test(t)) { bl.textContent = v ? KOM.zly : KOM.pusty; pole.focus(); return; }
      $('be').disabled = true; $('be').textContent = 'Sprawdzam…'; bl.textContent = '';
      G.token = t;
      try { await G.start(); } catch (x) { G.token = null; $('be').disabled = false; $('be').textContent = 'Wejdź'; bl.textContent = x.siec ? KOM.siec : KOM.zly; return; }
      G.LS.set('token', t);
      uruchom();
    });
  }
  G.brakDostepu = function (powod) {
    if (!S.rola && !G.token) return;
    S.rola = null; G.token = null;
    G.arkusze.slice().forEach(a => a.zamknij());
    G.czyscPamiec();
    if (!G.demo) G.LS.del('token');
    try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { /* nic */ }
    brama(powod === 'wylog' ? '' : powod);
  };

  /* ---- start ---- */
  function baneryGora() {
    const ios = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    const stand = window.navigator.standalone === true || window.matchMedia('(display-mode:standalone)').matches;
    if (ios && !stand && !G.lok.baner && !G.demo) $('gora').innerHTML = '<div class="baner"><b>Dodaj Godziny do ekranu początkowego</b><ol><li>Stuknij niżej „Skopiuj link dostępu".</li><li>Stuknij „Udostępnij" w Safari i wybierz „Do ekranu początkowego".</li><li>Otwórz Godziny z ikony i stuknij „Wklej ze schowka" — wystarczy raz.</li></ol><div class="rzad"><button type="button" class="b b-dr" data-a="banerKopiuj">Skopiuj link dostępu</button><button type="button" class="b b-gl" data-a="banerOk">Rozumiem</button></div></div>';
  }
  function uruchom() {
    powloka();
    G.stan.osoba = null; G.stan.skad = null;
    /* Kontrola zaczyna od Rozliczenia — po to dostała link. */
    if (G.kontrola()) { G.stan.widok = 'rozl'; G.widoki.rozl.wejscie(); } else G.stan.widok = G.komp ? 'miesiac' : 'dzien';
    G.render(); baneryGora();
    if (S.kolejka.length) G.wyslij();
  }
  async function boot() {
    G.motyw();
    if (G.demo) G.token = 'demo-' + G.demo;
    else {
      const m = /[#&]k=([^&]+)/.exec(location.hash);
      if (m) {
        try { G.token = decodeURIComponent(m[1]); } catch (e) { G.token = m[1]; }
        G.LS.set('token', G.token);
        /* Token znika z paska adresu od razu, jeszcze przed sprawdzeniem w bazie (DESIGN 2.1). */
        try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { /* nic */ }
      } else G.token = G.LS.get('token', null);
    }
    if (!G.token) return brama('');
    $('app').innerHTML = '<div class="start">' + G.znak(64) + G.szkielet(5) + '</div>';
    try { await G.start(); }
    catch (e) {
      if (e.siec) { const t = G.token; G.token = null; G.LS.set('token', t); return brama('siec'); }
      G.token = 'x'; return G.brakDostepu('zly');
    }
    uruchom();
  }

  /* ---- service worker: nowa wersja czeka na stuknięcie ---- */
  let czekajacy = null;
  function nowaWersja(sw) { czekajacy = sw; const g = $('gora'); if (g) g.insertAdjacentHTML('afterbegin', '<button type="button" class="pas pas-syg pas-b" data-a="nowaWersja">Jest nowa wersja · Odśwież</button>'); }
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    navigator.serviceWorker.register('sw.js').then(reg => {
      if (reg.waiting && navigator.serviceWorker.controller) nowaWersja(reg.waiting);
      reg.addEventListener('updatefound', () => { const sw = reg.installing; if (sw) sw.addEventListener('statechange', () => { if (sw.state === 'installed' && navigator.serviceWorker.controller) nowaWersja(sw); }); });
    }).catch(() => { /* bez SW aplikacja też działa */ });
    let przeladowano = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (czekajacy && !przeladowano) { przeladowano = true; location.reload(); } });
  }

  boot();
})();

/* Godziny — ekran Dzień, akcje zbiorcze, arkusz osoby, kalendarz. */
(function () {
  'use strict';
  const G = window.G, esc = G.esc, S = G.S;
  const st = () => G.stan;
  const kr = t => t.slice(3) === '00' ? String(+t.slice(0, 2)) : G.fmtT(t);

  function osoby() { const d = st().dzien; return G.widoczni(p => !!G.wpis(p.id, d)); }
  function bezStartu(w) { return !w || (w.status === 'praca' && !w.start_t && !G.reczny(w)); }
  function filtruj(lista) {
    const f = st().filtr, d = st().dzien;
    if (!f) return lista;
    return lista.filter(p => { const w = G.wpis(p.id, d); return f === 'start' ? bezStartu(w) : !!(w && w.status === 'praca' && w.start_t && !w.koniec_t); });
  }
  const godz = w => G.weekend(w.dzien) ? '<em>' + G.fmtHh(w.godz_nadg) + '</em>' : G.fmtHh(w.godz_podst) + (w.godz_nadg ? ' <em>+' + G.fmtH(w.godz_nadg) + '</em>' : '');
  const godzAria = w => G.fmtH(G.razemH(w)) + ' godzin' + (w.godz_nadg ? ', w tym ' + G.fmtH(w.godz_nadg) + ' nadgodzin' : '');

  G.opisWpisu = function (w) {
    if (!w) return { l1: '<span class="brak">—</span>', l2: '', aria: 'brak wpisu' };
    if (w.status !== 'praca') return { l1: G.plakietka(w.status), l2: G.ST_N[w.status], aria: G.ST_N[w.status].toLowerCase() };
    if (w.start_t || w.koniec_t) {
      const oba = w.start_t && w.koniec_t;
      return { l1: (w.start_t ? G.fmtT(w.start_t) : '…') + '–' + (w.koniec_t ? G.fmtT(w.koniec_t) : '…') + (G.nocna(w) ? ' <span class="pl-d">+1 d</span>' : ''), l2: oba ? godz(w) : '',
        aria: (w.start_t ? G.fmtT(w.start_t) : 'bez startu') + ' do ' + (w.koniec_t ? G.fmtT(w.koniec_t) : 'bez końca') + (oba ? ', ' + godzAria(w) : '') };
    }
    if (G.reczny(w)) return { l1: 'ręcznie', l2: godz(w), aria: 'wpis ręczny, ' + godzAria(w) };
    return { l1: G.plakietka('praca'), l2: 'Praca', aria: 'praca, bez godzin' };
  };

  function podpowiedz(typ) {
    if (st().dzien === G.dzis()) return G.teraz(G.lok.krok);
    const p = G.prac(Array.from(st().zazn)[0]);
    return G.lok.zmiany[p ? p.grupa : 'produkcja'][typ === 'start' ? 0 : 1];
  }
  /* Domyślna godzina zmiany grupy pierwszej zaznaczonej osoby — szybki wybór „Zmiana 7:00" w arkuszu godziny. */
  function domyslnaZazn(typ) {
    const p = G.prac(Array.from(st().zazn)[0]);
    return G.lok.zmiany[p ? p.grupa : 'produkcja'][typ === 'start' ? 0 : 1];
  }
  function zmianaOpis() {
    const gr = Array.from(new Set(Array.from(st().zazn).map(id => (G.prac(id) || {}).grupa).filter(Boolean)));
    if (!gr.length || new Set(gr.map(g => G.lok.zmiany[g].join())).size !== 1) return 'dom.';
    const z = G.lok.zmiany[gr[0]]; return kr(z[0]) + '–' + kr(z[1]);
  }
  /* Błysk zapisu: klasa .blysk uruchamia animację CSS. Render podmienia wiersze, więc każdy nowy wiersz dostaje
     ujemne opóźnienie (--bd) równe czasowi od początku błysku i animacja nie zaczyna się od nowa. */
  function blysk(ids) {
    const zb = new Set(ids);
    zb.od = performance.now(); zb.pasek = false;
    st().blysk = zb;
    setTimeout(() => { if (st().blysk === zb) st().blysk = null; document.querySelectorAll('.blysk').forEach(e => e.classList.remove('blysk')); }, 700);
  }
  G.blysk = blysk;
  /* Suwak godzin zamiast zwykłego paska: tylko gdy wolno edytować (zam = miesiąc zamknięty albo podgląd) i wpis ma obie godziny tego samego dnia. */
  const zSuwakiem = (w, zam) => !zam && !!G.suwakOk && G.suwakOk(w);
  const blyskAttr = pid => { const b = st().blysk; return b && b.has(pid) ? ' style="--bd:-' + Math.round(performance.now() - b.od) + 'ms"' : ''; };

  function pytajNadpisanie(konf) {
    return new Promise(ok => {
      let wynik = null;
      G.arkusz({
        tytul: konf.length + ' ' + G.odm(konf.length, 'osoba ma', 'osoby mają', 'osób ma') + ' już wpis', poZamknieciu: () => ok(wynik),
        tresc: () => '<ul class="lista-kr">' + konf.map(id => '<li>' + esc(G.nazwa(G.prac(id))) + ' <span>' + G.opisWpisu(G.wpis(id, st().dzien)).l1 + '</span></li>').join('') + '</ul>' +
          '<div class="kol"><button type="button" class="b b-64 b-gl" data-a="w" data-v="pomin" autofocus>Pomiń te osoby</button><button type="button" class="b b-64 b-dr" data-a="w" data-v="nadpisz">Nadpisz wszystkim</button><button type="button" class="b b-64 b-dr" data-a="zamknij">Anuluj</button></div>',
        akcje: { w(el, e, a) { wynik = el.dataset.v; a.zamknij(); } },
      });
    });
  }

  /* typ: start | koniec | zmiana | status | wyczysc */
  G.zbiorczo = async function (typ, wart) {
    const d = st().dzien, ids = Array.from(st().zazn).filter(id => G.prac(id));
    if (!ids.length || G.zamkniety(d) || G.kontrola()) return;
    const konf = ids.filter(id => {
      const w = G.wpis(id, d);
      if (!w || typ === 'wyczysc') return false;
      if (typ === 'status') return w.status !== wart && (w.status !== 'praca' || !!(w.start_t || w.koniec_t || G.reczny(w)));
      if (w.status !== 'praca') return true;
      if (typ === 'start') return !!w.start_t || G.reczny(w);
      if (typ === 'koniec') return !!w.koniec_t || G.reczny(w);
      return !!(w.start_t || w.koniec_t || G.reczny(w));
    });
    let cel = ids;
    if (konf.length) {
      const wyb = await pytajNadpisanie(konf);
      if (!wyb) return;
      if (wyb === 'pomin') cel = ids.filter(id => konf.indexOf(id) < 0);
    }
    const lista = cel.map(id => {
      const w = G.wpis(id, d);
      if (typ === 'wyczysc') return { pracownik_id: id, dzien: d, usun: true };
      if (typ === 'status') return w && w.status === wart ? Object.assign({}, w) : { pracownik_id: id, dzien: d, status: wart, uwagi: w ? w.uwagi : '', przerwa_min: 0 };
      const b = w && w.status === 'praca' ? Object.assign({}, w) : { pracownik_id: id, dzien: d, status: 'praca', przerwa_min: G.lok.przerwa, uwagi: w ? w.uwagi : '' };
      b.godz_podst = 0; b.godz_nadg = 0;
      if (typ === 'start') b.start_t = wart;
      else if (typ === 'koniec') b.koniec_t = wart;
      else { const z = G.lok.zmiany[G.prac(id).grupa]; b.start_t = z[0]; b.koniec_t = z[1]; b.przerwa_min = G.lok.przerwa; }
      return b;
    });
    const cof = G.zmien(lista), n = cof.length;
    st().zazn.clear(); st().filtr = null;
    blysk(cel);
    if (!n) { G.odswiez(); G.toast('Nic do zmiany'); return; }
    const co = typ === 'start' ? 'Ustawiono start ' + G.fmtT(wart) : typ === 'koniec' ? 'Ustawiono koniec ' + G.fmtT(wart) : typ === 'zmiana' ? 'Ustawiono zmianę' : typ === 'status' ? 'Ustawiono: ' + G.ST_N[wart].toLowerCase() : 'Wyczyszczono wpisy';
    G.toast(co + ' ' + G.dlaOsob(n), () => G.cofnij(cof));
  };

  async function skopiujZWczoraj() {
    const d = st().dzien; let z = G.dodajDni(d, -1);
    while (!G.roboczy(z)) z = G.dodajDni(z, -1); /* poprzedni dzień roboczy: bez weekendów i świąt */
    await G.wczytajMies(G.ym(z));
    const lista = [], pom = {}; let ilePom = 0;
    osoby().forEach(p => {
      if (G.wpis(p.id, d)) return;
      const w = G.wpis(p.id, z);
      if (!w) return;
      if (w.status !== 'praca') { pom[G.ST_N[w.status].toLowerCase()] = 1; ilePom++; return; }
      if (!w.start_t && !w.koniec_t && !G.reczny(w)) return;
      lista.push(Object.assign({}, w, { dzien: d, uwagi: '' }));
    });
    if (!lista.length) { G.toast('Brak wpisów do skopiowania z ' + G.fmtDK(z)); return; }
    const cof = G.zmien(lista);
    blysk(lista.map(w => w.pracownik_id));
    G.toast('Skopiowano ' + cof.length + ' ' + G.odm(cof.length, 'osobę', 'osoby', 'osób') + ' z ' + G.fmtDK(z) + (ilePom ? ' · pominięto ' + ilePom + ' (' + Object.keys(pom).join(', ') + ')' : ''), () => G.cofnij(cof));
  }

  const KROPKA = '<i class="kropka" aria-hidden="true"></i><span class="sr">, czeka na wysłanie</span>';
  function wierszTel(p, w, zam) {
    const s = st(), o = G.opisWpisu(w), k = G.klucz(p.id, s.dzien), zz = s.zazn.has(p.id), su = zSuwakiem(w, zam);
    /* Suwak leży poza <label>, w osobnej linii wiersza: dotknięcie go nie zaznacza osoby. */
    return '<li class="w' + (su ? ' w-su' : '') + (zz ? ' zazn' : '') + (s.blysk && s.blysk.has(p.id) ? ' blysk' : '') + (S.bledy[k] ? ' zle' : '') + '"' + blyskAttr(p.id) + ' data-pid="' + p.id + '">' +
      '<label class="w-gl">' + (zam ? '' : '<input type="checkbox" class="pw" data-f="z' + p.id + '"' + (zz ? ' checked' : '') + ' aria-label="' + esc(G.nazwa(p) + ', ' + o.aria) + '">') +
      '<span class="w-n">' + esc(G.nazwa(p)) + (G.wKolejce(p.id, s.dzien) ? KROPKA : '') + '</span>' +
      '<span class="w-g"><b>' + o.l1 + '</b><small>' + o.l2 + '</small></span></label>' +
      '<button type="button" class="w-e" data-a="osoba" aria-label="' + (zam ? 'Pokaż' : 'Edytuj') + ' wpis: ' + esc(G.nazwa(p)) + '">' + G.ik('prawo') + '</button>' + (su ? G.suwak(w, p) : G.pasekZmiany(w)) + '</li>';
  }
  function wierszKomp(p, w, zam) {
    const s = st(), k = G.klucz(p.id, s.dzien), zz = s.zazn.has(p.id), dis = zam ? ' disabled' : '', praca = !w || w.status === 'praca';
    /* Start i koniec: inputmode="text", bo klawiatura numeryczna iOS nie ma dwukropka (G.parseT przyjmuje też 7, 730, 7.30, 7,30). */
    const czas = n => n === 'start' || n === 'koniec';
    const pole = (n, v, et, kl) => '<td' + (n === 'uwagi' ? ' class="t-not"' : '') + '><input class="ti ' + (kl || '') + '" name="' + n + '" data-p="' + n + '" data-f="' + n + p.id + '" value="' + esc(v) + '" aria-label="' + et + ': ' + esc(G.nazwa(p)) + '" autocomplete="off" enterkeyhint="next"' +
      (n === 'uwagi' ? ' maxlength="120"' : czas(n) ? ' inputmode="text" placeholder="7:00"' : ' inputmode="' + (n === 'podst' || n === 'nadg' ? 'decimal' : 'numeric') + '"') + dis + (praca || n === 'uwagi' ? '' : ' disabled') + '></td>';
    const czasy = !!(w && w.start_t && w.koniec_t);
    return '<tr class="' + (zz ? 'zazn' : '') + (s.blysk && s.blysk.has(p.id) ? ' blysk' : '') + (S.bledy[k] ? ' zle' : '') + '"' + blyskAttr(p.id) + ' data-pid="' + p.id + '">' +
      '<td class="t-c">' + (zam ? '' : '<input type="checkbox" class="pw" data-f="z' + p.id + '"' + (zz ? ' checked' : '') + ' aria-label="Zaznacz: ' + esc(G.nazwa(p)) + '">') + '</td>' +
      '<th scope="row" class="t-n"><button type="button" class="lnk" data-a="osoba">' + esc(G.nazwa(p)) + '</button>' + (G.wKolejce(p.id, s.dzien) ? KROPKA : '') + '</th>' +
      pole('start', w && w.start_t ? G.fmtT(w.start_t) : '', 'Start') + pole('koniec', w && w.koniec_t ? G.fmtT(w.koniec_t) + (G.nocna(w) ? ' +1d' : '') : '', 'Koniec') +
      pole('przerwa', w && w.status === 'praca' && (w.start_t || w.koniec_t) ? w.przerwa_min : '', 'Przerwa w minutach') +
      pole('podst', w && w.status === 'praca' && (czasy || G.reczny(w)) ? G.fmtH(w.godz_podst) : '', 'Godziny podstawowe', czasy ? 'wyl' : '') +
      pole('nadg', w && w.status === 'praca' && (czasy || G.reczny(w)) ? G.fmtH(w.godz_nadg) : '', 'Nadgodziny', (czasy ? 'wyl ' : '') + (w && w.godz_nadg ? 'nadg' : '')) +
      '<td><select class="ti" data-p="status" data-f="st' + p.id + '" aria-label="Status: ' + esc(G.nazwa(p)) + '"' + dis + '><option value="">—</option>' +
      G.STATUSY.map(x => '<option value="' + x + '"' + (w && w.status === x ? ' selected' : '') + '>' + G.ST_L[x] + ' · ' + G.ST_N[x] + '</option>').join('') + '</select></td>' +
      '<td class="t-pz">' + (zSuwakiem(w, zam) ? G.suwak(w, p) : G.pasekZmiany(w)) + '</td>' + pole('uwagi', w ? w.uwagi : '', 'Notatka', 't-uw') + '</tr>';
  }

  let wjazd = 0;
  const mniejRuchu = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  /* Zmiana dnia przesunięciem palca w bok (telefon, iPad). Lista jedzie za palcem; puszczenie dalej niż 64 px
     albo szybki ruch zmienia dzień. Nie działa myszą, przy otwartym arkuszu ani gdy gest zaczął się na tabeli,
     segmentach, rzędzie narzędzi lub polu formularza. #ekran żyje dłużej niż jedno rysowanie, więc nasłuch zakładamy raz. */
  function gest(main) {
    if (main._gest) return;
    main._gest = true;
    let g = null;
    const pusc = zmien => {
      const x = g; g = null;
      if (!x || !x.akt) return;
      /* Stuknięcie kończące przesunięcie nie może zaznaczyć wiersza pod palcem. */
      const stop = e => { e.stopPropagation(); e.preventDefault(); };
      main.addEventListener('click', stop, { capture: true, once: true });
      setTimeout(() => main.removeEventListener('click', stop, { capture: true }), 350);
      const el = x.el && document.contains(x.el) ? x.el : null;
      if (zmien) { D.idz(G.dodajDni(st().dzien, x.dx < 0 ? 1 : -1), x.dx < 0 ? 1 : -1); return; }
      if (el) { el.style.transition = 'transform 180ms cubic-bezier(.23,1,.32,1)'; el.style.transform = ''; setTimeout(() => { el.style.transition = ''; }, 200); }
    };
    main.addEventListener('pointerdown', e => {
      g = null;
      if (st().widok !== 'dzien' || G.uklad === 'komp' || G.arkusze.length || e.pointerType === 'mouse' || !e.isPrimary) return;
      if (e.target.closest('.tab-w,.seg,.narz,.su,input:not(.pw),select,textarea')) return;
      g = { id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp, dx: 0, akt: false, el: null };
    });
    main.addEventListener('pointermove', e => {
      if (!g || e.pointerId !== g.id) return;
      if (G.suTrwa && G.suTrwa()) { if (!g.akt) g = null; return; } /* przesuwany jest suwak godzin — dzień się nie zmienia */
      const dx = e.clientX - g.x, dy = e.clientY - g.y;
      if (!g.akt) {
        if (Math.abs(dx) > 12 && Math.abs(dx) > 1.5 * Math.abs(dy)) {
          g.akt = true; g.el = main.querySelector('.dz-lista');
          try { main.setPointerCapture(g.id); } catch (x) { /* nic */ }
          if (g.el) g.el.style.transition = 'none';
        } else { if (Math.abs(dy) > 12) g = null; return; }
      }
      g.dx = dx;
      if (g.el) g.el.style.transform = 'translateX(' + Math.round(dx) + 'px)';
    });
    main.addEventListener('pointerup', e => {
      if (!g || e.pointerId !== g.id) return;
      const dt = Math.max(1, e.timeStamp - g.t), adx = Math.abs(g.dx);
      pusc(g.akt && (adx > 64 || (adx > 24 && adx / dt > 0.4)));
    });
    main.addEventListener('pointercancel', e => { if (g && e.pointerId === g.id) pusc(false); });
  }

  const D = G.widoki.dzien = {
    render() {
      /* ro = bez edycji: miesiąc zamknięty albo rola kontrola (podgląd). Baner „miesiąc zamknięty" zależy tylko od m.zamkniety. */
      const s = st(), d = s.dzien, m = G.potrzebny(G.ym(d)), zam = m.zamkniety || G.kontrola(), dz = G.dzis(), sw = G.swieto(d);
      const wsz = osoby(), wpisani = wsz.filter(p => G.wpis(p.id, d)), sumaH = wsz.reduce((a, p) => a + G.razemH(G.wpis(p.id, d)), 0);
      const gotowe = !G.laduje(m) && !(m.stan === 'offline' && !m.czas);
      /* Poranny start jednym stuknięciem: dziś, dzień roboczy (nie weekend i nie święto), miesiąc otwarty i nikt w tej grupie nie ma wpisu —
         zaznaczamy całą grupę, więc pasek z „START" jest od razu pod kciukiem. Raz na dzień i grupę (flaga w G.stan),
         żeby odznaczenie nieobecnych nie było nadpisywane przy kolejnym rysowaniu. */
      if (gotowe && !zam && d === dz && G.roboczy(d) && wsz.length && !wpisani.length && !s.filtr) {
        const kl = d + '|' + (G.widziKwoty() ? G.lok.grupa : 'produkcja');
        if (!s.autoZazn) s.autoZazn = new Set();
        if (!s.autoZazn.has(kl)) { s.autoZazn.add(kl); wsz.forEach(p => s.zazn.add(p.id)); }
      }
      const lista = filtruj(wsz);
      Array.from(s.zazn).forEach(id => { if (zam || !lista.some(p => p.id === id)) s.zazn.delete(id); });
      const ciemny = document.documentElement.dataset.theme === 'dark';
      let h = '<header class="nagl"><div class="nagl-w"><button type="button" class="b b-ik b-56" data-a="dzienPop" aria-label="Poprzedni dzień">' + G.ik('lewo') + '</button>' +
        '<h1 class="nagl-h1"><button type="button" class="nagl-t" data-a="kalendarz" aria-label="Wybierz dzień. Teraz: ' + G.fmtDP(d) + (sw ? ' (' + esc(sw) + ')' : '') + '">' + (zam ? G.ik('klodka') : '') + G.fmtDK(d) + '<span class="nagl-kal">' + G.ik('miesiac') + '</span></button></h1>' +
        '<button type="button" class="b b-ik b-56" data-a="dzienNast" aria-label="Następny dzień">' + G.ik('prawo') + '</button>' +
        (d !== dz ? '<button type="button" class="b b-dr" data-a="dzis">Dziś</button>' : '') + '<span class="rozp"></span>' +
        (G.wlasciciel() ? '' : '<button type="button" class="b b-ik" data-a="motywPrz" aria-label="Przełącz motyw na ' + (ciemny ? 'jasny' : 'ciemny') + '">' + G.ik(ciemny ? 'slonce' : 'ksiezyc') + '</button>') + G.pigulka() + '</div>' +
        (sw || (gotowe && wsz.length) ? '<p class="nagl-l">' + (sw ? '<b class="nagl-sw">' + esc(sw) + '</b>' + (gotowe && wsz.length ? ' · ' : '') : '') + (gotowe && wsz.length ? wpisani.length + '/' + wsz.length + ' wpisanych · ' + G.fmtHh(sumaH) : '') + '</p>' : '') + '</header>';
      if (d !== dz) h += '<button type="button" class="pas pas-syg pas-b" data-a="dzis">' + (G.kontrola() ? 'Oglądasz: ' : 'Edytujesz: ') + G.fmtDK(d) + ' · Wróć do dziś</button>';
      h += G.paskiStanu(m.zamkniety ? G.fmtMies(+d.slice(0, 4), +d.slice(5, 7)) : null, m) + G.segGrup();
      if (G.laduje(m)) return h + G.szkielet(7);
      if (!wsz.length) return h + '<div class="pusto"><p>' + (S.prac.length ? 'Brak osób w tej grupie' : 'Nie ma jeszcze pracowników') + '</p>' + (G.wlasciciel() && !S.prac.length ? '<button type="button" class="b b-64 b-gl" data-a="idz" data-v="prac">Dodaj pierwszą osobę</button>' : '') + '</div>';
      const bezWpisu = wsz.some(p => !G.wpis(p.id, d)), wszZazn = lista.length > 0 && lista.every(p => s.zazn.has(p.id));
      if (!zam) {
        const ileS = wsz.filter(p => bezStartu(G.wpis(p.id, d))).length, ileK = wsz.filter(p => { const w = G.wpis(p.id, d); return !!(w && w.status === 'praca' && w.start_t && !w.koniec_t); }).length;
        h += '<div class="narz"><button type="button" class="b ' + (wszZazn ? 'b-dr' : 'b-gl') + '" data-a="wszyscy">' + (wszZazn ? 'Odznacz wszystkich' : 'Zaznacz wszystkich (' + lista.length + ')') + '</button>' +
          '<button type="button" class="b b-dr b-prz" data-a="filtr" data-v="start" aria-pressed="' + (s.filtr === 'start') + '">Bez startu <b>' + ileS + '</b></button>' +
          '<button type="button" class="b b-dr b-prz" data-a="filtr" data-v="koniec" aria-pressed="' + (s.filtr === 'koniec') + '">Bez końca <b>' + ileK + '</b></button>' +
          (bezWpisu ? '<button type="button" class="b b-dr" data-a="kopiujWczoraj">Skopiuj z wczoraj</button>' : '') + '</div>';
      }
      if (!lista.length) return h + '<div class="pusto"><p>Nikt nie pasuje do filtra</p></div>';
      /* Jednorazowa podpowiedź o suwaku: znika po „Rozumiem" albo po pierwszym przesunięciu (G.lok.suwak). */
      const maSuwak = !(G.komp && window.matchMedia('(max-width:1099px)').matches) && lista.some(p => zSuwakiem(G.wpis(p.id, d), zam)); /* wąski komputer: kolumna paska jest ukryta */
      if (maSuwak && !G.lok.suwak) h += '<p class="su-podp"><span>' + (G.komp ? 'Przeciągnij koniec paska w bok, żeby zmienić godzinę.' : 'Przesuń koniec paska palcem w bok, żeby zmienić godzinę.') + '</span><button type="button" class="b b-dr" data-a="suPodp">Rozumiem</button></p>';
      const grupy = G.GRUPY.filter(g => lista.some(p => p.grupa === g));
      const nagl = g => { const a = wsz.filter(p => p.grupa === g); return G.GRUPA_N[g] + ' · ' + a.filter(p => G.wpis(p.id, d)).length + '/' + a.length; };
      if (G.komp) {
        h += '<div class="tab-w"><table class="tab tab-dz"><thead><tr><th class="t-c"><span class="sr">Zaznacz</span></th><th>Pracownik</th><th>Start</th><th>Koniec</th><th>Przerwa</th><th>Podst.</th><th>Nadg.</th><th>Status</th><th class="t-pz">Pasek zmiany <small>' + (zam ? '0–24' : '5–22') + '</small></th><th class="t-not">Notatka</th></tr></thead>';
        grupy.forEach(g => { h += '<tbody><tr class="t-gr"><th colspan="10">' + nagl(g) + '</th></tr>' + lista.filter(p => p.grupa === g).map(p => wierszKomp(p, G.wpis(p.id, d), zam)).join('') + '</tbody>'; });
        h += '</table></div>';
      } else {
        h += '<div class="dz-lista">';
        grupy.forEach(g => { h += '<section class="gr"><h2 class="gr-n">' + nagl(g) + '</h2><ul class="wiersze">' + lista.filter(p => p.grupa === g).map(p => wierszTel(p, G.wpis(p.id, d), zam)).join('') + '</ul></section>'; });
        h += '</div>';
      }
      return h;
    },
    pasek() {
      const s = st(), n = s.zazn.size;
      if (!n || G.zamkniety(s.dzien) || G.kontrola()) return '';
      const ps = podpowiedz('start'), pk = podpowiedz('koniec'), dla = ' dla ' + n + ' ' + G.odm(n, 'osoby', 'osób', 'osób');
      return '<div class="pa" role="toolbar" aria-label="Akcje dla zaznaczonych"><p>Zaznaczono ' + n + '</p><div class="pa-p">' +
        '<button type="button" class="b b-gl pa-b" data-a="zbStart" data-v="' + ps + '" aria-label="Ustaw start ' + G.fmtT(ps) + dla + '"><small>Start</small><b>' + G.fmtT(ps) + '</b></button>' +
        '<button type="button" class="b b-gl pa-b" data-a="zbKoniec" data-v="' + pk + '" aria-label="Ustaw koniec ' + G.fmtT(pk) + dla + '"><small>Koniec</small><b>' + G.fmtT(pk) + '</b></button>' +
        '<button type="button" class="b b-dr pa-b" data-a="zbZmiana"><small>Zmiana</small><b>' + zmianaOpis() + '</b></button>' +
        '<button type="button" class="b b-dr pa-b" data-a="zbInne" aria-label="Inne: status, inna godzina, wyczyść"><small>Inne</small><b aria-hidden="true">···</b></button></div></div>';
    },
    akcje: {
      dzienPop() { D.idz(G.dodajDni(st().dzien, -1), -1); }, dzienNast() { D.idz(G.dodajDni(st().dzien, 1), 1); }, dzis() { const dz = G.dzis(), d = st().dzien; D.idz(dz, dz > d ? 1 : dz < d ? -1 : 0); },
      grupa(el) { G.lok.grupa = el.dataset.v; G.zapiszLok(); st().zazn.clear(); G.render(); },
      wszyscy() { const s = st(), l = filtruj(osoby()); if (l.length && l.every(p => s.zazn.has(p.id))) s.zazn.clear(); else l.forEach(p => s.zazn.add(p.id)); G.render(); },
      filtr(el) { const s = st(); s.filtr = s.filtr === el.dataset.v ? null : el.dataset.v; s.zazn.clear(); if (s.filtr) filtruj(osoby()).forEach(p => s.zazn.add(p.id)); G.render(); },
      osoba(el) { G.arkuszOsoby(el.closest('[data-pid]').dataset.pid, st().dzien); },
      kopiujWczoraj() { skopiujZWczoraj(); },
      zbStart(el) { G.zbiorczo('start', el.dataset.v); }, zbKoniec(el) { G.zbiorczo('koniec', el.dataset.v); }, zbZmiana() { G.zbiorczo('zmiana'); },
      zbInne() { arkuszInne(); },
      kalendarz() { kalendarz(); },
      suPodp() { G.lok.suwak = true; G.zapiszLok(); G.render(); },
      motywPrz() { G.motyw(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'); G.render(); },
    },
    /* kier: 1 = dzień później, -1 = wcześniej; podany tylko przy dotyku i przyciskach, więc zmiana z klawiatury nie animuje. */
    idz(d, kier) { const s = st(); s.dzien = d; s.zazn.clear(); s.filtr = null; wjazd = kier || 0; G.render(); wjazd = 0; window.scrollTo(0, 0); },
    po(main) {
      const s = st(), lista = main.querySelector('.dz-lista');
      /* Pasek zmiany rozciąga się raz po zapisie (render podmienia wiersze, więc przejście CSS by nie zadziałało). */
      if (s.blysk && !s.blysk.pasek && !mniejRuchu()) {
        s.blysk.pasek = true;
        main.querySelectorAll('.blysk .pz i').forEach(i => i.animate([{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], { duration: 200, easing: 'cubic-bezier(.2,.8,.2,1)' }));
      }
      if (wjazd && lista && G.uklad !== 'komp' && !mniejRuchu() && lista.animate)
        lista.animate([{ opacity: 0, transform: 'translateX(' + (wjazd * 24) + 'px)' }, { opacity: 1, transform: 'none' }], { duration: 180, easing: 'cubic-bezier(.23,1,.32,1)' });
      gest(main);
    },
    zmiana(e) {
      const el = e.target, tr = el.closest('[data-pid]');
      if (!tr) return;
      const pid = tr.dataset.pid, d = st().dzien, s = st();
      if (el.classList.contains('pw')) { if (el.checked) s.zazn.add(pid); else s.zazn.delete(pid); G.render(); return; }
      const p = el.dataset.p; if (!p || G.kontrola()) return; /* podgląd: pola są wyłączone, a gdyby nie były — i tak nic nie zmieniamy */
      const w = G.wpis(pid, d), v = el.value.trim();
      const b = w ? Object.assign({}, w) : { pracownik_id: pid, dzien: d, status: 'praca', przerwa_min: G.lok.przerwa, uwagi: '' };
      el.classList.remove('zle'); el.removeAttribute('aria-invalid');
      if (p === 'status') { if (!v) { if (w) { const c = G.zmien([{ pracownik_id: pid, dzien: d, usun: true }]); G.toast('Wyczyszczono wpis', () => G.cofnij(c)); } return; } b.status = v; }
      else if (p === 'uwagi') { if (!w && !v) return; b.uwagi = v; }
      else if (p === 'start' || p === 'koniec') {
        const t = v ? G.parseT(v.replace(/\s*\+1d$/, '')) : null;
        if (v && !t) { el.classList.add('zle'); el.setAttribute('aria-invalid', 'true'); G.toast('Godzina w formacie 7:00 lub 730'); return; }
        b.status = 'praca'; b[p + '_t'] = t; b.godz_podst = 0; b.godz_nadg = 0;
        if (!w && !t) return;
      } else if (p === 'przerwa') {
        const n = v ? parseInt(v, 10) : 0; if (!(n >= 0 && n <= 600)) { el.classList.add('zle'); return; }
        if (!w || !(w.start_t || w.koniec_t)) { el.value = ''; return; } /* przerwa ma sens dopiero przy godzinach od–do */
        b.przerwa_min = n;
      }
      else {
        const n = v ? G.liczba(v) : 0;
        if (n == null || n < 0 || n > 24) { el.classList.add('zle'); return; }
        const mial = !!(b.start_t || b.koniec_t);
        if (mial) { b.godz_podst = 0; b.godz_nadg = 0; }
        b.status = 'praca'; b.start_t = b.koniec_t = null; b.przerwa_min = 0; b[p === 'podst' ? 'godz_podst' : 'godz_nadg'] = n;
        if (G.weekend(d)) { b.godz_podst = 0; b.godz_nadg = n; } /* weekend: jedna wartość, całość to nadgodziny */
        const c = G.zmien([b]); if (mial) G.toast('Wpis ręczny — usunięto godziny od–do', () => G.cofnij(c));
        return;
      }
      G.zmien([b]);
    },
    klawisz(e) {
      const el = e.target;
      if (!G.komp || !el.closest || !el.closest('.tab-dz')) return;
      const tr = el.closest('tr[data-pid]'); if (!tr) return;
      if (el.classList.contains('pw') && !e.ctrlKey && !e.metaKey && !e.altKey) {
        const stt = { p: 'praca', u: 'urlop', c: 'chorobowe', o: 'opieka', n: 'nieobecny', w: 'wolne' }[e.key.toLowerCase()];
        if (stt && !G.zamkniety(st().dzien) && !G.kontrola()) { e.preventDefault(); const w = G.wpis(tr.dataset.pid, st().dzien); const c = G.zmien([stt === 'praca' && w && w.status === 'praca' ? w : { pracownik_id: tr.dataset.pid, dzien: st().dzien, status: stt, uwagi: w ? w.uwagi : '' }]); G.toast(G.nazwa(G.prac(tr.dataset.pid)) + ': ' + G.ST_N[stt].toLowerCase(), () => G.cofnij(c)); }
        return;
      }
      if (!el.dataset.p || el.tagName !== 'INPUT') return;
      if (e.key === 'Escape') { el.value = el.defaultValue; el.classList.remove('zle'); el.blur(); }
      if (e.key === 'Enter') {
        e.preventDefault();
        let nast = tr.nextElementSibling;
        if (!nast || !nast.dataset.pid) { const tb = tr.parentNode.nextElementSibling; nast = tb && tb.querySelector('tr[data-pid]'); }
        const f = nast ? el.dataset.p + nast.dataset.pid : null;
        el.blur();
        if (el.classList.contains('zle')) { el.focus(); return; }
        G.render();
        const c = f && document.querySelector('[data-f="' + f + '"]'); if (c) { c.focus(); c.select(); }
      }
    },
  };

  function arkuszInne() {
    const n = st().zazn.size;
    G.arkusz({
      tytul: 'Inne · ' + n + ' ' + G.odm(n, 'osoba', 'osoby', 'osób'),
      tresc: () => '<div class="kafle-st kafle-64">' + G.STATUSY.map(x => '<button type="button" class="kaf-st" data-a="st" data-v="' + x + '">' + G.plakietka(x) + '<span>' + G.ST_N[x] + '</span></button>').join('') + '</div>' +
        '<div class="kol"><button type="button" class="b b-64 b-dr" data-a="godz" data-v="start">Inna godzina startu</button><button type="button" class="b b-64 b-dr" data-a="godz" data-v="koniec">Inna godzina końca</button>' +
        '<button type="button" class="b b-zle" data-a="wyczysc">Wyczyść wpisy</button></div>',
      akcje: {
        st(el, e, a) { a.zamknij(); G.zbiorczo('status', el.dataset.v); },
        wyczysc(el, e, a) { a.zamknij(); G.zbiorczo('wyczysc'); },
        async godz(el, e, a) {
          const typ = el.dataset.v; a.zamknij();
          const t = await G.wybierzGodzine({ tytul: typ === 'start' ? 'Godzina startu' : 'Godzina końca', wartosc: podpowiedz(typ), domyslna: domyslnaZazn(typ), etykieta: x => 'Ustaw ' + (typ === 'start' ? 'start ' : 'koniec ') + G.fmtT(x) + ' — ' + n + ' ' + G.odm(n, 'osoba', 'osoby', 'osób') });
          if (t) G.zbiorczo(typ, t);
        },
      },
    });
  }

  function kalendarz() {
    let r = +st().dzien.slice(0, 4), m = +st().dzien.slice(5, 7);
    G.arkusz({
      tytul: () => G.fmtMies(r, m), klasa: 'ark-kal',
      tresc: () => {
        const dni = G.listaDni(r, m), dz = G.dzis(), odst = (G.data(dni[0]).getDay() + 6) % 7;
        /* kropka = w tym dniu są już wpisy; miesiąc doczytuje się sam, a po wczytaniu arkusz rysuje się ponownie */
        const sa = {}; Object.keys(G.potrzebny(G.ym(dni[0])).wpisy).forEach(k => { sa[k.slice(-10)] = 1; });
        return '<div class="rzad rzad-r"><button type="button" class="b b-dr" data-a="mm" data-v="-1">' + G.ik('lewo') + ' Poprzedni</button><button type="button" class="b b-dr" data-a="mm" data-v="1">Następny ' + G.ik('prawo') + '</button></div>' +
          '<div class="kal">' + ['pn', 'wt', 'śr', 'cz', 'pt', 'so', 'nd'].map(x => '<span>' + x + '</span>').join('') + Array(odst).fill('<i></i>').join('') +
          dni.map(d => { const sw = G.swieto(d); return '<button type="button" class="kaf' + (G.roboczy(d) ? '' : ' wk') + (d === dz ? ' dzis' : '') + (sa[d] ? ' jest' : '') + '" data-a="dz" data-v="' + d + '"' + (sw ? ' title="' + esc(sw) + '"' : '') + ' aria-label="' + G.fmtDP(d) + (sw ? ' (' + esc(sw) + ')' : '') + (d === dz ? ', dziś' : '') + (sa[d] ? ', są wpisy' : '') + '" aria-pressed="' + (d === st().dzien) + '">' + (+d.slice(8)) + '</button>'; }).join('') + '</div>' +
          (st().dzien === dz ? '' : '<button type="button" class="b b-64 b-gl kal-dz" data-a="dz" data-v="' + dz + '">Dziś</button>');
      },
      akcje: { mm(el, e, a) { const x = G.przesunMies(r, m, +el.dataset.v); r = x[0]; m = x[1]; a.odswiez(); }, dz(el, e, a) { a.zamknij(); D.idz(el.dataset.v); } },
    });
  }

  /* Wpis jednej osoby tylko do czytania (rola kontrola): te same dane co w arkuszu edycji, bez żadnych kontrolek. */
  function podgladWpisu(pid, d) {
    const w = G.wpis(pid, d), wk = G.weekend(d), sw = G.swieto(d);
    const wr = (a, b) => '<div class="dl-w"><dt>' + a + '</dt><dd>' + b + '</dd></div>';
    let h = '<dl class="dl">' + wr('Dzień', G.fmtDP(d) + (sw ? ' · ' + esc(sw) : ''));
    if (!w) return h + wr('Wpis', 'brak wpisu') + '</dl>';
    h += wr('Status', G.plakietka(w.status) + ' ' + G.ST_N[w.status]);
    if (w.status === 'praca') {
      if (w.start_t || w.koniec_t) h += wr('Godziny', (w.start_t ? G.fmtT(w.start_t) : '…') + '–' + (w.koniec_t ? G.fmtT(w.koniec_t) : '…') + (G.nocna(w) ? ' <span class="pl-d">+1 d</span>' : '')) + wr('Przerwa', (w.przerwa_min || 0) + ' min');
      else if (G.reczny(w)) h += wr('Sposób wpisu', 'ręcznie, bez godzin od–do');
      h += wk ? wr('Nadgodziny weekendowe', '<em>' + G.fmtHh(w.godz_nadg) + '</em>') + (w.godz_podst ? wr('Godziny podstawowe', G.fmtHh(w.godz_podst)) : '')
        : wr('Godziny podstawowe', G.fmtHh(w.godz_podst)) + wr('Nadgodziny', w.godz_nadg ? '<em>' + G.fmtHh(w.godz_nadg) + '</em>' : G.fmtHh(0));
    }
    if (w.uwagi) h += wr('Notatka', esc(w.uwagi));
    if (w.zmienil) h += wr('Ostatnia zmiana', esc(w.zmienil) + (w.updated_at ? ' · ' + G.fmtKiedy(w.updated_at) : ''));
    return h + '</dl>' + G.pasekZmiany(w);
  }

  /* Wyliczone godziny w arkuszu osoby; suwak pokazuje ten sam tekst na żywo w trakcie przesuwania. */
  G.wyliczOpis = w => (G.weekend(w.dzien) ? G.fmtHh(w.godz_nadg) + ' nadg. weekendowych' : G.fmtHh(w.godz_podst) + ' podst. + <em>' + G.fmtHh(w.godz_nadg) + ' nadg.</em>') + (G.nocna(w) ? ' <span class="pl-d">+1 d</span> (zmiana nocna)' : '');

  /* ---- arkusz osoby (wpis pojedynczy) ---- */
  G.arkuszOsoby = function (pid, d) {
    const p = G.prac(pid); if (!p) return;
    G.potrzebny(G.ym(d));
    let reczny = G.reczny(G.wpis(pid, d));
    const baza = () => { const w = G.wpis(pid, d); return w ? Object.assign({}, w) : { pracownik_id: pid, dzien: d, status: 'praca', przerwa_min: G.lok.przerwa, uwagi: '' }; };
    const ustaw = (zm, txt) => { const c = G.zmien([Object.assign(baza(), zm)]); if (txt && c.length) G.toast(txt, () => G.cofnij(c)); };
    return G.arkusz({
      tytul: () => esc(G.nazwa(p)) + '<small>' + G.fmtDK(d) + '</small>', klasa: 'ark-os',
      tresc() {
        if (G.kontrola()) return podgladWpisu(pid, d);
        const w = G.wpis(pid, d), zam = G.zamkniety(d), wk = G.weekend(d), dis = zam ? ' disabled' : '';
        let h = (zam ? '<p class="notka">' + G.ik('klodka') + ' Miesiąc zamknięty — podgląd</p>' : '') + '<div class="kafle-st">' + G.STATUSY.map(x => '<button type="button" class="kaf-st st-' + x + '" data-a="st" data-v="' + x + '" aria-pressed="' + (!!w && w.status === x) + '"' + dis + '>' + G.plakietka(x) + '<span>' + G.ST_N[x] + '</span></button>').join('') + '</div>';
        if (!w || w.status === 'praca') {
          h += G.seg('Sposób wpisu', 'tryb', [['od', 'Godziny od–do'], ['recznie', 'Ręcznie']], reczny ? 'recznie' : 'od');
          if (!reczny) {
            const prz = w ? w.przerwa_min : G.lok.przerwa, bezG = !w || !(w.start_t || w.koniec_t), disP = zam || bezG ? ' disabled' : '';
            h += '<div class="pola3"><button type="button" class="pole-b" data-a="czas" data-v="start"' + dis + '><small>Start</small><b>' + (w && w.start_t ? G.fmtT(w.start_t) : '—') + '</b></button>' +
              '<button type="button" class="pole-b" data-a="czas" data-v="koniec"' + dis + '><small>Koniec</small><b>' + (w && w.koniec_t ? G.fmtT(w.koniec_t) : '—') + '</b></button>' +
              '<div class="pole-b pole-prz"><button type="button" class="b b-dr" data-a="prz" data-v="-15" aria-label="Przerwa minus 15 minut"' + disP + '>−15</button><span><small>Przerwa</small><b>' + prz + ' min</b></span><button type="button" class="b b-dr" data-a="prz" data-v="15" aria-label="Przerwa plus 15 minut"' + disP + '>+15</button></div></div>';
          } else {
            const pole = (n, et, v) => '<label class="pole"><span>' + et + '</span><input name="' + n + '" data-p="' + n + '" data-f="' + n + '" inputmode="decimal" autocomplete="off" enterkeyhint="done" value="' + (v ? G.fmtH(v) : '') + '" placeholder="0"' + dis + '></label>';
            h += '<div class="pola2">' + (wk ? pole('rn', 'Nadgodziny weekendowe', w && w.godz_nadg) : pole('rp', 'Godziny podstawowe', w && w.godz_podst) + pole('rn', 'Nadgodziny', w && w.godz_nadg)) + '</div>';
          }
          if (w && (w.godz_podst || w.godz_nadg || (w.start_t && w.koniec_t)))
            h += '<output class="wylicz">' + G.wyliczOpis(w) + '</output>' + (!reczny && zSuwakiem(w, zam) ? G.suwak(w, p) : G.pasekZmiany(w));
          else if (w && (w.start_t || w.koniec_t)) h += '<output class="wylicz">' + (w.start_t ? 'Zmiana trwa — brak godziny końca' : 'Brak godziny startu') + '</output>';
        }
        h += '<label class="pole"><span>Notatka</span><input name="uw" data-p="uw" data-f="uw" maxlength="120" autocomplete="off" enterkeyhint="done" value="' + esc(w ? w.uwagi : '') + '"' + dis + '></label>';
        if (w && !zam) h += '<button type="button" class="b b-zle b-wycz" data-a="wyczysc">Wyczyść wpis</button>';
        if (w && w.zmienil && w.zmienil !== S.nazwa) h += '<p class="notka">Zmienione przez: ' + esc(w.zmienil) + (w.updated_at ? ' ' + G.fmtKiedy(w.updated_at) : '') + '</p>';
        if (S.bledy[G.klucz(pid, d)]) h += '<p class="blad" role="alert">Ten wpis nie został zapisany (' + esc(G.KODY[S.bledy[G.klucz(pid, d)]] || S.bledy[G.klucz(pid, d)]) + ').</p>';
        return h;
      },
      akcje: {
        st(el) {
          const x = el.dataset.v, w = G.wpis(pid, d);
          if (w && w.status === x) return;
          if (x === 'praca') ustaw({ status: 'praca', przerwa_min: G.lok.przerwa });
          else ustaw({ status: x }, w && (w.start_t || w.koniec_t || G.reczny(w)) ? G.ST_N[x] + ' — usunięto godziny' : null);
        },
        tryb(el, e, a) { reczny = el.dataset.v === 'recznie'; a.odswiez(); },
        async czas(el) {
          const typ = el.dataset.v, w = G.wpis(pid, d), z = G.lok.zmiany[p.grupa];
          const t = await G.wybierzGodzine({ tytul: (typ === 'start' ? 'Start · ' : 'Koniec · ') + G.nazwa(p), wartosc: (w && w[typ + '_t']) || (d === G.dzis() ? G.teraz(G.lok.krok) : z[typ === 'start' ? 0 : 1]), domyslna: z[typ === 'start' ? 0 : 1] });
          if (t) { const zm = { status: 'praca', godz_podst: 0, godz_nadg: 0 }; zm[typ + '_t'] = t; ustaw(zm); }
        },
        prz(el) { const w = G.wpis(pid, d); if (!w || !(w.start_t || w.koniec_t)) return; ustaw({ przerwa_min: Math.max(0, Math.min(120, (w.przerwa_min || 0) + +el.dataset.v)) }); },
        wyczysc(el, e, a) { const c = G.zmien([{ pracownik_id: pid, dzien: d, usun: true }]); reczny = false; G.toast('Wyczyszczono wpis: ' + G.nazwa(p), () => G.cofnij(c)); a.zamknij(); },
      },
      zmiana(e) {
        const el = e.target, k = el.dataset.p, v = el.value.trim();
        if (k === 'uw') { if (G.wpis(pid, d) || v) ustaw({ uwagi: v }); return; }
        if (k !== 'rp' && k !== 'rn') return;
        const n = v ? G.liczba(v) : 0;
        el.classList.toggle('zle', n == null || n < 0 || n > 24);
        if (n == null || n < 0 || n > 24) return;
        const w0 = G.wpis(pid, d), zm = { status: 'praca', start_t: null, koniec_t: null, przerwa_min: 0 };
        if (w0 && (w0.start_t || w0.koniec_t)) { zm.godz_podst = 0; zm.godz_nadg = 0; }
        zm[k === 'rp' ? 'godz_podst' : 'godz_nadg'] = n;
        if (G.weekend(d)) zm.godz_podst = 0;
        ustaw(zm);
      },
    });
  };
})();

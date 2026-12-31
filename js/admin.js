/* Godziny — Pracownicy, Ustawienia i linki dostępu, ekran „Więcej" (tylko właściciel). */
(function () {
  'use strict';
  const G = window.G, esc = G.esc, S = G.S;
  const nagl = t => '<header class="nagl"><div class="nagl-w"><h1 class="nagl-t nagl-s">' + t + '</h1><span class="rozp"></span>' + G.pigulka() + '</div></header>';
  const ROLA = { wlasciciel: 'Właściciel', kierownik: 'Kierownik produkcji' };

  G.widoki.wiecej = {
    render: () => nagl('Więcej') + '<ul class="wiersze menu"><li><button type="button" data-a="idz" data-v="prac">' + G.ik('prac') + '<span>Pracownicy</span>' + G.ik('prawo') + '</button></li><li><button type="button" data-a="idz" data-v="ust">' + G.ik('ust') + '<span>Ustawienia i linki</span>' + G.ik('prawo') + '</button></li></ul>',
    akcje: {},
  };

  /* ---------- Pracownicy ---------- */
  const wierszP = p => '<li><button type="button" data-a="edytuj" data-v="' + p.id + '"><span class="w-n">' + esc(G.nazwa(p)) + '</span><span class="w-st' + (p.stawka == null ? ' brak-st' : '') + '">' + (p.stawka == null ? 'brak stawki' : G.fmtLiczba(p.stawka, 2) + '\u00a0zł/h') + '</span>' + G.ik('prawo') + '</button></li>';
  G.widoki.prac = {
    render() {
      if (!G.wlasciciel()) return '';
      let h = nagl('Pracownicy');
      if (!S.prac.length) return h + '<div class="pusto"><p>Nie ma jeszcze pracowników</p><button type="button" class="b b-64 b-gl" data-a="nowy">Dodaj pierwszą osobę</button></div>';
      h += '<div class="narz"><button type="button" class="b b-gl" data-a="nowy">' + G.ik('plus') + ' Dodaj pracownika</button></div>';
      G.GRUPY.forEach(g => { const l = S.prac.filter(p => p.aktywny && p.grupa === g); if (l.length) h += '<section class="gr"><h2 class="gr-n">' + G.GRUPA_N[g] + ' · ' + l.length + '</h2><ul class="wiersze lista-p">' + l.map(wierszP).join('') + '</ul></section>'; });
      const ar = S.prac.filter(p => !p.aktywny);
      if (ar.length) h += '<details class="arch"><summary>Archiwum (' + ar.length + ')</summary><ul class="wiersze lista-p">' + ar.map(wierszP).join('') + '</ul></details>';
      return h;
    },
    akcje: { nowy() { arkuszPrac(null); }, edytuj(el) { arkuszPrac(G.prac(el.dataset.v)); } },
  };
  function przyjmij(j) {
    if (!j || !j.pracownik) return false;
    const p = j.pracownik; if (p.stawka != null) p.stawka = +p.stawka;
    const i = S.prac.findIndex(x => x.id === p.id);
    if (i >= 0) S.prac[i] = p; else S.prac.push(p);
    G.sortPrac(S.prac); return true;
  }
  function arkuszPrac(p) {
    const f = p ? { imie: p.imie, nazwisko: p.nazwisko, grupa: p.grupa, stawka: p.stawka == null ? '' : G.fmtH(p.stawka) } : { imie: '', nazwisko: '', grupa: 'produkcja', stawka: '' };
    let blad = '', trwa = false;
    G.arkusz({
      tytul: p ? esc(G.nazwa(p)) : 'Nowy pracownik',
      tresc() {
        const pole = (n, et, dod) => '<label class="pole"><span>' + et + '</span><input name="' + n + '" data-f="' + n + '" value="' + esc(f[n]) + '" autocomplete="off" ' + (dod || '') + '></label>';
        return '<form data-form="prac"><div class="pola2">' + pole('nazwisko', 'Nazwisko', 'required autocapitalize="words"' + (p ? '' : ' autofocus')) + pole('imie', 'Imię', 'autocapitalize="words"') + '</div>' +
          '<div class="pole"><span id="etgr">Grupa</span><div class="kafle-3" role="radiogroup" aria-labelledby="etgr">' + G.GRUPY.map(g => '<button type="button" class="kaf" role="radio" aria-checked="' + (f.grupa === g) + '" data-a="gr" data-v="' + g + '">' + G.GRUPA_N[g] + '</button>').join('') + '</div></div>' +
          pole('stawka', 'Stawka zł/h', 'inputmode="decimal" placeholder="np. 32,00"') +
          (blad ? '<p class="blad" role="alert">' + blad + '</p>' : '') +
          '<button type="submit" class="b b-64 b-gl"' + (trwa ? ' disabled' : '') + '>' + (p ? 'Zapisz zmiany' : 'Dodaj pracownika') + '</button></form>' +
          (p ? '<div class="rzad rzad-r"><span>Kolejność na liście</span><span class="rzad"><button type="button" class="b b-dr b-ik" data-a="kol" data-v="-1" aria-label="Przesuń wyżej">' + G.ik('gora') + '</button><button type="button" class="b b-dr b-ik" data-a="kol" data-v="1" aria-label="Przesuń niżej">' + G.ik('dol') + '</button></span></div>' +
            '<button type="button" class="b ' + (p.aktywny ? 'b-zle' : 'b-dr') + '" data-a="arch">' + (p.aktywny ? 'Przenieś do archiwum' : 'Przywróć z archiwum') + '</button><p class="notka">Osoba w archiwum znika z ekranu Dzień, ale zostaje w miesiącach, w których ma wpisy.</p>' : '');
      },
      zmiana(e) { const n = e.target.name; if (n in f) f[n] = e.target.value; },
      akcje: {
        gr(el, e, a) { a.el.querySelectorAll('input[name]').forEach(i => { f[i.name] = i.value; }); f.grupa = el.dataset.v; a.odswiez(); },
        async arch(el, e, a) { if (przyjmij(await G.wykonaj('godz_pracownik_zapisz', { p_dane: { id: p.id, aktywny: !p.aktywny } }))) { a.zamknij(); G.render(); G.toast(p.aktywny ? 'Przeniesiono do archiwum' : 'Przywrócono'); } },
        async kol(el, e, a) {
          const l = S.prac.filter(x => x.aktywny === p.aktywny && x.grupa === p.grupa), i = l.findIndex(x => x.id === p.id), j = i + +el.dataset.v;
          if (j < 0 || j >= l.length) return;
          const nowa = l.slice(); nowa.splice(i, 1); nowa.splice(j, 0, l[i]);
          for (let n = 0; n < nowa.length; n++) if (nowa[n].kolejnosc !== n + 1) { if (!przyjmij(await G.wykonaj('godz_pracownik_zapisz', { p_dane: { id: nowa[n].id, kolejnosc: n + 1 } }))) break; }
          p = G.prac(p.id) || p; G.render();
        },
      },
      async wyslanie(e, a) {
        a.el.querySelectorAll('input[name]').forEach(i => { f[i.name] = i.value; });
        const st = f.stawka.trim() ? G.liczba(f.stawka) : null;
        blad = !f.nazwisko.trim() ? 'Wpisz nazwisko.' : (f.stawka.trim() && !(st >= 0 && st < 1000)) ? 'Stawka musi być liczbą, np. 32,50.' : '';
        if (blad || trwa) { a.odswiez(); return; }
        const d = { nazwisko: f.nazwisko.trim(), imie: f.imie.trim(), grupa: f.grupa, stawka: st };
        if (p) d.id = p.id; else { d.aktywny = true; d.kolejnosc = S.prac.filter(x => x.grupa === f.grupa).reduce((m, x) => Math.max(m, x.kolejnosc || 0), 0) + 1; }
        trwa = true; a.odswiez();
        const ok = przyjmij(await G.wykonaj('godz_pracownik_zapisz', { p_dane: d }, 'Nie udało się zapisać pracownika'));
        trwa = false;
        if (!ok) { a.odswiez(); return; }
        a.zamknij(); G.render(); G.wczytajPods(); G.toast(p ? 'Zapisano' : 'Dodano: ' + d.nazwisko + ' ' + d.imie);
      },
    });
  }

  /* ---------- Ustawienia i linki ---------- */
  const adres = t => location.origin + location.pathname + '#k=' + t;
  const tekstWA = l => 'Twój link do aplikacji Godziny: ' + l;
  function arkuszLinku(nazwa, token) {
    const l = adres(token);
    G.arkusz({
      tytul: 'Nowy link: ' + esc(nazwa),
      tresc: () => '<p class="ark-p">Ten link widać <b>tylko teraz</b>. Wyślij go od razu — po zamknięciu okna nie da się go odczytać, można tylko wygenerować nowy.</p>' +
        '<label class="pole"><span>Link dostępu</span><textarea class="link-pole" data-f="lnk" rows="3" readonly>' + esc(l) + '</textarea></label>' +
        '<div class="kol"><a class="b b-64 b-gl" href="https://wa.me/?text=' + encodeURIComponent(tekstWA(l)) + '" target="_blank" rel="noopener noreferrer">Wyślij WhatsAppem</a><button type="button" class="b b-64 b-dr" data-a="kop">' + G.ik('kopiuj') + ' Kopiuj</button></div>',
      akcje: { kop() { G.kopiuj(l); } },
    });
  }
  async function wczytajDostepy() {
    try {
      const j = await G.rpc('godz_dostep_lista', {}); S.dostepy = j.dostepy || [];
      /* Każde wywołanie odświeża „ostatnio" tokenu, którym się przedstawiamy — najświeższy aktywny dostęp właściciela to ten z tego urządzenia. */
      let moj = null;
      S.dostepy.forEach(d => { if (d.aktywny && d.rola === 'wlasciciel' && d.ostatnio && (!moj || d.ostatnio > moj.ostatnio)) moj = d; });
      S.mojDostep = moj ? moj.id : null;
    } catch (e) { if (e.kod === 'BRAK_DOSTEPU') G.brakDostepu('zly'); if (!S.dostepy) S.dostepy = null; }
    G.odswiez();
  }
  let nowaRola = 'kierownik';
  G.widoki.ust = {
    wejscie() { wczytajDostepy(); },
    render() {
      if (!G.wlasciciel()) return '';
      const u = S.ust, l = G.lok, on = navigator.onLine;
      const pole = (n, et, v, dod) => '<label class="pole"><span>' + et + '</span><input data-u="' + n + '" data-f="' + n + '" value="' + esc(v) + '" autocomplete="off" ' + (dod || 'inputmode="decimal"') + '></label>';
      let h = nagl('Ustawienia i linki') + '<div class="ust">';
      h += '<section class="karta"><h2>Czas pracy</h2><div class="pola2">' + pole('norma_dzienna', 'Norma dzienna (h)', G.fmtH(u.norma_dzienna)) + pole('przerwa', 'Domyślna przerwa (min)', l.przerwa, 'inputmode="numeric"') + '</div>' +
        '<div class="pole"><span id="etkr">Zaokrąglanie godziny „teraz"</span>' + G.seg('Zaokrąglanie', 'krok', [['5', '5 min'], ['15', '15 min'], ['30', '30 min']], String(l.krok)) + '</div>' +
        '<h3>Domyślne godziny zmiany</h3>' + G.GRUPY.map(g => '<div class="pola3z"><span>' + G.GRUPA_N[g] + '</span>' + pole('zs_' + g, 'Start', G.fmtT(l.zmiany[g][0]), 'inputmode="numeric"') + pole('zk_' + g, 'Koniec', G.fmtT(l.zmiany[g][1]), 'inputmode="numeric"') + '</div>').join('') +
        '<p class="notka">Norma dzienna obowiązuje wszystkich. Przerwa, zaokrąglanie i godziny zmian są zapamiętane na tym urządzeniu.</p></section>';
      h += '<section class="karta"><h2>Stawki</h2><div class="pola2">' + pole('mnoznik_nadg', 'Mnożnik nadgodzin', G.fmtH(u.mnoznik_nadg)) + pole('mnoznik_weekend', 'Mnożnik weekendowy', G.fmtH(u.mnoznik_weekend)) + '</div></section>';
      h += '<section class="karta"><h2>Wygląd</h2><div class="pole"><span>Motyw</span>' + G.seg('Motyw', 'motyw', [['light', 'Jasny'], ['dark', 'Ciemny'], ['system', 'Jak w systemie']], l.motyw) + '</div></section>';
      h += '<section class="karta"><h2>Linki dostępu</h2><p class="notka">Każda osoba wchodzi swoim linkiem, bez hasła. Link widać tylko raz, przy utworzeniu. Zgubiony? Wygeneruj nowy — stary przestanie działać.</p>';
      if (!S.dostepy) h += on ? G.szkielet(2) : '<p class="notka">Lista linków wymaga połączenia z internetem.</p>';
      else {
        const akt = S.dostepy.filter(d => d.aktywny), wyl = S.dostepy.length - akt.length;
        h += '<ul class="lista-d">' + akt.map(d => '<li><div><b>' + esc(d.nazwa || '—') + '</b><small>' + (ROLA[d.rola] || esc(d.rola)) + (d.id === S.mojDostep ? ' · to urządzenie' : '') + ' · ostatnio użyty: ' + G.fmtKiedy(d.ostatnio) + '</small></div><div class="rzad"><button type="button" class="b b-dr" data-a="nowyLink" data-v="' + d.id + '"' + (on ? '' : ' disabled') + '>Unieważnij i wygeneruj nowy</button><button type="button" class="b b-zle" data-a="wylacz" data-v="' + d.id + '"' + (on ? '' : ' disabled') + '>Wyłącz</button></div></li>').join('') + '</ul>' + (wyl ? '<p class="notka">Wyłączone linki: ' + wyl + '</p>' : '');
      }
      h += '<form class="form-d" data-form="dostep"><h3>Dodaj dostęp</h3><label class="pole"><span>Imię lub nazwa</span><input name="nazwa" data-f="dn" data-zach maxlength="60" autocomplete="off" required></label><div class="pole"><span>Rola</span>' + G.seg('Rola', 'rola', [['kierownik', 'Kierownik produkcji'], ['wlasciciel', 'Właściciel']], nowaRola) + '</div><button type="submit" class="b b-gl"' + (on ? '' : ' disabled') + '>' + G.ik('plus') + ' Dodaj dostęp</button></form></section>';
      h += '<section class="karta"><h2>To urządzenie</h2><p>Zalogowano: <b>' + esc(S.nazwa) + '</b> · twój dostęp: <b>…' + esc(String(G.token || '').slice(-4)) + '</b>' + (G.demo ? ' · <b>tryb demo</b>' : '') + '</p><div class="rzad"><button type="button" class="b b-zle" data-a="wyloguj">Wyloguj to urządzenie</button></div><p class="notka">Godziny, wersja ' + G.wersja + '</p></section></div>';
      return h;
    },
    akcje: {
      krok(el) { G.lok.krok = +el.dataset.v; G.zapiszLok(); G.render(); },
      motyw(el) { G.motyw(el.dataset.v); G.render(); },
      rola(el) { nowaRola = el.dataset.v; G.render(); },
      async nowyLink(el) {
        const d = S.dostepy.find(x => x.id === el.dataset.v); if (!d) return;
        if (!await G.potwierdz({ tytul: 'Nowy link: ' + (d.nazwa || ''), tekst: 'Stary link przestanie działać od razu.', tak: 'Unieważnij', niebezp: true })) return;
        const j = await G.wykonaj('godz_dostep_nowy', { p_rola: d.rola, p_nazwa: d.nazwa }, 'Nie udało się utworzyć linku'); if (!j) return;
        await G.wykonaj('godz_dostep_wylacz', { p_id: d.id }, 'Nowy link utworzony, ale starego nie udało się wyłączyć');
        /* Unieważniony link mógł być linkiem TEGO urządzenia. Wtedy przechodzimy na nowy token, zanim cokolwiek
           wywoła BRAK_DOSTEPU — inaczej okno z jedynym egzemplarzem nowego linku zniknęłoby razem z dostępem. */
        let wlasny = false;
        try { await G.rpc('godz_dostep_lista', {}); } catch (e) { wlasny = e.kod === 'BRAK_DOSTEPU'; }
        if (wlasny) { G.ustawToken(j.token); G.toast('To był link tego urządzenia — przełączono je na nowy'); }
        arkuszLinku(d.nazwa, j.token); wczytajDostepy();
      },
      async wylacz(el) {
        const d = S.dostepy.find(x => x.id === el.dataset.v); if (!d) return;
        if (!await G.potwierdz({ tytul: 'Wyłączyć dostęp: ' + (d.nazwa || '') + '?', tekst: 'Link tej osoby przestanie działać od razu.' + (d.id === S.mojDostep ? ' <b>To jest dostęp tego urządzenia — po wyłączeniu zostaniesz wylogowany.</b>' : ''), tak: 'Wyłącz', niebezp: true })) return;
        if (await G.wykonaj('godz_dostep_wylacz', { p_id: d.id }, 'Nie udało się wyłączyć')) { G.toast('Dostęp wyłączony'); wczytajDostepy(); }
      },
      async wyloguj() {
        const n = S.kolejka.length;
        if (!await G.potwierdz({ tytul: 'Wylogować to urządzenie?', tekst: 'Żeby wejść ponownie, potrzebny będzie link dostępu.' + (n ? ' <b>Uwaga: ' + n + ' niewysłanych zmian zostanie w pamięci i wyśle się po ponownym wejściu.</b>' : ''), tak: 'Wyloguj', niebezp: true })) return;
        G.brakDostepu('wylog');
      },
    },
    async zmiana(e) {
      const el = e.target, n = el.dataset.u; if (!n) return;
      const v = el.value.trim(); el.classList.remove('zle');
      if (n === 'przerwa') { const x = parseInt(v || '0', 10); if (!(x >= 0 && x <= 120)) return el.classList.add('zle'); G.lok.przerwa = x; G.zapiszLok(); return; }
      if (n.slice(0, 2) === 'zs' || n.slice(0, 2) === 'zk') { const t = G.parseT(v); if (!t) return el.classList.add('zle'); G.lok.zmiany[n.slice(3)][n[1] === 's' ? 0 : 1] = t; G.zapiszLok(); el.value = G.fmtT(t); return; }
      const x = G.liczba(v), ok = n === 'norma_dzienna' ? x > 0 && x <= 24 : x >= 1 && x <= 5;
      if (!ok) return el.classList.add('zle');
      const d = {}; d[n] = x;
      const j = await G.wykonaj('godz_ustawienia_zapisz', { p_dane: d }, 'Nie udało się zapisać ustawień');
      if (j && j.ustawienia) { Object.keys(j.ustawienia).forEach(k => { if (k in S.ust) S.ust[k] = +j.ustawienia[k]; }); G.toast('Zapisano ustawienia'); G.wczytajPods(); Object.keys(S.mies).forEach(k => { if (n === 'norma_dzienna') G.wczytajMies(k, true); }); }
    },
    async wyslanie(e) {
      const f = e.target; if (f.dataset.form !== 'dostep') return;
      const nazwa = f.nazwa.value.trim(); if (!nazwa) return;
      const j = await G.wykonaj('godz_dostep_nowy', { p_rola: nowaRola, p_nazwa: nazwa }, 'Nie udało się utworzyć linku'); if (!j) return;
      f.reset(); arkuszLinku(nazwa, j.token); wczytajDostepy();
    },
  };
})();

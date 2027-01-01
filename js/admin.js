/* Godziny — Pracownicy, Ustawienia i linki dostępu, ekran „Więcej" (tylko właściciel). */
(function () {
  'use strict';
  const G = window.G, esc = G.esc, S = G.S;
  const nagl = t => '<header class="nagl"><div class="nagl-w"><h1 class="nagl-t nagl-s">' + t + '</h1><span class="rozp"></span>' + G.pigulka() + '</div></header>';
  const ROLA = { wlasciciel: 'Właściciel', kierownik: 'Kierownik produkcji', kontrola: 'Kontrola (podgląd)' };
  /* Role do wyboru przy nowym linku: nazwa i jedno zdanie o tym, co dana osoba zobaczy i co może zmienić. */
  const ROLE = [
    ['kierownik', 'Kierownik produkcji', 'Wpisuje godziny grupy Produkcja. Nie widzi stawek ani kwot.'],
    ['kontrola', 'Kontrola (podgląd, widzi stawki)', 'Widzi wszystko, także stawki, kwoty i zaliczki, ale niczego nie może zmienić.'],
    ['wlasciciel', 'Właściciel', 'Widzi i zmienia wszystko: godziny, stawki, zaliczki, pracowników i linki.'],
  ];

  G.widoki.wiecej = {
    render: () => nagl('Więcej') + '<ul class="wiersze menu"><li><button type="button" data-a="idz" data-v="prac">' + G.ik('prac') + '<span>Pracownicy</span>' + G.ik('prawo') + '</button></li><li><button type="button" data-a="idz" data-v="ust">' + G.ik('ust') + '<span>Ustawienia i linki</span>' + G.ik('prawo') + '</button></li></ul>',
    akcje: {},
  };

  /* ---------- Pracownicy ----------
     Dodanie osoby: przycisk „Dodaj pracownika" → krótki arkusz. Wyłączenie: przełącznik „Pracuje" przy osobie
     (jedno potwierdzenie, „Cofnij" w toaście). Nikogo się nie kasuje: baza ma tylko pole „aktywny"
     (godz_pracownik_zapisz), więc historia godzin zostaje. Wyłączeni są w zwiniętej sekcji „Już nie pracują". */
  const PROG_SZUK = 8; /* wyszukiwarka dopiero przy dłuższej liście */
  let szuk = '', archOtw = false, nowyId = null, trwaP = false, ostGrupa = '';
  const BLAD_GR = 'Wybierz grupę.';
  const bezOgonkow = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ł/g, 'l').replace(/\s+/g, ' ').trim();
  const stawkaP = p => p.stawka == null ? '<span class="pl-d">brak stawki</span>' : G.fmtLiczba(p.stawka, 2) + '\u00a0zł/h';
  const wierszP = p => {
    const n = esc(G.nazwa(p));
    return '<li data-szuk="' + esc(bezOgonkow(G.nazwa(p))) + '" data-pid="' + p.id + '"><button type="button" class="p-os" data-a="edytuj" data-v="' + p.id + '" aria-label="' + n + ' — zmień dane"><span class="w-n">' + n + '<small>' + stawkaP(p) + '</small></span></button>' +
      (p.aktywny
        ? '<button type="button" class="przel" role="switch" aria-checked="true" data-a="przel" data-v="' + p.id + '" aria-label="Pracuje: ' + n + '"><i aria-hidden="true"></i><span aria-hidden="true">Pracuje</span></button>'
        : '<button type="button" class="b b-dr p-przyw" data-a="przel" data-v="' + p.id + '" aria-label="Przywróć: ' + n + '">Przywróć</button>') + '</li>';
  };
  /* Filtr działa na gotowej liście (bez rysowania od nowa), żeby klawiatura telefonu nie chowała się przy każdej literze. */
  function filtrujP(korzen) {
    const q = bezOgonkow(szuk); let ile = 0;
    korzen.querySelectorAll('[data-gr]').forEach(s => {
      let n = 0;
      s.querySelectorAll('li[data-szuk]').forEach(li => { const ok = !q || li.dataset.szuk.indexOf(q) >= 0; li.hidden = !ok; if (ok) n++; });
      s.hidden = !!q && !n; ile += n;
      const zw = s.querySelector('[data-zwin]'); if (zw) zw.hidden = !(archOtw || q);
    });
    const nic = korzen.querySelector('.p-nic'); if (nic) nic.hidden = !q || ile > 0;
  }
  document.addEventListener('input', e => {
    const t = e.target; if (!t || !t.dataset || t.dataset.f !== 'szukP') return;
    szuk = t.value; const m = document.getElementById('ekran'); if (m) filtrujP(m);
  });
  /* Po zmianie „pracuje / nie pracuje" wiersz przenosi się do innej sekcji. Gdy fokus przepadł (wiersz trafił do zwiniętej
     sekcji albo kliknięto „Cofnij" w toaście), idzie za osobą, a gdy jej nie widać — na nagłówek „Już nie pracują". */
  function fokusPo(id) {
    if (G.stan.widok !== 'prac' || G.arkusze.length) return;
    const ae = document.activeElement, m = document.getElementById('ekran');
    if (!m || (ae && ae !== document.body && document.contains(ae))) return;
    const w = m.querySelector('li[data-pid="' + id + '"] .p-os'), cel = w && w.offsetParent !== null ? w : m.querySelector('.p-arch-b');
    if (cel) cel.focus({ preventScroll: true });
  }
  /* Wyłączenie pyta raz; „Cofnij" w toaście odwraca zmianę już bez pytania. */
  async function ustawAktywny(p, akt, bezPytania) {
    if (!p || trwaP) return false;
    const n = G.nazwa(p);
    if (!akt && !bezPytania && !await G.potwierdz({ tytul: n + ' — już nie pracuje?', tekst: 'Zniknie z list do wpisywania godzin. Godziny, które już ma, zostają w miesiącach i w rozliczeniu. W każdej chwili można przywrócić.', tak: 'Tak, już nie pracuje', niebezp: true })) return false;
    trwaP = true;
    const ok = przyjmij(await G.wykonaj('godz_pracownik_zapisz', { p_dane: { id: p.id, aktywny: akt } }, akt ? 'Nie udało się przywrócić' : 'Nie udało się wyłączyć'));
    trwaP = false;
    if (!ok) return false;
    if (!akt) G.stan.zazn.delete(p.id);
    G.render(); fokusPo(p.id);
    G.toast(akt ? 'Przywrócono: ' + n : n + ' — już nie pracuje', () => { ustawAktywny(G.prac(p.id), !akt, true); });
    return true;
  }
  G.widoki.prac = {
    wejscie() { szuk = ''; archOtw = false; nowyId = null; },
    render() {
      if (!G.wlasciciel()) return '';
      let h = nagl('Pracownicy');
      if (!S.prac.length) return h + '<div class="pusto"><p>Nie ma jeszcze pracowników</p><button type="button" class="b b-64 b-gl" data-a="nowy">' + G.ik('plus') + ' Dodaj pierwszą osobę</button></div>';
      const akt = S.prac.filter(p => p.aktywny), ar = S.prac.filter(p => !p.aktywny), bezSt = akt.filter(p => p.stawka == null).length;
      h += '<div class="p-lista"><div class="p-gora"><button type="button" class="b b-64 b-gl" data-a="nowy">' + G.ik('plus') + ' Dodaj pracownika</button>' +
        (S.prac.length > PROG_SZUK ? '<label class="pole p-szuk"><span class="sr">Szukaj pracownika</span><input type="search" data-f="szukP" value="' + esc(szuk) + '" placeholder="Szukaj: nazwisko lub imię" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="search"></label>' : '') + '</div>';
      if (bezSt) h += '<p class="p-uw">' + bezSt + ' ' + G.odm(bezSt, 'osoba nie ma', 'osoby nie mają', 'osób nie ma') + ' stawki. Stuknij osobę, żeby ją wpisać.</p>';
      if (!akt.length) h += '<p class="notka">Nikt teraz nie pracuje. Dodaj osobę albo przywróć kogoś z listy niżej.</p>';
      G.GRUPY.forEach(g => { const l = akt.filter(p => p.grupa === g); if (l.length) h += '<section class="gr" data-gr><h2 class="gr-n">' + G.GRUPA_N[g] + ' · ' + l.length + '</h2><ul class="wiersze lista-os">' + l.map(wierszP).join('') + '</ul></section>'; });
      h += '<p class="pusto p-nic" hidden>Nie ma takiej osoby</p>';
      if (ar.length) h += '<section class="p-arch" data-gr><button type="button" class="p-arch-b" data-a="arch" aria-expanded="' + archOtw + '"><span class="troj" aria-hidden="true"></span>Już nie pracują (' + ar.length + ')</button>' +
        '<div data-zwin' + (archOtw ? '' : ' hidden') + '><ul class="wiersze lista-os">' + ar.map(wierszP).join('') + '</ul><p class="notka">Ich godziny zostają w miesiącach, w których pracowali.</p></div></section>';
      return h + '</div>';
    },
    po(main) {
      filtrujP(main);
      if (!nowyId) return;
      const li = main.querySelector('li[data-pid="' + nowyId + '"]'); nowyId = null;
      if (li) { li.classList.add('blysk'); try { li.scrollIntoView({ block: 'center' }); } catch (e) { /* nic */ } }
    },
    akcje: {
      nowy() { arkuszPrac(null); },
      edytuj(el) { const p = G.prac(el.dataset.v); if (p) arkuszPrac(p); },
      arch() { archOtw = !archOtw; G.render(); },
      przel(el) { const p = G.prac(el.dataset.v); if (p) ustawAktywny(p, !p.aktywny); },
    },
  };
  /* Zwraca przyjętą osobę (albo null, gdy zapis się nie udał). */
  function przyjmij(j) {
    if (!j || !j.pracownik) return null;
    const p = j.pracownik; if (p.stawka != null) p.stawka = +p.stawka;
    const i = S.prac.findIndex(x => x.id === p.id);
    if (i >= 0) S.prac[i] = p; else S.prac.push(p);
    G.sortPrac(S.prac); return p;
  }
  function arkuszPrac(p) {
    const f = p ? { imie: p.imie || '', nazwisko: p.nazwisko, grupa: p.grupa, stawka: p.stawka == null ? '' : G.fmtH(p.stawka) } : { imie: '', nazwisko: '', grupa: ostGrupa, stawka: '' }; /* kolejna nowa osoba: grupa jak u poprzednio dodanej */
    let blad = '', zle = '', trwa = false, kolTrwa = false, dubel = '';
    const zPol = a => a.el.querySelectorAll('input[name]').forEach(i => { f[i.name] = i.value; });
    /* Stawka: same cyfry, najwyżej dwa miejsca po przecinku lub kropce („32", „32,5", „32.50", także „32,50 zł"). Puste = bez stawki. */
    const czytajStawke = s => { const t = String(s).replace(/\s/g, '').replace(/zł(\/h)?$/i, ''); return /^\d{1,3}([.,]\d{1,2})?$/.test(t) ? +t.replace(',', '.') : null; };
    G.arkusz({
      tytul: () => p ? esc(G.nazwa(p)) : 'Nowy pracownik',
      tresc() {
        const pole = (n, et, dod) => '<label class="pole"><span>' + et + '</span><input name="' + n + '" data-f="' + n + '" value="' + esc(f[n]) + '" autocomplete="off" aria-describedby="pracBlad"' + (zle === n ? ' class="zle" aria-invalid="true" ' : ' ') + (dod || '') + '></label>';
        return '<form data-form="prac" novalidate><div class="pola2">' + pole('nazwisko', 'Nazwisko', 'autocapitalize="words" autocorrect="off" enterkeyhint="next" maxlength="60"' + (p ? '' : ' autofocus')) + pole('imie', 'Imię', 'autocapitalize="words" autocorrect="off" enterkeyhint="next" maxlength="60"') + '</div>' +
          '<div class="pole"><span id="etgr">Grupa</span><div class="kafle-3 kafle-gr" role="radiogroup" aria-labelledby="etgr">' + G.GRUPY.map(g => '<button type="button" class="kaf" role="radio" aria-checked="' + (f.grupa === g) + '" data-a="gr" data-v="' + g + '">' + G.GRUPA_N[g] + '</button>').join('') + '</div></div>' +
          pole('stawka', 'Stawka zł/h' + (p ? '' : ' — można wpisać później'), 'inputmode="decimal" enterkeyhint="done" placeholder="np. 32,50"') +
          '<p class="blad" id="pracBlad" role="alert">' + blad + '</p>' +
          '<button type="submit" class="b b-64 b-gl"' + (trwa ? ' disabled' : '') + '>' + (trwa ? 'Zapisuję…' : p ? 'Zapisz zmiany' : 'Dodaj pracownika') + '</button></form>' +
          (p ? '<div class="rzad rzad-r"><span>Kolejność na liście</span><span class="rzad"><button type="button" class="b b-dr b-ik" data-a="kol" data-v="-1" aria-label="Przesuń wyżej">' + G.ik('gora') + '</button><button type="button" class="b b-dr b-ik" data-a="kol" data-v="1" aria-label="Przesuń niżej">' + G.ik('dol') + '</button></span></div>' +
            '<button type="button" class="b ' + (p.aktywny ? 'b-zle' : 'b-dr') + '" data-a="akt">' + (p.aktywny ? 'Już nie pracuje' : 'Przywróć do pracy') + '</button><p class="notka">' + (p.aktywny ? 'Osoba, która już nie pracuje, znika z list do wpisywania godzin. Jej godziny zostają w miesiącach, w których pracowała.' : 'Ta osoba teraz nie pracuje. Jej godziny zostają w miesiącach, w których pracowała.') + '</p>' : '');
      },
      zmiana(e) { const n = e.target.name; if (n in f) f[n] = e.target.value; },
      akcje: {
        gr(el, e, a) { zPol(a); f.grupa = el.dataset.v; if (blad === BLAD_GR) { blad = ''; zle = ''; } a.odswiez(); },
        /* Stan osoby zawsze świeży z listy (po „Cofnij" albo zmianie kolejności obiekt p mógł się zestarzeć); nic w trakcie innego zapisu. */
        async akt(el, e, a) { if (trwa || kolTrwa) return; const t = G.prac(p.id) || p; if (await ustawAktywny(t, !t.aktywny)) { a.zamknij(); fokusPo(t.id); } },
        async kol(el, e, a) {
          if (trwa || kolTrwa) return; /* szybkie drugie stuknięcie nie może puścić drugiej serii zapisów na starej kolejności */
          p = G.prac(p.id) || p;
          const l = S.prac.filter(x => x.aktywny === p.aktywny && x.grupa === p.grupa), i = l.findIndex(x => x.id === p.id), j = i + +el.dataset.v;
          if (i < 0 || j < 0 || j >= l.length) return;
          const nowa = l.slice(); nowa.splice(i, 1); nowa.splice(j, 0, l[i]);
          kolTrwa = true;
          try { for (let n = 0; n < nowa.length; n++) if (nowa[n].kolejnosc !== n + 1) { if (!przyjmij(await G.wykonaj('godz_pracownik_zapisz', { p_dane: { id: nowa[n].id, kolejnosc: n + 1 } }))) break; } }
          finally { kolTrwa = false; }
          p = G.prac(p.id) || p; G.render();
        },
      },
      async wyslanie(e, a) {
        if (trwa || kolTrwa) return;
        zPol(a);
        const nazw = f.nazwisko.trim(), imie = f.imie.trim(), maSt = !!f.stawka.trim(), st = maSt ? czytajStawke(f.stawka) : null;
        blad = !nazw ? 'Wpisz nazwisko.' : !f.grupa ? BLAD_GR : maSt && st == null ? 'Stawka musi być liczbą, np. 32,50.' : '';
        zle = !blad ? '' : !nazw ? 'nazwisko' : !f.grupa ? 'grupa' : 'stawka';
        /* Ta sama osoba dodana drugi raz rozbija godziny na dwa wiersze — pytamy raz, drugie stuknięcie dodaje mimo to. */
        if (!blad && !p) {
          const kl = bezOgonkow(nazw + ' ' + imie), jest = S.prac.find(x => bezOgonkow(G.nazwa(x)) === kl);
          if (jest && dubel !== kl) { dubel = kl; blad = (jest.aktywny ? 'Taka osoba już jest na liście.' : 'Taka osoba jest w „Już nie pracują” — tam można ją przywrócić.') + ' Jeśli to ktoś inny, stuknij jeszcze raz „Dodaj pracownika”.'; }
        }
        if (blad) {
          a.odswiez();
          /* Fokus na błędnym polu (przy grupie: na pierwszym kaflu), żeby od razu dało się poprawić. */
          const nf = zle === 'grupa' ? a.el.querySelector('.kafle-gr .kaf') : zle ? a.el.querySelector('input[name="' + zle + '"]') : null;
          if (nf) nf.focus();
          return;
        }
        const d = { nazwisko: nazw, imie: imie, grupa: f.grupa, stawka: st };
        if (p) d.id = p.id; else { d.aktywny = true; d.kolejnosc = S.prac.filter(x => x.grupa === f.grupa).reduce((m, x) => Math.max(m, x.kolejnosc || 0), 0) + 1; }
        trwa = true; a.odswiez();
        const nowy = przyjmij(await G.wykonaj('godz_pracownik_zapisz', { p_dane: d }, 'Nie udało się zapisać pracownika'));
        trwa = false;
        if (!nowy) { a.odswiez(); return; }
        if (!p) { szuk = ''; nowyId = nowy.id; ostGrupa = nowy.grupa; }
        a.zamknij(); G.render(); G.wczytajPods();
        G.toast(p ? 'Zapisano: ' + G.nazwa(nowy) : 'Dodano: ' + G.nazwa(nowy) + (nowy.stawka == null ? ' — bez stawki' : ''));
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
      h += '<form class="form-d" data-form="dostep"><h3>Dodaj dostęp</h3><label class="pole"><span>Imię lub nazwa</span><input name="nazwa" data-f="dn" data-zach maxlength="60" autocomplete="off" required></label><div class="pole"><span id="etrola">Rola</span><div class="role" role="radiogroup" aria-labelledby="etrola">' + ROLE.map(r => '<button type="button" class="rola" role="radio" aria-checked="' + (r[0] === nowaRola) + '" data-a="rola" data-v="' + r[0] + '"><b>' + r[1] + '</b><small>' + r[2] + '</small></button>').join('') + '</div></div><button type="submit" class="b b-gl"' + (on ? '' : ' disabled') + '>' + G.ik('plus') + ' Dodaj dostęp</button></form></section>';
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

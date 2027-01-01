/* Godziny — narzędzia wspólne: formaty, daty, liczenie godzin i rozliczenia. */
(function () {
  'use strict';
  const G = window.G = { wersja: '1.0.0', widoki: {} };

  G.MIES = ['styczeń', 'luty', 'marzec', 'kwiecień', 'maj', 'czerwiec', 'lipiec', 'sierpień', 'wrzesień', 'październik', 'listopad', 'grudzień'];
  G.MIES_D = ['stycznia', 'lutego', 'marca', 'kwietnia', 'maja', 'czerwca', 'lipca', 'sierpnia', 'września', 'października', 'listopada', 'grudnia'];
  G.DNI_KR = ['nd', 'pn', 'wt', 'śr', 'cz', 'pt', 'so'];
  G.DNI_SKR = ['niedz.', 'pon.', 'wt.', 'śr.', 'czw.', 'pt.', 'sob.'];
  G.DNI = ['niedziela', 'poniedziałek', 'wtorek', 'środa', 'czwartek', 'piątek', 'sobota'];
  G.GRUPY = ['montaz', 'malarz', 'produkcja'];
  G.GRUPA_N = { montaz: 'Montaż', malarz: 'Malarz', produkcja: 'Produkcja' };
  G.STATUSY = ['praca', 'urlop', 'chorobowe', 'opieka', 'nieobecny', 'wolne'];
  G.ST_L = { praca: 'P', urlop: 'U', chorobowe: 'CH', opieka: 'O', nieobecny: 'N', wolne: 'W' };
  G.ST_N = { praca: 'Praca', urlop: 'Urlop', chorobowe: 'Chorobowe', opieka: 'Opieka', nieobecny: 'Nieobecny', wolne: 'Wolne' };

  const p2 = n => String(n).padStart(2, '0');
  const r2 = n => Math.round(n * 100) / 100;
  G.r2 = r2;
  G.esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  /* ---- daty ---- */
  G.ymd = d => d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate());
  G.data = s => { const a = s.split('-'); return new Date(+a[0], a[1] - 1, +a[2]); };
  G.dzis = () => G.ymd(new Date());
  G.dodajDni = (s, n) => { const d = G.data(s); d.setDate(d.getDate() + n); return G.ymd(d); };
  G.ym = s => s.slice(0, 7);
  G.ymZ = (r, m) => r + '-' + p2(m);
  G.weekend = s => { const g = G.data(s).getDay(); return g === 0 || g === 6; };
  G.dniMies = (r, m) => new Date(r, m, 0).getDate();
  /* Święta — dni ustawowo wolne od pracy w Polsce. Służą tylko do oznaczeń (tło dnia, „brak wpisu", prognoza);
     godziny i kwoty liczy baza i dla niej święto w dniu powszednim jest zwykłym dniem roboczym (patrz G.licz). */
  const SW_STALE = { '01-01': 'Nowy Rok', '01-06': 'Trzech Króli', '05-01': 'Święto Pracy', '05-03': 'Święto Konstytucji 3 Maja', '08-15': 'Wniebowzięcie NMP',
    '11-01': 'Wszystkich Świętych', '11-11': 'Święto Niepodległości', '12-24': 'Wigilia', '12-25': 'Boże Narodzenie', '12-26': 'Drugi dzień Bożego Narodzenia' };
  /* Niedziela wielkanocna w kalendarzu gregoriańskim (algorytm Meeusa/Jonesa/Butchera). */
  G.wielkanoc = function (r) {
    const a = r % 19, b = Math.floor(r / 100), c = r % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3),
      h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451), x = h + l - 7 * m + 114;
    return new Date(r, Math.floor(x / 31) - 1, x % 31 + 1);
  };
  const swRuchome = {};
  function ruchome(r) {
    if (swRuchome[r]) return swRuchome[r];
    const w = G.wielkanoc(r), o = {}, za = (n, nazwa) => { o[G.ymd(new Date(r, w.getMonth(), w.getDate() + n))] = nazwa; };
    za(0, 'Wielkanoc'); za(1, 'Poniedziałek Wielkanocny'); za(49, 'Zielone Świątki'); za(60, 'Boże Ciało');
    return (swRuchome[r] = o);
  }
  /* Nazwa święta dla dnia ('rrrr-mm-dd' albo Date) lub null. Wigilia jest dniem wolnym od 2025 r. */
  G.swieto = function (d) {
    const s = typeof d === 'string' ? d.slice(0, 10) : G.ymd(d), r = +s.slice(0, 4), md = s.slice(5);
    if (md === '12-24' && r < 2025) return null;
    return SW_STALE[md] || ruchome(r)[s] || null;
  };
  /* Dzień roboczy: poniedziałek–piątek i nie święto. */
  G.roboczy = d => { const s = typeof d === 'string' ? d.slice(0, 10) : G.ymd(d); return !G.weekend(s) && !G.swieto(s); };
  G.listaDni = (r, m) => { const o = []; for (let i = 1, n = G.dniMies(r, m); i <= n; i++) o.push(r + '-' + p2(m) + '-' + p2(i)); return o; };
  G.przesunMies = (r, m, n) => { const d = new Date(r, m - 1 + n, 1); return [d.getFullYear(), d.getMonth() + 1]; };
  G.fmtDK = s => { const d = G.data(s); return G.DNI_SKR[d.getDay()] + ' ' + p2(d.getDate()) + '.' + p2(d.getMonth() + 1); };
  G.fmtDP = s => { const d = G.data(s); return G.DNI[d.getDay()] + ', ' + d.getDate() + ' ' + G.MIES_D[d.getMonth()] + ' ' + d.getFullYear(); };
  G.fmtMies = (r, m) => G.MIES[m - 1] + ' ' + r;
  G.fmtCzas = ts => { const d = new Date(ts); return d.getHours() + ':' + p2(d.getMinutes()); };
  G.fmtKiedy = iso => { if (!iso) return 'nigdy'; const d = new Date(iso); return p2(d.getDate()) + '.' + p2(d.getMonth() + 1) + ' ' + d.getHours() + ':' + p2(d.getMinutes()); };

  /* ---- formaty ---- */
  G.fmtT = t => t ? (+t.slice(0, 2)) + ':' + t.slice(3, 5) : '';
  G.fmtH = n => String(r2(+n || 0)).replace('.', ',');
  G.fmtHh = n => G.fmtH(n) + '\u00a0h';
  G.fmtLiczba = (n, dz) => {
    const s = Math.abs(+n || 0).toFixed(dz == null ? 2 : dz).split('.');
    s[0] = s[0].replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0');
    return (n < 0 ? '−' : '') + s.join(',');
  };
  G.fmtZl = n => n == null ? '—\u00a0zł' : G.fmtLiczba(n, 2) + '\u00a0zł';
  G.liczba = s => { const n = parseFloat(String(s).replace(/\s/g, '').replace(',', '.')); return isFinite(n) ? n : null; };
  G.odm = (n, a, b, c) => n === 1 ? a : (n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? b : c);
  G.dlaOsob = n => 'dla ' + n + ' ' + (n === 1 ? 'osoby' : 'osób');
  G.nazwa = p => p ? (p.nazwisko + ' ' + (p.imie || '')).trim() : '';

  /* ---- godziny ---- */
  G.min = t => +t.slice(0, 2) * 60 + +t.slice(3, 5);
  G.zMin = m => { m = ((m % 1440) + 1440) % 1440; return p2(Math.floor(m / 60)) + ':' + p2(m % 60); };
  G.parseT = str => {
    const s = String(str).trim().replace(/[.,]/g, ':');
    let h, m = 0, x;
    if ((x = /^(\d{1,2})$/.exec(s))) h = +x[1];
    else if ((x = /^(\d{1,2}):(\d{1,2})$/.exec(s))) { h = +x[1]; m = +x[2]; }
    else if ((x = /^(\d{1,2})(\d{2})$/.exec(s))) { h = +x[1]; m = +x[2]; }
    else return null;
    return h > 23 || m > 59 ? null : p2(h) + ':' + p2(m);
  };
  G.teraz = krok => { const d = new Date(), k = krok || 15; return G.zMin(Math.round((d.getHours() * 60 + d.getMinutes()) / k) * k); };

  /* Te same zasady co na serwerze: przerwa odejmowana, koniec < start = +24 h,
     dzień roboczy: do normy podstawa, reszta nadgodziny; weekend: wszystko nadgodziny.
     Święto w dniu powszednim baza liczy jak zwykły dzień (pon.–pt.), dlatego tu jest G.weekend, a nie G.roboczy. */
  G.licz = function (w, norma) {
    const o = { pracownik_id: w.pracownik_id, dzien: w.dzien, status: w.status || 'praca', start_t: w.start_t || null, koniec_t: w.koniec_t || null,
      przerwa_min: Math.max(0, Math.min(600, Math.round(+w.przerwa_min || 0))), godz_podst: +w.godz_podst || 0, godz_nadg: +w.godz_nadg || 0, uwagi: w.uwagi || '' };
    if (w.zmienil) o.zmienil = w.zmienil;
    if (w.updated_at) o.updated_at = w.updated_at;
    if (o.status !== 'praca') { o.start_t = o.koniec_t = null; o.przerwa_min = 0; o.godz_podst = o.godz_nadg = 0; return o; }
    const wk = G.weekend(o.dzien);
    if (o.start_t && o.koniec_t) {
      let t = G.min(o.koniec_t) - G.min(o.start_t);
      if (t < 0) t += 1440;
      const h = r2(Math.max(0, t - o.przerwa_min) / 60);
      if (wk) { o.godz_podst = 0; o.godz_nadg = h; } else { o.godz_podst = Math.min(h, norma); o.godz_nadg = r2(h - o.godz_podst); }
    } else if (o.start_t || o.koniec_t) {
      o.godz_podst = o.godz_nadg = 0;
    } else {
      let p = Math.max(0, o.godz_podst), n = Math.max(0, o.godz_nadg);
      if (p + n > 24) { p = Math.min(p, 24); n = 24 - p; }
      if (wk) { n = r2(p + n); p = 0; }
      o.godz_podst = r2(p); o.godz_nadg = r2(n); o.przerwa_min = 0;
    }
    return o;
  };
  G.nocna = w => !!(w && w.start_t && w.koniec_t && G.min(w.koniec_t) < G.min(w.start_t));
  G.reczny = w => !!(w && w.status === 'praca' && !w.start_t && !w.koniec_t && (w.godz_podst + w.godz_nadg) > 0);
  G.razemH = w => w ? r2((+w.godz_podst || 0) + (+w.godz_nadg || 0)) : 0;

  /* Wynagrodzenie z godzin: podstawowe × stawka, nadgodziny robocze i weekendowe × stawka × mnożnik. */
  /* + 1e-9: suma, która w bazie wypada dokładnie na pół grosza (np. 328,335), w ułamkach binarnych bywa odrobinę mniejsza
     i zaokrągliłaby się w dół — inaczej niż round() w bazie. Składniki mają najwyżej 6 miejsc po przecinku, więc poprawka jest bezpieczna. */
  G.wynagr = (podst, rob, week, stawka, ust) => r2(podst * stawka + rob * stawka * ust.mnoznik_nadg + week * stawka * ust.mnoznik_weekend + 1e-9);
  /* Rozliczenie listy osób z wpisów miesiąca. Zwraca wiersze + sumy grup. */
  G.rozlicz = function (prac, wpisy, zaliczki, ust) {
    const mapa = {};
    prac.forEach(p => { mapa[p.id] = { p: p, podst: 0, rob: 0, week: 0, zal: 0, dni: 0, wyn: null }; });
    wpisy.forEach(w => {
      const r = mapa[w.pracownik_id]; if (!r) return;
      r.dni++;
      /* Dokładnie jak godz__licz_miesiac na serwerze: podstawowe zawsze do podstawowych, nadgodziny wg dnia tygodnia. */
      r.podst += +w.godz_podst || 0;
      if (G.weekend(w.dzien)) r.week += +w.godz_nadg || 0; else r.rob += +w.godz_nadg || 0;
    });
    (zaliczki || []).forEach(z => { const r = mapa[z.pracownik_id]; if (r) { r.zal += +z.kwota || 0; r.maZal = true; } });
    const wiersze = prac.map(p => mapa[p.id]).filter(r => r.p.aktywny || r.dni || r.maZal);
    wiersze.forEach(r => {
      r.podst = r2(r.podst); r.rob = r2(r.rob); r.week = r2(r.week); r.zal = r2(r.zal);
      r.razem = r2(r.podst + r.rob + r.week);
      if (r.p.stawka != null && r.p.stawka !== '') {
        r.wyn = G.wynagr(r.podst, r.rob, r.week, +r.p.stawka, ust);
        r.doWyp = r2(r.wyn - r.zal);
      }
    });
    return wiersze;
  };
  G.sumuj = function (wiersze) {
    const s = { osob: wiersze.length, podst: 0, nadg_rob: 0, nadg_week: 0, wynagrodzenie: 0, zaliczki: 0 };
    wiersze.forEach(r => { s.podst += r.podst; s.nadg_rob += r.rob; s.nadg_week += r.week; s.wynagrodzenie += r.wyn || 0; s.zaliczki += r.zal; });
    Object.keys(s).forEach(k => { s[k] = r2(s[k]); });
    return s;
  };
  /* Prognoza na koniec miesiąca k ('rrrr-mm') — szacunek, liczony lokalnie z wierszy G.rozlicz i wpisów tego miesiąca.
     Dla osoby: godziny dotychczasowe + (dni robocze od dziś do końca miesiąca, w których nie ma jeszcze wpisu) × jej średnia
     dzienna z przepracowanych dni roboczych tego miesiąca, osobno godziny podstawowe i nadgodziny robocze. Dzień od dziś
     z wpisem „praca" bez godzin (zmiana trwa albo sam znacznik P) liczy się jak dzień bez wpisu; urlop, chorobowe itd.
     wpisane z góry nie są doliczane. Osoba bez przepracowanego dnia roboczego albo nieaktywna: prognoza = stan obecny.
     Godziny weekendowe zostają bez zmian. Kwota tym samym wzorem co wynagrodzenie (G.wynagr); bez stawki wyn = null.
     Zwraca { dni, wyn, dod, osoby: { id: { n, dni, srP, srN, podst, rob, week, wyn, dod } } }; dni = dni robocze,
     które zostały w kalendarzu (dzisiejszy tylko wtedy, gdy komuś aktywnemu brakuje jeszcze dzisiejszych godzin). */
  G.prognozuj = function (wiersze, wpisy, k, dz, ust) {
    const rob = G.listaDni(+k.slice(0, 4), +k.slice(5, 7)).filter(G.roboczy), zost = rob.filter(d => d >= dz), wg = {};
    wpisy.forEach(w => { (wg[w.pracownik_id] = wg[w.pracownik_id] || {})[w.dzien] = w; });
    const otwarty = w => !w || (w.status === 'praca' && !G.razemH(w));
    const o = { dni: zost.filter(d => d > dz).length, wyn: 0, dod: 0, osoby: {} };
    let dzisBrak = false;
    wiersze.forEach(r => {
      const m = wg[r.p.id] || {};
      let n = 0, sp = 0, sn = 0;
      rob.forEach(d => { const w = m[d]; if (w && w.status === 'praca' && G.razemH(w) > 0) { n++; sp += +w.godz_podst || 0; sn += +w.godz_nadg || 0; } });
      if (r.p.aktywny && zost[0] === dz && otwarty(m[dz])) dzisBrak = true;
      const dni = r.p.aktywny && n ? zost.filter(d => otwarty(m[d])).length : 0;
      const x = { n: n, dni: dni, srP: n ? sp / n : 0, srN: n ? sn / n : 0, podst: r.podst, rob: r.rob, week: r.week, wyn: r.wyn, dod: 0 };
      if (dni) {
        x.podst = r2(r.podst + dni * x.srP); x.rob = r2(r.rob + dni * x.srN);
        if (r.wyn != null) { x.wyn = G.wynagr(x.podst, x.rob, x.week, +r.p.stawka, ust); x.dod = r2(x.wyn - r.wyn); }
      }
      o.wyn += x.wyn || 0; o.dod += x.dod;
      o.osoby[r.p.id] = x;
    });
    if (dzisBrak) o.dni++;
    o.wyn = r2(o.wyn); o.dod = r2(o.dod);
    return o;
  };
  /* „Skąd ta kwota": rozliczenie jednej osoby policzone od nowa, dzień po dniu — celowo bez G.licz, G.rozlicz i G.wynagr,
     żeby dało się nim sprawdzić tamte wyniki i sumy z bazy. Reguły jak w cloud/schema.sql (godz_zapisz_wpisy,
     godz__licz_miesiac): dzień z godziną startu i końca = koniec − start − przerwa (koniec < start: +24 h), pon.–pt. do normy
     to godziny podstawowe, reszta nadgodziny robocze; sobota i niedziela w całości nadgodziny weekendowe; święto w dniu
     powszednim liczy się jak zwykły dzień. Wpis bez kompletu godzin (ręczny) = wartości zapisane w bazie.
     Wynagrodzenie = podst × stawka + nadg. robocze × stawka × mnożnik + weekend × stawka × mnożnik weekendowy.
     Liczone na liczbach całkowitych (godziny w setnych, stawka w groszach, mnożniki w setnych), więc bez błędów ułamków.
     Zwraca: dni[] { d, dt, wk, sw, w, typ: brak|status|czas|trwa|reczny|pusty, podst, rob, week, rozni, flagi[] },
     sumy z dni (podst, rob, week, razem), zapis = sumy godzin zapisanych w bazie (to sumuje serwer), skl[] = składniki
     rachunku { n, h, mn, kw }, wyn (null bez stawki), zaliczki[] rosnąco wg daty, zal, doWyp.
     Flagi dnia: weekend, swieto, brak (dzień roboczy przed dz bez wpisu, osoba aktywna), reczny, nocna, trwa (brak startu
     lub końca), rozni (godziny zapisane w bazie są inne niż wynik z godzin start–koniec). */
  G.skadKwota = function (p, wpisy, zaliczki, ust, rok, mies, dz) {
    const C = n => Math.round((+n || 0) * 100);
    const normaC = C(ust.norma_dzienna), mnC = C(ust.mnoznik_nadg), mwC = C(ust.mnoznik_weekend);
    const pre = G.ymZ(rok, mies), mapa = {};
    (wpisy || []).forEach(w => { if (w && w.pracownik_id === p.id && String(w.dzien).slice(0, 7) === pre) mapa[String(w.dzien).slice(0, 10)] = w; });
    const s = { podst: 0, rob: 0, week: 0 }, z = { podst: 0, rob: 0, week: 0 };
    const dni = G.listaDni(rok, mies).map(d => {
      const dt = G.data(d).getDay(), wk = dt === 0 || dt === 6, sw = G.swieto(d), w = mapa[d] || null;
      const o = { d: d, dt: dt, wk: wk, sw: sw, w: w, typ: 'brak', podst: 0, rob: 0, week: 0, rozni: false, flagi: [] };
      if (wk) o.flagi.push('weekend');
      if (sw) o.flagi.push('swieto');
      if (!w) { if (!wk && !sw && d < dz && p.aktywny) o.flagi.push('brak'); return o; }
      const zp = C(w.godz_podst), zn = C(w.godz_nadg);
      let pC = 0, nC = 0;
      if (w.status !== 'praca') o.typ = 'status';
      else if (w.start_t && w.koniec_t) {
        o.typ = 'czas';
        let t = G.min(w.koniec_t) - G.min(w.start_t);
        if (t < 0) { t += 1440; o.flagi.push('nocna'); }
        const hC = Math.round(Math.max(t - (+w.przerwa_min || 0), 0) * 100 / 60);
        if (wk) nC = hC; else { pC = Math.min(hC, normaC); nC = hC - pC; }
      } else {
        /* Bez kompletu godzin baza przyjmuje wartości podane ręcznie (zwykle 0, gdy jest sam start albo sam znacznik „praca"). */
        o.typ = w.start_t || w.koniec_t ? 'trwa' : zp + zn > 0 ? 'reczny' : 'pusty';
        if (o.typ !== 'pusty') o.flagi.push(o.typ);
        pC = zp; nC = zn;
      }
      if (pC !== zp || nC !== zn) { o.rozni = true; o.flagi.push('rozni'); }
      o.podst = pC / 100; o[wk ? 'week' : 'rob'] = nC / 100;
      s.podst += pC; s[wk ? 'week' : 'rob'] += nC;
      z.podst += zp; z[wk ? 'week' : 'rob'] += zn;
      return o;
    });
    const o = { p: p, dni: dni, podst: s.podst / 100, rob: s.rob / 100, week: s.week / 100, razem: (s.podst + s.rob + s.week) / 100,
      zapis: { podst: z.podst / 100, rob: z.rob / 100, week: z.week / 100 },
      norma: normaC / 100, mnNadg: mnC / 100, mnWeek: mwC / 100, stawka: null, skl: [], wyn: null, doWyp: null };
    const pid = p.id;
    o.zaliczki = (zaliczki || []).filter(x => x.pracownik_id === pid && String(x.dzien).slice(0, 7) === pre).slice().sort((a, b) => String(a.dzien).localeCompare(String(b.dzien)));
    const zalG = o.zaliczki.reduce((a, x) => a + C(x.kwota), 0);
    o.zal = zalG / 100;
    if (p.stawka != null && p.stawka !== '') {
      const stG = C(p.stawka);
      /* godziny/100 × stawka/100 zł × mnożnik/100 = licznik / 1 000 000 zł = licznik / 10 000 groszy */
      const skl = (n, hC, mC) => { const licznik = hC * stG * mC; return { n: n, h: hC / 100, mn: mC / 100, licznik: licznik, kw: Math.round(licznik / 10000) / 100 }; };
      o.stawka = stG / 100;
      o.skl = [skl('podst', s.podst, 100), skl('rob', s.rob, mnC), skl('week', s.week, mwC)];
      const wynG = Math.round(o.skl.reduce((a, x) => a + x.licznik, 0) / 10000);
      o.wyn = wynG / 100; o.doWyp = (wynG - zalG) / 100;
    }
    return o;
  };
  /* Suma niezależnych rozliczeń wielu osób (G.skadKwota) — do porównania z podsumowaniem miesiąca z bazy. */
  G.skadSuma = function (lista) {
    const s = { podst: 0, nadg_rob: 0, nadg_week: 0, wynagrodzenie: 0, zaliczki: 0 }, C = n => Math.round((+n || 0) * 100);
    lista.forEach(x => { s.podst += C(x.podst); s.nadg_rob += C(x.rob); s.nadg_week += C(x.week); s.wynagrodzenie += C(x.wyn); s.zaliczki += C(x.zal); });
    Object.keys(s).forEach(k => { s[k] /= 100; });
    return s;
  };
  /* Porównanie dwóch zestawów sum { podst, nadg_rob, nadg_week, wynagrodzenie, zaliczki }: różnice a − b w godzinach i złotych. */
  G.skadPorownaj = function (a, b) {
    const C = n => Math.round((+n || 0) * 100), r = k => (C(a[k]) - C(b[k])) / 100;
    const o = { podst: r('podst'), rob: r('nadg_rob'), week: r('nadg_week'), zl: r('wynagrodzenie'), zal: r('zaliczki') };
    o.h = Math.round((o.podst + o.rob + o.week) * 100) / 100;
    o.hOk = !o.podst && !o.rob && !o.week; o.zlOk = !o.zl; o.zalOk = !o.zal;
    o.ok = o.hOk && o.zlOk && o.zalOk;
    return o;
  };
  G.sortPrac = a => a.sort((x, y) => (G.GRUPY.indexOf(x.grupa) - G.GRUPY.indexOf(y.grupa)) || ((x.kolejnosc || 0) - (y.kolejnosc || 0)) || G.nazwa(x).localeCompare(G.nazwa(y), 'pl'));
})();

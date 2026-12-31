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
     dzień roboczy: do normy podstawa, reszta nadgodziny; weekend: wszystko nadgodziny. */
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
        const s = +r.p.stawka;
        r.wyn = r2(r.podst * s + r.rob * s * ust.mnoznik_nadg + r.week * s * ust.mnoznik_weekend);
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
  G.sortPrac = a => a.sort((x, y) => (G.GRUPY.indexOf(x.grupa) - G.GRUPY.indexOf(y.grupa)) || ((x.kolejnosc || 0) - (y.kolejnosc || 0)) || G.nazwa(x).localeCompare(G.nazwa(y), 'pl'));
})();

/* Godziny — warstwa API (Supabase RPC) oraz tryb demo działający w pamięci. */
(function () {
  'use strict';
  const G = window.G;
  G.demo = new URLSearchParams(location.search).get('demo');

  function blad(kod, siec) { const e = new Error(kod); e.kod = kod; e.siec = !!siec; return e; }
  G.blad = blad;

  /* Wywołanie funkcji bazy. Błąd ma pole .kod (np. BRAK_DOSTEPU) albo .siec = true. */
  G.rpc = async function (nazwa, args) {
    const body = Object.assign({ p_token: G.token || '' }, args || {});
    if (G.demo) return G.demoRpc(nazwa, JSON.parse(JSON.stringify(body)));
    const c = window.GODZINY_CONFIG || {};
    let r;
    try {
      r = await fetch(c.url + '/rest/v1/rpc/' + nazwa, {
        method: 'POST', cache: 'no-store',
        headers: { apikey: c.key, Authorization: 'Bearer ' + c.key, 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
    } catch (e) { throw blad('BRAK_SIECI', true); }
    let j = null;
    try { j = await r.json(); } catch (e) { /* pusta odpowiedź */ }
    if (!r.ok) {
      const m = String((j && (j.message || j.error)) || ('HTTP_' + r.status));
      const kod = (/(BRAK_DOSTEPU|BRAK_UPRAWNIEN|MIESIAC_ZAMKNIETY)/.exec(m) || [m])[0];
      throw blad(kod, r.status >= 500 || r.status === 408 || r.status === 429);
    }
    return j;
  };

  /* ================= TRYB DEMO ================= */
  if (!G.demo) return;

  let ziarno = 20261230;
  const los = () => { ziarno |= 0; ziarno = ziarno + 0x6D2B79F5 | 0; let t = Math.imul(ziarno ^ ziarno >>> 15, 1 | ziarno); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  let licznik = 0;
  const uid = () => 'demo-' + (++licznik).toString(36).padStart(4, '0');
  /* ?demo=kontrola: te same dane co właściciel, rola 'kontrola' — odczyt jak właściciel, każdy zapis odrzucany (BRAK_UPRAWNIEN). */
  const rola = G.demo === 'kierownik' ? 'kierownik' : G.demo === 'kontrola' ? 'kontrola' : 'wlasciciel';
  const czyta = rola !== 'kierownik';
  const NAZWA = { wlasciciel: 'Michał', kierownik: 'Kierownik produkcji', kontrola: 'Sylwia' };
  const db = { prac: [], wpisy: {}, zaliczki: [], zamk: {}, dost: [], ust: { norma_dzienna: 8, mnoznik_nadg: 1.5, mnoznik_weekend: 2 } };

  const osoby = {
    montaz: ['Adamczyk Piotr|38', 'Borkowski Marek|40', 'Cieślak Tomasz|36', 'Dudek Krzysztof|42', 'Górski Paweł|35', 'Jasiński Rafał|34'],
    malarz: ['Kaczmarek Zbigniew|36'],
    produkcja: ['Baran Andrzej|33', 'Chmielewski Jan|31', 'Dąbrowski Stanisław|34', 'Filipek Grzegorz|30', 'Głowacki Adam|32', 'Jabłoński Dariusz|29,5', 'Kalinowski Mariusz|31',
      'Lis Wojciech|30', 'Majewski Henryk|35', 'Nowicki Łukasz|28', 'Olszewski Marcin|30', 'Pawlak Jerzy|36', 'Rutkowski Kamil|28,5', 'Sikora Artur|31', 'Szulc Mateusz|', 'Tomczak Roman|33',
      'Urban Sebastian|30', 'Walczak Jacek|32', 'Zalewski Damian|29', 'Żak Bartosz|28'],
  };
  G.GRUPY.forEach(g => osoby[g].forEach((s, i) => {
    const a = s.split('|'), n = a[0].split(' ');
    db.prac.push({ id: uid(), nazwisko: n[0], imie: n[1], grupa: g, stawka: a[1] ? +a[1].replace(',', '.') : null, aktywny: true, kolejnosc: i + 1 });
  }));
  db.prac.push({ id: uid(), nazwisko: 'Wrona', imie: 'Edward', grupa: 'produkcja', stawka: 30, aktywny: false, kolejnosc: 99 });

  const dzis = G.dzis(), teraz = new Date();
  /* Liczenie godzin jak w godz_zapisz_wpisy (cloud/schema.sql): nieobecność = 0/0 bez czasów; start i koniec = wg normy,
     weekend w całości do nadgodzin; bez kompletu czasów = wartości podane (>= 0, razem <= 24), pojedynczy czas zostaje. */
  function serwerLicz(w) {
    const o = { pracownik_id: w.pracownik_id, dzien: String(w.dzien), status: w.status, start_t: w.start_t || null, koniec_t: w.koniec_t || null,
      przerwa_min: Math.trunc(+w.przerwa_min || 0), godz_podst: 0, godz_nadg: 0, uwagi: String(w.uwagi || '').slice(0, 500) };
    if (!o.pracownik_id || !/^\d{4}-\d{2}-\d{2}$/.test(o.dzien) || G.STATUSY.indexOf(o.status) < 0 || o.przerwa_min < 0 || o.przerwa_min > 600) throw blad('BLEDNE_DANE');
    if (o.status !== 'praca') { o.start_t = o.koniec_t = null; o.przerwa_min = 0; return o; }
    if (o.start_t && o.koniec_t) {
      let t = G.min(o.koniec_t) - G.min(o.start_t); if (t < 0) t += 1440;
      const h = G.r2(Math.max(t - o.przerwa_min, 0) / 60);
      if (G.weekend(o.dzien)) o.godz_nadg = h; else { o.godz_podst = Math.min(h, db.ust.norma_dzienna); o.godz_nadg = G.r2(h - o.godz_podst); }
    } else {
      o.godz_podst = G.r2(+w.godz_podst || 0); o.godz_nadg = G.r2(+w.godz_nadg || 0);
      if (o.godz_podst < 0 || o.godz_nadg < 0 || o.godz_podst + o.godz_nadg > 24) throw blad('BLEDNE_DANE');
    }
    return o;
  }
  const ustaw = w => { db.wpisy[w.pracownik_id + '|' + w.dzien] = serwerLicz(Object.assign({ status: 'praca' }, w)); };
  for (let k = 3; k >= 0; k--) {
    const rm = G.przesunMies(teraz.getFullYear(), teraz.getMonth() + 1, -k);
    G.listaDni(rm[0], rm[1]).forEach(d => {
      if (d >= dzis) return;
      const dt = G.data(d).getDay();
      db.prac.forEach(p => {
        if (!p.aktywny) { if (k === 3 && dt > 0 && dt < 6) ustaw({ pracownik_id: p.id, dzien: d, status: 'praca', start_t: '06:00', koniec_t: '14:00' }); return; }
        const x = los(), teren = p.grupa !== 'produkcja';
        if (dt === 0 || G.swieto(d)) return; /* w niedziele i święta nikt nie pracuje */
        if (dt === 6) { if (x < (teren ? 0.22 : 0.08)) ustaw({ pracownik_id: p.id, dzien: d, status: 'praca', start_t: '07:00', koniec_t: x < 0.05 ? '15:00' : '13:00' }); return; }
        if (x < 0.035) return ustaw({ pracownik_id: p.id, dzien: d, status: 'urlop' });
        if (x < 0.06) return ustaw({ pracownik_id: p.id, dzien: d, status: 'chorobowe' });
        if (x < 0.068) return ustaw({ pracownik_id: p.id, dzien: d, status: 'opieka' });
        if (x < 0.075) return ustaw({ pracownik_id: p.id, dzien: d, status: 'nieobecny' });
        if (k === 0 && x < 0.095) return; /* braki w bieżącym miesiącu */
        const y = los();
        if (y < 0.04) return ustaw({ pracownik_id: p.id, dzien: d, status: 'praca', godz_podst: 8, godz_nadg: y < 0.02 ? 2 : 0, uwagi: 'delegacja' });
        const s = teren ? '07:00' : '06:00';
        const e = teren ? (y < 0.3 ? '17:00' : y < 0.45 ? '16:30' : '15:00') : (y < 0.14 ? '16:00' : y < 0.2 ? '15:00' : '14:00');
        ustaw({ pracownik_id: p.id, dzien: d, status: 'praca', start_t: s, koniec_t: e, przerwa_min: 0 });
      });
    });
    db.prac.filter(p => p.aktywny).forEach(p => { if (los() < 0.3) db.zaliczki.push({ id: uid(), pracownik_id: p.id, dzien: G.ymZ(rm[0], rm[1]) + '-10', kwota: [300, 500, 800, 1000][Math.floor(los() * 4)], opis: los() < 0.4 ? 'gotówka' : '' }); });
  }
  if (G.roboczy(dzis)) db.prac.filter(p => p.aktywny && p.grupa === 'montaz').slice(0, 4).forEach(p => ustaw({ pracownik_id: p.id, dzien: dzis, status: 'praca', start_t: '07:00' }));

  const widoczni = () => rola === 'kierownik' ? db.prac.filter(p => p.grupa === 'produkcja') : db.prac;
  const wpisyMies = (r, m) => { const pre = G.ymZ(r, m); return Object.values(db.wpisy).filter(w => w.dzien.slice(0, 7) === pre); };
  const zalMies = (r, m) => { const pre = G.ymZ(r, m); return db.zaliczki.filter(z => z.dzien.slice(0, 7) === pre); };
  function migawka(r, m) {
    const wiersze = G.rozlicz(db.prac, wpisyMies(r, m), zalMies(r, m), db.ust).filter(x => x.dni || x.maZal);
    const grupy = {};
    G.GRUPY.forEach(g => { grupy[g] = G.sumuj(wiersze.filter(x => x.p.grupa === g)); });
    return {
      pracownicy: wiersze.map(x => ({ nazwisko: x.p.nazwisko, imie: x.p.imie, grupa: x.p.grupa, stawka: x.p.stawka, podst: x.podst, nadg_rob: x.rob, nadg_week: x.week, wynagrodzenie: x.wyn || 0, zaliczki: x.zal })),
      sumy: { grupy: grupy, razem: G.sumuj(wiersze) },
    };
  }
  for (let k = 3; k >= 2; k--) { const rm = G.przesunMies(teraz.getFullYear(), teraz.getMonth() + 1, -k); db.zamk[G.ymZ(rm[0], rm[1])] = migawka(rm[0], rm[1]); }
  db.dost.push({ id: uid(), rola: 'wlasciciel', nazwa: 'Michał', aktywny: true, created_at: new Date(Date.now() - 40 * 864e5).toISOString(), ostatnio: new Date().toISOString() },
    { id: uid(), rola: 'kierownik', nazwa: 'Kierownik produkcji', aktywny: true, created_at: new Date(Date.now() - 39 * 864e5).toISOString(), ostatnio: new Date(Date.now() - 5e6).toISOString() },
    { id: uid(), rola: 'kontrola', nazwa: 'Sylwia', aktywny: true, created_at: new Date(Date.now() - 2 * 864e5).toISOString(), ostatnio: new Date(Date.now() - 9e6).toISOString() });

  const wl = () => { if (rola !== 'wlasciciel') throw blad('BRAK_UPRAWNIEN'); };
  const pisze = () => { if (rola === 'kontrola') throw blad('BRAK_UPRAWNIEN'); };
  const czysc = w => ({ pracownik_id: w.pracownik_id, dzien: w.dzien, status: w.status, start_t: w.start_t, koniec_t: w.koniec_t, przerwa_min: w.przerwa_min, godz_podst: w.godz_podst, godz_nadg: w.godz_nadg, uwagi: w.uwagi });
  const prac = p => { const o = Object.assign({}, p); if (!czyta) delete o.stawka; return o; };

  const F = {
    godz_start: () => ({ rola: rola, nazwa: NAZWA[rola], tylko_odczyt: rola === 'kontrola', ustawienia: Object.assign({}, db.ust), pracownicy: widoczni().map(prac) }),
    godz_miesiac: a => {
      const ids = new Set(widoczni().map(p => p.id));
      return { wpisy: wpisyMies(a.p_rok, a.p_miesiac).filter(w => ids.has(w.pracownik_id)).map(czysc), zaliczki: czyta ? zalMies(a.p_rok, a.p_miesiac) : [], zamkniety: !!db.zamk[G.ymZ(a.p_rok, a.p_miesiac)] };
    },
    godz_zapisz_wpisy: a => {
      pisze();
      const ids = new Set(widoczni().map(p => p.id)), lista = a.p_wpisy;
      if (!Array.isArray(lista)) throw blad('BLEDNE_DANE');
      if (lista.length > 200) throw blad('ZA_DUZO_WPISOW');
      /* Jak na serwerze: jedna transakcja — błąd w dowolnym wpisie odrzuca całą paczkę. */
      const gotowe = lista.map(w => {
        const o = serwerLicz(w || {});
        if (!ids.has(o.pracownik_id)) throw blad(rola === 'kierownik' || db.prac.some(p => p.id === o.pracownik_id) ? 'BRAK_UPRAWNIEN' : 'BRAK_PRACOWNIKA');
        if (db.zamk[o.dzien.slice(0, 7)]) throw blad('MIESIAC_ZAMKNIETY');
        return o;
      });
      return { wpisy: gotowe.map(o => { o.zmienil = F.godz_start().nazwa; o.updated_at = new Date().toISOString(); db.wpisy[o.pracownik_id + '|' + o.dzien] = o; return czysc(o); }) };
    },
    godz_usun_wpis: a => {
      pisze();
      if (!widoczni().some(p => p.id === a.p_pracownik)) throw blad('BRAK_UPRAWNIEN');
      if (db.zamk[a.p_dzien.slice(0, 7)]) throw blad('MIESIAC_ZAMKNIETY');
      delete db.wpisy[a.p_pracownik + '|' + a.p_dzien]; return { ok: true };
    },
    godz_pracownik_zapisz: a => {
      /* Jak w cloud/schema.sql: bez id = nowa osoba (nazwisko i grupa wymagane), z id = zmiana tylko podanych pól;
         puste nazwisko lub grupa przy zmianie zostawiają starą wartość, „stawka": null czyści stawkę. Osób się nie kasuje. */
      wl(); const d = a.p_dane;
      if (!d || typeof d !== 'object' || Array.isArray(d)) throw blad('BLEDNE_DANE');
      const nazw = String(d.nazwisko == null ? '' : d.nazwisko).trim(), gr = d.grupa || null;
      const st = d.stawka == null || d.stawka === '' ? null : G.r2(+d.stawka);
      if (gr && G.GRUPY.indexOf(gr) < 0) throw blad('BLEDNE_DANE');
      if (st != null && !(st >= 0 && st <= 999999.99)) throw blad('BLEDNE_DANE');
      let p;
      if (!d.id) {
        if (!nazw || !gr) throw blad('BLEDNE_DANE');
        p = { id: uid(), nazwisko: nazw, imie: String(d.imie == null ? '' : d.imie).trim(), grupa: gr, stawka: st, aktywny: d.aktywny == null ? true : !!d.aktywny, kolejnosc: Math.trunc(+d.kolejnosc || 0) };
        db.prac.push(p);
      } else {
        p = db.prac.find(x => x.id === d.id);
        if (!p) throw blad('BRAK_PRACOWNIKA');
        if (nazw) p.nazwisko = nazw;
        if ('imie' in d) p.imie = String(d.imie == null ? '' : d.imie).trim();
        if (gr) p.grupa = gr;
        if ('stawka' in d) p.stawka = st;
        if (d.aktywny != null) p.aktywny = !!d.aktywny;
        if (d.kolejnosc != null && d.kolejnosc !== '') p.kolejnosc = Math.trunc(+d.kolejnosc);
      }
      return { pracownik: Object.assign({}, p) };
    },
    godz_zaliczka_zapisz: a => {
      wl(); const d = a.p_dane; let z = d.id && db.zaliczki.find(x => x.id === d.id);
      if (d.id && !z) throw blad('BLEDNE_DANE');
      if (!(+d.kwota > 0) || !d.dzien) throw blad('BLEDNE_DANE');
      if (!db.prac.some(p => p.id === d.pracownik_id)) throw blad('BRAK_PRACOWNIKA');
      if (db.zamk[String(d.dzien).slice(0, 7)] || (z && db.zamk[z.dzien.slice(0, 7)])) throw blad('MIESIAC_ZAMKNIETY');
      if (!z) { z = { id: uid() }; db.zaliczki.push(z); }
      Object.assign(z, { pracownik_id: d.pracownik_id, dzien: d.dzien, kwota: +d.kwota, opis: d.opis || '' });
      return { zaliczka: Object.assign({}, z) };
    },
    godz_zaliczka_usun: a => { wl(); const z = db.zaliczki.find(x => x.id === a.p_id); if (z && db.zamk[z.dzien.slice(0, 7)]) throw blad('MIESIAC_ZAMKNIETY'); db.zaliczki = db.zaliczki.filter(x => x.id !== a.p_id); return { ok: true }; },
    godz_ustawienia_zapisz: a => { wl(); ['norma_dzienna', 'mnoznik_nadg', 'mnoznik_weekend'].forEach(k => { if (a.p_dane[k] != null) db.ust[k] = +a.p_dane[k]; }); return { ustawienia: Object.assign({}, db.ust) }; },
    godz_podsumowanie: a => {
      if (!czyta) throw blad('BRAK_UPRAWNIEN');
      const zb = new Set(Object.keys(db.zamk));
      Object.values(db.wpisy).forEach(w => zb.add(w.dzien.slice(0, 7)));
      db.zaliczki.forEach(z => zb.add(z.dzien.slice(0, 7)));
      return {
        miesiace: Array.from(zb).sort().slice(-(a.p_ile || 12)).map(k => {
          const r = +k.slice(0, 4), m = +k.slice(5, 7), s = (db.zamk[k] || migawka(r, m)).sumy;
          return { rok: r, miesiac: m, zamkniety: !!db.zamk[k], grupy: s.grupy, razem: s.razem };
        })
      };
    },
    godz_zamknij_miesiac: a => { wl(); const k = G.ymZ(a.p_rok, a.p_miesiac); if (db.zamk[k]) throw blad('MIESIAC_ZAMKNIETY'); db.zamk[k] = migawka(a.p_rok, a.p_miesiac); return { ok: true, dane: db.zamk[k] }; },
    godz_otworz_miesiac: a => { wl(); delete db.zamk[G.ymZ(a.p_rok, a.p_miesiac)]; return { ok: true }; },
    godz_dostep_lista: () => { wl(); return { dostepy: db.dost.map(d => Object.assign({}, d)) }; },
    godz_dostep_nowy: a => {
      wl(); const b = new Uint8Array(32); crypto.getRandomValues(b);
      const d = { id: uid(), rola: a.p_rola, nazwa: a.p_nazwa, aktywny: true, created_at: new Date().toISOString(), ostatnio: null };
      db.dost.push(d); return { id: d.id, token: Array.from(b, x => x.toString(16).padStart(2, '0')).join('') };
    },
    godz_dostep_wylacz: a => {
      wl(); const d = db.dost.find(x => x.id === a.p_id);
      if (!d) throw blad('BLEDNE_DANE');
      if (d.aktywny && d.rola === 'wlasciciel' && db.dost.filter(x => x.aktywny && x.rola === 'wlasciciel').length <= 1) throw blad('OSTATNI_WLASCICIEL');
      d.aktywny = false; return { ok: true };
    },
  };

  G.demoRpc = function (nazwa, a) {
    return new Promise((ok, zle) => setTimeout(() => {
      if (!navigator.onLine) return zle(blad('BRAK_SIECI', true));
      try { if (!F[nazwa]) throw blad('NIEZNANA_FUNKCJA'); ok(JSON.parse(JSON.stringify(F[nazwa](a)))); } catch (e) { zle(e); }
    }, 140));
  };
})();

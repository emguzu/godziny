/* Godziny — stan aplikacji, pamięć lokalna, kolejka niezapisanych zmian i synchronizacja. */
(function () {
  'use strict';
  const G = window.G;
  const PRE = G.demo ? 'godziny.demo.' : 'godziny.';
  const LS = G.LS = {
    get(k, d) { try { const v = localStorage.getItem(PRE + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    /* Pełna pamięć: zwalniamy kopie miesięcy (da się je pobrać ponownie) i próbujemy jeszcze raz — kolejka zmian jest ważniejsza. */
    set(k, v) {
      const s = JSON.stringify(v);
      try { localStorage.setItem(PRE + k, s); return true; } catch (e) { /* niżej */ }
      try {
        Object.keys(localStorage).forEach(x => { if ((x.indexOf(PRE + 'm.') === 0 || x === PRE + 'pods') && x !== PRE + k) localStorage.removeItem(x); });
        localStorage.setItem(PRE + k, s); return true;
      } catch (e) { return false; }
    },
    del(k) { try { localStorage.removeItem(PRE + k); } catch (e) { /* nic */ } },
  };

  const S = G.S = {
    rola: null, nazwa: '', prac: [], mies: {}, pods: null,
    ust: { norma_dzienna: 8, mnoznik_nadg: 1.5, mnoznik_weekend: 2 },
    kolejka: G.demo ? [] : LS.get('kolejka', []),
    zapis: { stan: 'ok', czas: null }, bledy: {},
  };
  /* Domyślna grupa i „oko" przy pierwszym uruchomieniu zależą od układu: tylko 'komp' (komputer z myszą) startuje
     z wszystkimi i widocznymi kwotami. G.uklad ustawia dopiero app.js, a ten plik wczytuje się wcześniej, więc bierzemy
     tę samą wartość z <html data-uklad>, zapisaną przez skrypt w <head> index.html (te same warunki co ustalUklad()). */
  const komp = (G.uklad || document.documentElement.dataset.uklad) === 'komp';
  G.lok = Object.assign({ przerwa: 0, krok: 15, grupa: komp ? 'wszyscy' : 'teren', oko: komp, motyw: 'light', baner: false, suwak: false,
    zmiany: { montaz: ['06:00', '14:00'], malarz: ['06:00', '14:00'], produkcja: ['06:00', '14:00'] } }, LS.get('lok', {}));
  G.zapiszLok = () => LS.set('lok', G.lok);
  /* Kopie danych pobranych z bazy (miesiące, podsumowanie, start). Kolejka niewysłanych zmian zostaje. */
  G.czyscPamiec = function () {
    S.mies = {}; S.pods = null; S.dostepy = null;
    if (G.demo) return;
    LS.del('start');
    try { Object.keys(localStorage).forEach(k => { if (k.indexOf(PRE + 'm.') === 0 || k === PRE + 'pods') localStorage.removeItem(k); }); } catch (e) { /* nic */ }
  };
  /* To urządzenie przechodzi na inny token tej samej osoby (np. po wygenerowaniu własnego nowego linku). */
  G.ustawToken = function (t) {
    G.token = t;
    if (G.demo) return;
    LS.set('token', t);
    const c = LS.get('start', null); if (c) { c._tok = t; LS.set('start', c); }
  };

  let seq = Date.now(), rew = 0;
  G.klucz = (pid, d) => pid + '|' + d;
  G.wlasciciel = () => S.rola === 'wlasciciel';
  /* Rola 'kontrola': czyta wszystko tak jak właściciel (wszystkie grupy, stawki, kwoty, zaliczki, podsumowanie),
     ale niczego nie zmienia. G.widziKwoty() = prawo do odczytu kwot; G.wlasciciel() zostaje jedynym prawem do zmian
     w rozliczeniu, pracownikach, ustawieniach i linkach. Baza i tak odrzuca zapisy kontroli (BRAK_UPRAWNIEN). */
  G.kontrola = () => S.rola === 'kontrola';
  G.widziKwoty = () => S.rola === 'wlasciciel' || S.rola === 'kontrola';
  G.prac = id => S.prac.find(p => p.id === id);

  /* ---- start ---- */
  function przyjmijStart(j) {
    S.rola = j.rola; S.nazwa = j.nazwa || '';
    S.ust = Object.assign(S.ust, j.ustawienia || {});
    ['norma_dzienna', 'mnoznik_nadg', 'mnoznik_weekend'].forEach(k => { S.ust[k] = +S.ust[k]; });
    S.prac = G.sortPrac((j.pracownicy || []).map(p => { if (p.stawka != null) p.stawka = +p.stawka; return p; }));
  }
  G.start = async function () {
    try {
      const j = await G.rpc('godz_start', {});
      /* Inny token niż ten, dla którego zapisano kopie lokalne (np. kierownik na urządzeniu właściciela):
         kopie mogą zawierać stawki, zaliczki i inne grupy — usuwamy je, zanim cokolwiek zostanie pokazane. */
      const c = !G.demo && LS.get('start', null);
      if (c && c._tok !== G.token) G.czyscPamiec();
      przyjmijStart(j);
      if (!G.demo) LS.set('start', Object.assign({ _tok: G.token }, j));
      return true;
    } catch (e) {
      const c = !G.demo && LS.get('start', null);
      if (e.siec && c && c._tok === G.token) { przyjmijStart(c); return true; }
      throw e;
    }
  };

  /* ---- miesiące ---- */
  const norm = w => {
    w.start_t = w.start_t ? String(w.start_t).slice(0, 5) : null; w.koniec_t = w.koniec_t ? String(w.koniec_t).slice(0, 5) : null;
    w.dzien = String(w.dzien).slice(0, 10); w.przerwa_min = +w.przerwa_min || 0; w.godz_podst = +w.godz_podst || 0; w.godz_nadg = +w.godz_nadg || 0; w.uwagi = w.uwagi || '';
    return w;
  };
  function mies(k) { return S.mies[k] || (S.mies[k] = { wpisy: {}, zaliczki: [], zamkniety: false, stan: 'brak', czas: 0, proba: 0 }); }
  G.mies = mies;
  function nalozKolejke(k) {
    const m = mies(k);
    /* Kontrola ogląda to, co jest w bazie — bez niewysłanych zmian, które mogły zostać na tym urządzeniu po kimś innym. */
    if (G.kontrola()) return;
    S.kolejka.forEach(q => { if (q.k.slice(-10, -3) !== k) return; if (q.usun) delete m.wpisy[q.k]; else m.wpisy[q.k] = Object.assign({}, q.w); });
  }
  function doPamieci(k) { if (!G.demo) { const m = mies(k); LS.set('m.' + k, { wpisy: m.wpisy, zaliczki: G.widziKwoty() ? m.zaliczki : [], zamkniety: m.zamkniety, czas: m.czas }); } }
  G.wczytajMies = function (k, wymus) {
    const m = mies(k);
    if (m.stan === 'laduje') return m.obietnica;
    if (m.stan === 'ok' && !wymus) return Promise.resolve(m);
    if (m.stan === 'brak' && !G.demo) {
      const c = LS.get('m.' + k, null);
      if (c) { m.wpisy = c.wpisy || {}; m.zaliczki = c.zaliczki || []; m.zamkniety = !!c.zamkniety; m.czas = c.czas || 1; nalozKolejke(k); }
    }
    m.stan = 'laduje';
    m.obietnica = (async () => {
      try {
        /* Odpowiedź, która wyruszyła przed potwierdzeniem zapisu, może nieść starszą wersję wpisu,
           którego nie ma już w kolejce — wtedy pobieramy jeszcze raz, zamiast nadpisać nowsze dane. */
        let j, r0, proba = 0;
        do { r0 = rew; j = await G.rpc('godz_miesiac', { p_rok: +k.slice(0, 4), p_miesiac: +k.slice(5, 7) }); } while (r0 !== rew && ++proba < 4);
        if (S.mies[k] !== m) return m;
        m.wpisy = {};
        (j.wpisy || []).forEach(w => { norm(w); m.wpisy[G.klucz(w.pracownik_id, w.dzien)] = w; });
        m.zaliczki = (j.zaliczki || []).map(z => { z.kwota = +z.kwota; z.dzien = String(z.dzien).slice(0, 10); return z; });
        m.zamkniety = !!j.zamkniety; m.czas = Date.now(); m.stan = 'ok'; m.swieze = true;
        nalozKolejke(k); doPamieci(k);
      } catch (e) {
        m.stan = 'offline'; m.proba = Date.now(); m.swieze = false;
        if (e.kod === 'BRAK_DOSTEPU') G.brakDostepu('zly');
      }
      G.odswiez();
      return m;
    })();
    return m.obietnica;
  };
  /* Wywoływane z widoków przy każdym rysowaniu: ładuje raz, po błędzie ponawia nie częściej niż co 15 s. */
  G.potrzebny = function (k) {
    const m = mies(k);
    if (m.stan === 'brak' || (m.stan === 'offline' && Date.now() - m.proba > 15000)) G.wczytajMies(k);
    /* Dane starsze niż minuta odświeżamy w tle, żeby nie pracować na stanie sprzed zmian z innego urządzenia. */
    else if (m.stan === 'ok' && Date.now() - m.czas > 60000 && navigator.onLine && !wTrakcie && (G.kontrola() || !S.kolejka.some(q => q.k.slice(-10, -3) === k))) G.wczytajMies(k, true);
    return m;
  };
  G.laduje = m => m.stan === 'laduje' && !m.czas;
  G.wpis = (pid, d) => mies(G.ym(d)).wpisy[G.klucz(pid, d)] || null;
  G.zamkniety = d => mies(G.ym(d)).zamkniety;
  /* Kontrola niczego nie wysyła: kolejka, która została na urządzeniu po kimś innym, jej nie dotyczy (zostaje nietknięta). */
  G.wKolejce = (pid, d) => { if (G.kontrola()) return false; const k = G.klucz(pid, d); return S.kolejka.some(q => q.k === k); };

  /* ---- zmiany wpisów (optymistycznie) ---- */
  /* lista: pełne wpisy albo {pracownik_id, dzien, usun:true}. Zwraca listę do cofnięcia. */
  G.zmien = function (lista) {
    const cof = [];
    if (G.kontrola()) return cof; /* podgląd — bez zmian */
    lista.forEach(e => {
      const k = G.klucz(e.pracownik_id, e.dzien), m = mies(G.ym(e.dzien));
      if (m.zamkniety) return;
      const stary = m.wpisy[k] ? Object.assign({}, m.wpisy[k]) : null;
      let q;
      if (e.usun) {
        if (!stary) return;
        delete m.wpisy[k]; q = { k: k, n: ++seq, usun: true, pracownik_id: e.pracownik_id, dzien: e.dzien };
      } else {
        const w = G.licz(e, S.ust.norma_dzienna);
        delete w.zmienil; delete w.updated_at;
        m.wpisy[k] = w; q = { k: k, n: ++seq, w: w };
      }
      cof.push({ pracownik_id: e.pracownik_id, dzien: e.dzien, stary: stary });
      const i = S.kolejka.findIndex(x => x.k === k);
      if (i >= 0) S.kolejka[i] = q; else S.kolejka.push(q);
      delete S.bledy[k];
    });
    if (cof.length) { zapiszKolejke(); new Set(cof.map(c => G.ym(c.dzien))).forEach(doPamieci); planuj(700); ustawZapis(navigator.onLine ? 'zapis' : 'offline'); G.odswiez(); }
    return cof;
  };
  G.cofnij = cof => G.zmien(cof.map(c => c.stary ? c.stary : { pracownik_id: c.pracownik_id, dzien: c.dzien, usun: true }));

  /* ---- kolejka ---- */
  let wTrakcie = false, proby = 0, zegar = null;
  const ODSTEPY = [2000, 10000, 30000, 60000];
  function zapiszKolejke() { if (!G.demo) LS.set('kolejka', S.kolejka); }
  function ustawZapis(stan) { S.zapis = { stan: stan, czas: stan === 'ok' ? Date.now() : S.zapis.czas }; if (G.pigOdswiez) G.pigOdswiez(); }
  function planuj(ms) { clearTimeout(zegar); zegar = setTimeout(G.wyslij, ms); }
  function zdejmij(lista) { const n = new Set(lista.map(q => q.n)); S.kolejka = S.kolejka.filter(q => !n.has(q.n)); rew++; }
  const przyjmij = j => (j && j.wpisy || []).forEach(w => { norm(w); const k = G.klucz(w.pracownik_id, w.dzien); if (!S.kolejka.some(q => q.k === k)) mies(G.ym(w.dzien)).wpisy[k] = w; });
  const kodTrwaly = e => !e.siec && e.kod !== 'BRAK_DOSTEPU' && e.kod !== 'MIESIAC_ZAMKNIETY';
  /* Jeden błędny wpis nie może blokować reszty kolejki: po odmowie całej paczki wysyłamy wpisy pojedynczo. */
  async function pojedynczo(ups) {
    let zle = 0;
    for (const q of ups) {
      if (!S.kolejka.some(x => x.n === q.n)) continue;
      try { const j = await G.rpc('godz_zapisz_wpisy', { p_wpisy: [q.w] }); zdejmij([q]); przyjmij(j); }
      catch (e) { if (!kodTrwaly(e)) throw e; S.bledy[q.k] = e.kod || 'BLAD'; zle++; }
    }
    return zle;
  }
  /* Serwer odmówił, bo któryś miesiąc jest zamknięty: sprawdzamy które, odrzucamy tylko ich zmiany, resztę wysyłamy dalej. */
  async function poZamknieciu(paczka) {
    const klucze = Array.from(new Set(paczka.map(q => q.k.slice(-10, -3))));
    const zamk = [];
    for (const k of klucze) { const m = await G.wczytajMies(k, true); if (m.stan === 'ok' && m.zamkniety) zamk.push(k); }
    if (!zamk.length) return false;
    S.kolejka = S.kolejka.filter(q => zamk.indexOf(q.k.slice(-10, -3)) < 0); rew++;
    zapiszKolejke();
    for (const k of zamk) await G.wczytajMies(k, true);
    return true;
  }

  G.wyslij = async function () {
    clearTimeout(zegar);
    if (wTrakcie || !G.token || G.kontrola()) return;
    if (!S.kolejka.length) { if (S.zapis.stan !== 'ok') ustawZapis('ok'); return; }
    wTrakcie = true; ustawZapis('zapis');
    const paczka = S.kolejka.slice(0, 200);
    try {
      const ups = paczka.filter(q => !q.usun);
      let zle = 0;
      S.bledy = {};
      if (ups.length) {
        let j = null;
        try { j = await G.rpc('godz_zapisz_wpisy', { p_wpisy: ups.map(q => q.w) }); }
        catch (e) { if (!kodTrwaly(e)) throw e; if (ups.length === 1) { S.bledy[ups[0].k] = e.kod || 'BLAD'; zle = 1; } else zle = await pojedynczo(ups); j = null; }
        if (j) { zdejmij(ups); przyjmij(j); }
      }
      for (const q of paczka.filter(x => x.usun)) {
        if (!S.kolejka.some(x => x.n === q.n)) continue;
        try { await G.rpc('godz_usun_wpis', { p_pracownik: q.pracownik_id, p_dzien: q.dzien }); zdejmij([q]); }
        catch (e) { if (!kodTrwaly(e)) throw e; S.bledy[q.k] = e.kod || 'BLAD'; zle++; }
      }
      wTrakcie = false;
      zapiszKolejke(); new Set(paczka.map(q => q.k.slice(-10, -3))).forEach(doPamieci);
      const czeka = S.kolejka.filter(q => !S.bledy[q.k]).length;
      if (zle) { ustawZapis('blad'); planuj(czeka ? 50 : ODSTEPY[Math.min(proby++, 3)]); }
      else { proby = 0; if (S.kolejka.length) { ustawZapis('zapis'); planuj(50); } else ustawZapis('ok'); }
    } catch (e) {
      zapiszKolejke();
      if (e.kod === 'BRAK_DOSTEPU') { wTrakcie = false; G.brakDostepu('zly'); return; }
      if (e.kod === 'MIESIAC_ZAMKNIETY') {
        let odrzucono = false;
        try { odrzucono = await poZamknieciu(paczka); } catch (x) { /* niżej */ }
        wTrakcie = false;
        if (odrzucono) { G.toast('Miesiąc jest zamknięty — zmiany w nim nie zostały zapisane'); proby = 0; ustawZapis(S.kolejka.length ? 'zapis' : 'ok'); if (S.kolejka.length) planuj(50); }
        else { ustawZapis(navigator.onLine ? 'blad' : 'offline'); planuj(ODSTEPY[Math.min(proby++, 3)]); }
      } else { wTrakcie = false; ustawZapis('offline'); planuj(ODSTEPY[Math.min(proby++, 3)]); }
    }
    G.odswiez();
  };
  window.addEventListener('online', () => { proby = 0; if (G.pigOdswiez) G.pigOdswiez(); G.wyslij(); Object.keys(S.mies).forEach(k => { if (S.mies[k].stan === 'offline') G.wczytajMies(k); }); if (G.odswiez) G.odswiez(); });
  window.addEventListener('offline', () => { if (S.kolejka.length) ustawZapis('offline'); else if (G.pigOdswiez) G.pigOdswiez(); if (G.odswiez) G.odswiez(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden || !S.rola) return; if (S.kolejka.length) G.wyslij(); if (G.odswiez) G.odswiez(); });

  /* ---- operacje właściciela (bez kolejki, wymagają sieci) ---- */
  G.wykonaj = async function (nazwa, args, komunikat) {
    if (G.kontrola()) { G.toast('Ten link służy tylko do podglądu'); return null; }
    try { return await G.rpc(nazwa, args); } catch (e) {
      if (e.kod === 'BRAK_DOSTEPU') G.brakDostepu('zly');
      else G.toast(e.siec ? 'Brak internetu. Spróbuj ponownie, gdy wróci sieć.' : (komunikat || 'Nie udało się zapisać') + ' (' + (G.KODY[e.kod] || e.kod) + ')');
      return null;
    }
  };
  G.KODY = { BRAK_UPRAWNIEN: 'brak uprawnień', MIESIAC_ZAMKNIETY: 'miesiąc zamknięty', BLEDNE_DANE: 'błędne dane', OSTATNI_WLASCICIEL: 'to ostatni dostęp właściciela', BRAK_PRACOWNIKA: 'nie ma takiej osoby', ZA_DUZO_WPISOW: 'za dużo wpisów naraz' };
  G.wczytajPods = async function () {
    if (!G.widziKwoty()) return;
    try { const j = await G.rpc('godz_podsumowanie', { p_ile: 12 }); S.pods = { miesiace: j.miesiace || [], czas: Date.now() }; if (!G.demo) LS.set('pods', S.pods); }
    catch (e) { if (!S.pods && !G.demo) S.pods = LS.get('pods', null); }
    G.odswiez();
  };

  /* ---- listy pomocnicze ---- */
  G.widoczni = function (ma) {
    const gr = G.widziKwoty() ? G.lok.grupa : 'wszyscy';
    return S.prac.filter(p => (p.aktywny || (ma && ma(p))) && (gr === 'wszyscy' || (gr === 'teren' ? p.grupa !== 'produkcja' : p.grupa === 'produkcja')));
  };
  G.wpisyMies = k => Object.values(mies(k).wpisy);
  /* Dni robocze (pn–pt bez świąt) przed dzisiejszym bez wpisu, u aktywnych osób. */
  G.braki = function (k, osoby) {
    const m = mies(k), dz = G.dzis(), o = [];
    G.listaDni(+k.slice(0, 4), +k.slice(5, 7)).forEach(d => { if (d >= dz || !G.roboczy(d)) return; osoby.forEach(p => { if (p.aktywny && !m.wpisy[G.klucz(p.id, d)]) o.push({ p: p, d: d }); }); });
    return o;
  };
})();

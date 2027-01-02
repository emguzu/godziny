/* Godziny — suwak godzin: pasek zmiany z dwoma uchwytami (start, koniec), które przesuwa się palcem albo myszą w bok.
   Krok 30 min, oś zwykle 5:00–22:00; przytrzymanie uchwytu przy krawędzi rozszerza ją na całą dobę.
   Część 1 (G.su) to same przeliczenia osi i czasu — bez DOM, da się je sprawdzić w node.
   Część 2 to rysowanie, gest i zapis przez G.zmien — działa tylko w przeglądarce. */
(function () {
  'use strict';

  /* ================= 1. przeliczenia (bez DOM) ================= */
  const KROK = 30, OD = 300, DO = 1320, DOBA = 1440;
  const M = { KROK: KROK, OD: OD, DO: DO };
  M.min = t => +String(t).slice(0, 2) * 60 + +String(t).slice(3, 5);
  /* Suwak jest tylko dla pracy z obiema godzinami tego samego dnia (koniec po starcie). Zmiana nocna, wpis ręczny,
     brak godziny i inne statusy zostają przy zwykłym pasku. */
  M.ok = w => !!w && w.status === 'praca' && !!w.start_t && !!w.koniec_t && M.min(w.koniec_t) > M.min(w.start_t);
  /* Oś: 5–22, a gdy wpis z niej wystaje — cała doba. */
  M.skala = (s, e) => s < OD || e > DO ? [0, DOBA] : [OD, DO];
  /* minuty -> ułamek szerokości osi (0–1) i z powrotem: x wskaźnika -> minuty (jeszcze bez zaokrąglenia) */
  M.ul = (m, lo, hi) => Math.max(0, Math.min(1, (m - lo) / (hi - lo)));
  M.zX = (x, lewy, szer, lo, hi) => szer > 0 ? lo + Math.max(0, Math.min(1, (x - lewy) / szer)) * (hi - lo) : lo;
  M.snap = (m, krok) => Math.round(m / krok) * krok;
  /* najbliższa kratka w stronę kier (+1 / -1); godzina spoza kratek (np. 15:15) najpierw do niej dochodzi */
  M.krokDo = (m, kier, krok) => kier > 0 ? Math.floor(m / krok) * krok + krok : Math.ceil(m / krok) * krok - krok;
  /* Granice przesuwanego końca: w osi, na kratce, start najpóźniej krok przed końcem, koniec najwcześniej krok po starcie
     i najpóźniej 23:30 (praca po północy to osobny temat). Gdy nie ma dozwolonego miejsca, zostaje to, co było. */
  M.ogr = function (pole, m, s, e, lo, hi, krok) {
    const d = Math.ceil(lo / krok) * krok, g = Math.floor(Math.min(hi, DOBA - krok) / krok) * krok;
    if (pole === 'start') { const max = Math.min(g, Math.floor((e - krok) / krok) * krok); return max < d ? s : Math.max(d, Math.min(max, m)); }
    const min = Math.max(d, Math.ceil((s + krok) / krok) * krok); return min > g ? e : Math.max(min, Math.min(g, m));
  };
  /* Granice nigdy nie przesuwają godziny w stronę przeciwną do żądanej (ref = godzina wyjściowa, cel = dokąd miała iść,
     r = co wyszło po M.ogr). Dotyczy wpisów spoza kratek albo spoza granic, np. 7:15–7:30 czy koniec 23:45: zostaje ref. */
  M.wStrone = (ref, cel, r) => cel === ref || (r - ref) * (cel - ref) <= 0 ? ref : r;
  /* Godzina z położenia wskaźnika. Godzina wyjściowa m0 (także spoza kratek, np. 7:15, albo spoza granic, np. 23:45)
     zostaje sobą, dopóki wskaźnik nie odejdzie o pół kratki — powrót uchwytu na miejsce niczego nie zmienia. */
  M.zRuchu = function (pole, x, lewy, szer, lo, hi, s, e, m0) {
    const su = M.zX(x, lewy, szer, lo, hi);
    if (Math.abs(su - m0) < KROK / 2) return m0;
    const cel = M.snap(su, KROK);
    return M.wStrone(m0, cel, M.ogr(pole, cel, s, e, lo, hi, KROK));
  };
  /* Strzałka na uchwycie: najbliższa kratka w stronę kier; gdy w tę stronę nie ma miejsca, godzina zostaje. */
  M.klawisz = function (pole, s, e, kier) {
    const stara = pole === 'start' ? s : e, cel = M.krokDo(stara, kier, KROK);
    return M.wStrone(stara, cel, M.ogr(pole, cel, s, e, 0, DOBA, KROK));
  };
  /* Zakres uchwytu dla czytnika ekranu: start najpóźniej krok przed końcem, koniec najwcześniej krok po starcie. */
  M.zakres = function (pole, s, e) {
    if (pole === 'start') return [Math.min(0, s), Math.max(s, M.ogr('start', DOBA, s, e, 0, DOBA, KROK))];
    return [Math.min(e, M.ogr('koniec', 0, s, e, 0, DOBA, KROK)), Math.max(e, DOBA - KROK)];
  };
  /* który uchwyt jest bliżej x (xs, xe = położenie startu i końca) */
  M.pole = (x, xs, xe) => x <= (xs + xe) / 2 ? 'start' : 'koniec';
  /* Ile minut na końcu odcinka to nadgodziny. Ta sama zasada co G.licz i G.pasekZmiany: dzień powszedni — ponad normę
     (przerwa nie liczy się do normy), weekend — wszystko. Służy tylko do koloru odcinka; liczby godzin liczy G.licz. */
  M.nadMin = function (s, e, przerwa, normaH, weekend) {
    const t = Math.max(0, e - s);
    return weekend ? t : Math.max(0, Math.min(t, t - (przerwa || 0) - normaH * 60));
  };
  /* małe liczby godzin na osi: co 3 h, a na całej dobie co 6 h -> [{m, l (% osi)}] */
  M.liczby = function (lo, hi) {
    const co = hi - lo > DO - OD ? 360 : 180, r = [];
    for (let m = Math.floor(lo / co) * co + co; m < hi; m += co) r.push({ m: m, l: Math.round(M.ul(m, lo, hi) * 10000) / 100 });
    return r;
  };
  /* zmienne CSS: s, e (start i koniec w % osi), q (ile % odcinka to godziny w normie), il (działki osi: co godzinę albo co 3 h) */
  M.zmienne = function (s, e, lo, hi, nad) {
    const f = m => Math.round(M.ul(m, lo, hi) * 10000) / 100;
    return { s: f(s), e: f(e), q: e > s ? Math.round((1 - Math.max(0, Math.min(e - s, nad)) / (e - s)) * 10000) / 100 : 100, il: hi - lo > DO - OD ? 8 : (hi - lo) / 60 };
  };
  /* Początek gestu. Przesuwanie rusza dopiero przy wyraźnym ruchu w bok: uchwyt pod palcem 10 px i 1,5 raza bardziej w bok
     niż w pion (mysz 6 px i 1 raz), palec na samym torze 12 px i 2 razy. Ruch w pionie zostaje przewijaniem strony
     (mysz niczego nie przewija, więc u niej gest po prostu czeka). Wynik: 'ciag', 'porzuc' albo null (jeszcze nie wiadomo). */
  M.decyzja = function (dx, dy, uchw, mysz) {
    dx = Math.abs(dx); dy = Math.abs(dy);
    const prog = uchw ? (mysz ? 6 : 10) : 12, skos = uchw ? (mysz ? 1 : 1.5) : 2;
    if (dx >= prog && dx > skos * dy) return 'ciag';
    if (!mysz && dy >= 10 && dy >= dx) return 'porzuc';
    return null;
  };
  /* czy wskaźnik stoi przy krawędzi osi po stronie przesuwanego uchwytu i jest jeszcze dokąd iść */
  M.przyBrzegu = (pole, x, lewy, szer, s, e) => pole === 'start' ? x <= lewy + 1 && s > 0 : x >= lewy + szer - 1 && e < DOBA - KROK;
  /* następna godzina przy trzymaniu uchwytu na krawędzi (oś już na całą dobę) */
  M.brzegKrok = (pole, s, e) => M.klawisz(pole, s, e, pole === 'start' ? -1 : 1);

  if (typeof module !== 'undefined' && module.exports) module.exports = M;
  if (typeof window === 'undefined' || typeof document === 'undefined' || !window.G) return;

  /* ================= 2. rysowanie, gest, zapis ================= */
  const G = window.G, esc = G.esc;
  G.su = M;
  const weekend = d => G.weekend(d), norma = () => +G.S.ust.norma_dzienna || 8;
  const nadW = (w, s, e) => M.nadMin(s, e, +w.przerwa_min || 0, norma(), weekend(w.dzien));
  const styl = z => '--s:' + z.s + ';--e:' + z.e + ';--q:' + z.q + ';--il:' + z.il;
  const liczbyH = (lo, hi) => M.liczby(lo, hi).map(x => '<span class="su-l" style="left:' + x.l + '%">' + (x.m / 60) + '</span>').join('');
  const tekstU = (pole, m) => (pole === 'start' ? 'start ' : 'koniec ') + G.fmtT(G.zMin(m));

  G.suwakOk = M.ok;
  /* HTML suwaka dla wpisu w (musi spełniać G.suwakOk) i osoby p. Uchwyty to przyciski role="slider":
     strzałki w lewo i w prawo zmieniają godzinę o 30 min i zapisują. data-f trzyma fokus po przerysowaniu (G.zFokusem). */
  G.suwak = function (w, p) {
    const s = M.min(w.start_t), e = M.min(w.koniec_t), sk = M.skala(s, e), lo = sk[0], hi = sk[1], kto = esc(G.nazwa(p));
    const u = (pole, m, z) => '<button type="button" class="su-u su-' + (pole === 'start' ? 'us' : 'uk') + '" role="slider" aria-orientation="horizontal" data-su="' + pole + '" data-f="su' + pole + w.pracownik_id +
      '" aria-label="' + (pole === 'start' ? 'Start' : 'Koniec') + ': ' + kto + '" aria-valuemin="' + z[0] + '" aria-valuemax="' + z[1] + '" aria-valuenow="' + m + '" aria-valuetext="' + tekstU(pole, m) +
      '" aria-keyshortcuts="ArrowLeft ArrowRight" title="' + (pole === 'start' ? 'Start' : 'Koniec') + ' — przeciągnij"><i></i></button>';
    return '<div class="su" data-sp="' + esc(w.pracownik_id) + '" data-sd="' + w.dzien + '" data-lo="' + lo + '" data-hi="' + hi + '" style="' + styl(M.zmienne(s, e, lo, hi, nadW(w, s, e))) + '">' +
      '<div class="su-i"><i class="su-o"></i><i class="su-d"></i><i class="su-s"></i><span class="su-ll" aria-hidden="true">' + liczbyH(lo, hi) + '</span>' + u('start', s, M.zakres('start', s, e)) + u('koniec', e, M.zakres('koniec', s, e)) + '</div></div>';
  };

  /* ---- stan gestu ---- */
  let c = null, brzT = 0, dym = null;
  let seria = null; /* seria strzałek na jednym uchwycie (wspólne „Cofnij") — patrz klawiatura na końcu pliku */
  /* Uchwyt, który dostał fokus od myszy albo palca, oddaje go po geście: fokusu wtedy nie widać (:focus-visible),
     a strzałki zmieniałyby godzinę zamiast dnia. Z klawiatury (Tab) uchwyt działa jak dotąd. */
  function bezFokusu() { const f = document.activeElement; if (f && f.classList && f.classList.contains('su-u') && f.blur) f.blur(); }
  const teraz = () => Date.now();
  /* Gest trwa: uchwyt jest przesuwany albo palec dopiero co dotknął paska (do 1 s — potem samo trzymanie palca nie wstrzymuje ekranu).
     W tym czasie G.render i odświeżanie arkuszy są odkładane (G.suOdloz), żeby pasek nie został podmieniony pod palcem. */
  G.suTrwa = () => !!c && (c.on || teraz() - c.t0 < 1000);
  function nadrob() { if (G.suOdloz && !G.suTrwa()) { G.suOdloz = false; G.render(); } }
  const mniejRuchu = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function wibr(ms) { try { if (navigator.vibrate && !mniejRuchu()) navigator.vibrate(ms); } catch (e) { /* nic */ } }
  const wpisC = x => G.wpis(x.pid, x.d);
  const wolno = x => !G.kontrola() && !G.zamkniety(x.d) && M.ok(wpisC(x));
  /* Pasek podmieniony między dotknięciem a ruchem (np. przyszła odpowiedź bazy): szukamy tego samego paska w nowym drzewie. */
  function znajdz(x) {
    if (x.el && document.contains(x.el)) return x.el;
    const kor = x.ark ? (G.arkusze.length ? G.arkusze[G.arkusze.length - 1].el : null) : document.getElementById('ekran');
    const el = kor ? Array.from(kor.querySelectorAll('.su')).find(n => n.dataset.sp === x.pid && n.dataset.sd === x.d) : null;
    if (el) x.el = el;
    return el || null;
  }

  /* duży podgląd godziny nad paskiem (pod palcem byłby zasłonięty); w poziomie idzie za wskaźnikiem */
  function dymEl() {
    if (!dym || !document.contains(dym)) {
      dym = document.createElement('div'); dym.className = 'su-dym'; dym.hidden = true; dym.setAttribute('aria-hidden', 'true');
      dym.innerHTML = '<small></small><b></b><small></small>';
      document.body.appendChild(dym);
    }
    return dym;
  }
  function dymek(x, px, py) {
    if (!x) { if (dym) dym.hidden = true; return; }
    dymEl();
    if (dym.hidden) { dym.hidden = false; x.dh = dym.offsetHeight; }
    const pol = dym.offsetWidth / 2 + 8, gora = x.el.getBoundingClientRect().top;
    let ty = gora - x.dh - 36; if (ty < 8) ty = py + 56;
    dym.style.transform = 'translate(' + Math.round(Math.max(pol, Math.min(window.innerWidth - pol, px))) + 'px,' + Math.round(ty) + 'px) translateX(-50%)';
  }

  /* pasek i teksty obok niego na żywo — liczone tak jak przy zapisie (G.licz), ale bez zapisu */
  function pokaz(x, m) {
    const st = x.pole === 'start';
    if (x.rys && m === (st ? x.s : x.e)) return;
    if (x.rys) wibr(m % 60 ? 4 : 9);
    if (st) x.s = m; else x.e = m;
    x.rys = true;
    const el = x.el, tmp = G.licz(Object.assign({}, x.w, { start_t: G.zMin(x.s), koniec_t: G.zMin(x.e), godz_podst: 0, godz_nadg: 0 }), norma());
    el.style.cssText = styl(M.zmienne(x.s, x.e, x.lo, x.hi, nadW(tmp, x.s, x.e)));
    [['start', x.s], ['koniec', x.e]].forEach(a => {
      const b = el.querySelector('.su-u[data-su="' + a[0] + '"]'); if (!b) return;
      const z = M.zakres(a[0], x.s, x.e);
      b.setAttribute('aria-valuemin', z[0]); b.setAttribute('aria-valuemax', z[1]);
      b.setAttribute('aria-valuenow', a[1]); b.setAttribute('aria-valuetext', tekstU(a[0], a[1]));
    });
    const wiersz = el.closest('.w'), tr = el.closest('tr'), ark = el.closest('.ark-tr');
    if (wiersz && G.opisWpisu) {
      const o = G.opisWpisu(tmp), b = wiersz.querySelector('.w-g b'), sm = wiersz.querySelector('.w-g small');
      if (b) b.innerHTML = o.l1; if (sm) sm.innerHTML = o.l2;
    }
    if (tr) {
      const ust = (n, v) => { const i = tr.querySelector('input[data-p="' + n + '"]'); if (i && i !== document.activeElement) i.value = v; };
      ust('start', G.fmtT(tmp.start_t)); ust('koniec', G.fmtT(tmp.koniec_t)); ust('podst', G.fmtH(tmp.godz_podst)); ust('nadg', G.fmtH(tmp.godz_nadg));
    }
    if (ark) {
      const wy = ark.querySelector('.wylicz'); if (wy && G.wyliczOpis) wy.innerHTML = G.wyliczOpis(tmp);
      [['start', tmp.start_t], ['koniec', tmp.koniec_t]].forEach(a => { const b = ark.querySelector('.pole-b[data-a="czas"][data-v="' + a[0] + '"] b'); if (b) b.textContent = G.fmtT(a[1]); });
    }
    if (dym) {
      const razem = G.razemH(tmp);
      dym.children[1].textContent = G.fmtT(G.zMin(m));
      dym.children[2].textContent = 'razem ' + G.fmtHh(razem) + (tmp.godz_nadg && !weekend(tmp.dzien) ? ' · nadgodziny ' + G.fmtHh(tmp.godz_nadg) : '');
    }
  }

  /* Zapis jednej godziny tak samo jak pola Start i Koniec: kopia wpisu, nowa godzina, godz_podst i godz_nadg wyzerowane
     (policzy je G.zmien przez G.licz), przerwa bez zmian. Zwraca listę do cofnięcia albo null, gdy nic nie zapisano. */
  function zapisz(pid, d, pole, m) {
    const w = G.wpis(pid, d);
    if (G.kontrola() || G.zamkniety(d) || !M.ok(w)) return null;
    const t = G.zMin(m);
    if (w[pole + '_t'] === t) return null;
    const b = Object.assign({}, w);
    b.status = 'praca'; b[pole + '_t'] = t; b.godz_podst = 0; b.godz_nadg = 0;
    if (M.min(b.koniec_t) <= M.min(b.start_t)) return null;
    const cof = G.zmien([b]);
    return cof.length ? cof : null;
  }
  const komunikat = (pid, pole, m) => G.nazwa(G.prac(pid)) + ': ' + tekstU(pole, m);
  function poZapisie(pid) {
    if (G.blysk) G.blysk([pid]);
    if (!G.lok.suwak) { G.lok.suwak = true; G.zapiszLok(); } /* podpowiedź „przesuń koniec paska" już niepotrzebna */
  }

  /* ---- gest ---- */
  function ciagStart(e) {
    const x = c, el = znajdz(x), w = el && wpisC(x);
    if (!el || !wolno(x)) { porzuc(); return; }
    const r = el.querySelector('.su-i').getBoundingClientRect();
    x.w = Object.assign({}, w);
    x.s0 = x.s = M.min(w.start_t); x.e0 = x.e = M.min(w.koniec_t);
    x.lo = +el.dataset.lo; x.hi = +el.dataset.hi; x.lewy = r.left; x.szer = r.width;
    /* uchwyt złapany pod palcem nie przeskakuje: zostaje odstęp z chwili dotknięcia. Palec na torze = uchwyt idzie pod palec. */
    x.od = x.uchw ? x.x - (r.left + M.ul(x.pole === 'start' ? x.s : x.e, x.lo, x.hi) * r.width) : 0;
    x.on = true; x.rys = false; x.bt = 0;
    clearTimeout(x.zeg);
    el.classList.add('su-ciag');
    const b = el.querySelector('.su-u[data-su="' + x.pole + '"]'); if (b) b.classList.add('su-ciag');
    try { el.setPointerCapture(x.id); } catch (e2) { /* nic */ }
    dymEl().children[0].textContent = (x.pole === 'start' ? 'Start · ' : 'Koniec · ') + G.nazwa(G.prac(x.pid));
    wibr(12);
    ciagRuch(e.clientX, e.clientY);
  }
  function ciagRuch(px, py) {
    const x = c;
    if (!document.contains(x.el)) { koniec(true); return; } /* pasek zniknął pod palcem (np. ekran „Brak dostępu") — bez zapisu */
    const st = x.pole === 'start', xf = px - x.od;
    /* uchwyt przytrzymany przy krawędzi osi: godzina sama idzie dalej (brzeg), aż wskaźnik wróci do środka */
    if (x.bt) {
      if (st ? xf > x.lewy + 12 : xf < x.lewy + x.szer - 12) { if (x.bt > 0) clearInterval(x.bt); x.bt = 0; x.od = px - (x.lewy + M.ul(st ? x.s : x.e, x.lo, x.hi) * x.szer); }
      dymek(x, px, py); return;
    }
    pokaz(x, M.zRuchu(x.pole, xf, x.lewy, x.szer, x.lo, x.hi, x.s, x.e, st ? x.s0 : x.e0));
    if (M.przyBrzegu(x.pole, xf, x.lewy, x.szer, x.s, x.e)) { clearInterval(brzT); brzT = x.bt = setInterval(brzeg, 330); }
    dymek(x, px, py);
  }
  /* wskaźnik trzyma uchwyt przy krawędzi: oś rozszerza się na całą dobę i co chwilę dochodzi pół godziny (np. budowa do nocy) */
  function brzeg() {
    const x = c;
    if (!x || !x.on || !x.bt || x.bt < 0 || !document.contains(x.el)) { clearInterval(brzT); brzT = 0; if (x && x.bt > 0) x.bt = 0; return; }
    if (x.hi - x.lo < DOBA) {
      x.lo = 0; x.hi = DOBA; x.el.dataset.lo = 0; x.el.dataset.hi = DOBA;
      const ll = x.el.querySelector('.su-ll'); if (ll) ll.innerHTML = liczbyH(0, DOBA);
      x.rys = false; pokaz(x, x.pole === 'start' ? x.s : x.e);
    }
    const m = M.brzegKrok(x.pole, x.s, x.e);
    /* dalej się nie da: zegar staje, ale tryb krawędzi zostaje (-1), żeby powrót wskaźnika nie cofnął godziny skokiem */
    if (m === (x.pole === 'start' ? x.s : x.e)) { clearInterval(x.bt); brzT = 0; x.bt = -1; return; }
    pokaz(x, m);
  }
  /* dotknięcie bez przesuwania (albo ruch w pionie): nic się nie zmienia, odłożone rysowanie rusza */
  function porzuc() {
    const x = c; c = null;
    if (x) { clearTimeout(x.zeg); bezFokusu(); }
    nadrob();
  }
  function koniec(anul) {
    const x = c; c = null;
    if (!x) return;
    clearTimeout(x.zeg);
    if (x.bt > 0) clearInterval(x.bt);
    clearInterval(brzT); brzT = 0; x.bt = 0;
    bezFokusu(); /* przed G.render — inaczej G.zFokusem przywróciłby fokus na nowym uchwycie */
    if (!x.on) { nadrob(); return; }
    dymek(null);
    const jest = document.contains(x.el);
    if (jest) { try { x.el.releasePointerCapture(x.id); } catch (e) { /* nic */ } x.el.classList.remove('su-ciag'); }
    /* kliknięcie kończące przesuwanie nie może niczego zaznaczyć ani otworzyć */
    const stop = e => { e.stopPropagation(); e.preventDefault(); };
    document.addEventListener('click', stop, { capture: true, once: true });
    setTimeout(() => document.removeEventListener('click', stop, { capture: true }), 350);
    const st = x.pole === 'start', m = st ? x.s : x.e;
    /* zapis tylko wtedy, gdy godzina naprawdę się zmieniła; przerwany gest (przewijanie, utrata wskaźnika) niczego nie zapisuje */
    if (!anul && jest && m !== (st ? x.s0 : x.e0)) {
      const cof = zapisz(x.pid, x.d, x.pole, m);
      if (cof) { seria = null; poZapisie(x.pid); G.toast(komunikat(x.pid, x.pole, m), () => G.cofnij(cof)); }
    }
    /* jedno rysowanie po geście: przywraca teksty po przerwaniu i nadrabia wszystko, co odłożono w trakcie */
    G.suOdloz = false;
    G.render();
  }

  document.addEventListener('pointerdown', e => {
    /* stary gest, którego koniec nie dotarł (iOS wysyła go czasem do usuniętego elementu), nie może blokować następnych */
    if (c && (!c.on || !document.contains(c.el))) { if (c.on) koniec(true); else porzuc(); }
    /* nowy wskaźnik główny w trakcie przesuwania = koniec starego gestu nie dotarł: przerywamy bez zapisu, żeby ekran nie został wstrzymany */
    if (c && c.on && e.isPrimary && e.pointerId !== c.id) { koniec(true); return; }
    if (c ||!e.isPrimary || !G.S.rola || (e.pointerType === 'mouse' && e.button !== 0)) return;
    const el = e.target.closest ? e.target.closest('.su') : null;
    if (!el) return;
    const x = { el: el, id: e.pointerId, x: e.clientX, y: e.clientY, t0: teraz(), on: false, pid: el.dataset.sp, d: el.dataset.sd, ark: !!el.closest('.ark'), mysz: e.pointerType === 'mouse' };
    if (!wolno(x)) return;
    const r = el.querySelector('.su-i').getBoundingClientRect(), lo = +el.dataset.lo, hi = +el.dataset.hi, w = wpisC(x);
    const xs = r.left + M.ul(M.min(w.start_t), lo, hi) * r.width, xe = r.left + M.ul(M.min(w.koniec_t), lo, hi) * r.width;
    x.pole = M.pole(e.clientX, xs, xe);
    /* czy wskaźnik trzyma sam uchwyt (z zapasem): wtedy uchwyt nie przeskakuje pod palec i próg ruchu jest mniejszy */
    x.uchw = x.pole === 'start' ? e.clientX >= xs - 36 && e.clientX <= xs + 12 : e.clientX <= xe + 36 && e.clientX >= xe - 12;
    c = x;
    /* palec leży bez ruchu dłużej niż sekundę: ekran przestaje czekać (G.suTrwa), więc odłożone rysowanie trzeba nadrobić */
    x.zeg = setTimeout(() => { if (c === x && !x.on) nadrob(); }, 1050);
  });
  window.addEventListener('pointermove', e => {
    if (!c || e.pointerId !== c.id) return;
    /* mysz puszczona poza oknem (zgubione pointerup): gest kończy się bez zapisu, zamiast iść dalej za samym kursorem */
    if (c.mysz && !(e.buttons & 1)) { if (c.on) koniec(true); else porzuc(); return; }
    if (c.on) { ciagRuch(e.clientX, e.clientY); return; }
    const dec = M.decyzja(e.clientX - c.x, e.clientY - c.y, c.uchw, c.mysz);
    if (dec === 'ciag') ciagStart(e); else if (dec === 'porzuc') porzuc();
  });
  window.addEventListener('pointerup', e => { if (c && e.pointerId === c.id) { if (c.on) koniec(false); else porzuc(); } });
  window.addEventListener('pointercancel', e => { if (c && e.pointerId === c.id) { if (c.on) koniec(true); else porzuc(); } });
  /* Przechwycenie wskaźnika zerwane w trakcie przesuwania: koniec bez zapisu. Na dotyku przeglądarka sama przechwytuje wskaźnik
     na dotkniętym elemencie (uchwycie); gdy ciagStart() przenosi przechwycenie na pasek, to zdarzenie przychodzi od uchwytu — to nie koniec gestu. */
  document.addEventListener('lostpointercapture', e => { if (c && c.on && e.pointerId === c.id && (e.target === c.el || !document.contains(c.el))) koniec(true); });
  /* w trakcie przesuwania strona nie może się przewijać (na iOS samo touch-action: pan-y nie zawsze wystarcza) */
  document.addEventListener('touchmove', e => { if (c && c.on && e.cancelable) e.preventDefault(); }, { passive: false });
  document.addEventListener('contextmenu', e => { if (e.target.closest && e.target.closest('.su') && (c || (e.pointerType && e.pointerType !== 'mouse'))) e.preventDefault(); });
  /* Mysz nie daje uchwytowi fokusu (zdarzenia wskaźnika idą dalej); fokus uchwytu zostaje dla klawiatury.
     Pole, które miało fokus, traci go tak jak przy zwykłym kliknięciu obok — wpisywana w nim wartość zapisuje się jak dotąd. */
  document.addEventListener('mousedown', e => {
    if (!e.target.closest || !e.target.closest('.su-u')) return;
    e.preventDefault();
    const f = document.activeElement; if (f && f !== document.body && f.blur) f.blur();
  });
  window.addEventListener('blur', () => { if (c) { if (c.on) koniec(true); else porzuc(); } });

  /* ---- klawiatura: strzałki na uchwycie = 30 min w lewo / w prawo, zapis od razu ----
     Seria naciśnięć na tym samym uchwycie ma jedno „Cofnij", które wraca do godziny sprzed serii.
     Seria trwa tylko, dopóki wpis jest dokładnie taki, jaki zostawiło jej ostatnie naciśnięcie: każda inna zmiana
     (przeciągnięcie, przerwa, uwagi, status, cofnięcie) zaczyna nową, żeby „Cofnij" nie zabrało cudzej zmiany.
     Faza przechwytywania + preventDefault: strzałki nie zmieniają wtedy dnia (skróty w app.js). */
  const odcisk = w => w ? [w.status, w.start_t, w.koniec_t, w.przerwa_min, w.godz_podst, w.godz_nadg, w.uwagi || ''].join('|') : '';
  document.addEventListener('keydown', e => {
    const b = e.target && e.target.closest ? e.target.closest('.su-u') : null;
    if (!b || e.ctrlKey || e.metaKey || e.altKey) return;
    const kier = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[e.key];
    if (!kier) return;
    e.preventDefault();
    const el = b.closest('.su'); if (!el || c) return;
    const pid = el.dataset.sp, d = el.dataset.sd, pole = b.dataset.su, w = G.wpis(pid, d);
    if (!wolno({ pid: pid, d: d })) return;
    const s = M.min(w.start_t), en = M.min(w.koniec_t), stara = pole === 'start' ? s : en;
    const m = M.klawisz(pole, s, en, kier);
    if (m === stara) return;
    const przed = odcisk(w);
    const cof = zapisz(pid, d, pole, m);
    if (!cof) return;
    const kl = pid + '|' + d + '|' + pole;
    if (!seria || seria.kl !== kl || seria.po !== przed || teraz() - seria.t > 8000) seria = { kl: kl, cof: cof };
    seria.t = teraz(); seria.po = odcisk(G.wpis(pid, d));
    const pierwsze = seria.cof;
    poZapisie(pid);
    G.toast(komunikat(pid, pole, m), () => { seria = null; G.cofnij(pierwsze); });
  }, true);
})();

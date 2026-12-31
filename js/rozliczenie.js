/* Godziny — ekran Rozliczenie (tylko właściciel): kafle, tabela, zaliczki, wykres SVG, zamknięcie miesiąca. */
(function () {
  'use strict';
  const G = window.G, esc = G.esc, S = G.S;
  const st = () => G.stan;
  const ymk = () => G.ymZ(st().rok, st().mies);
  const kw = n => G.lok.oko ? G.fmtZl(n) : '•••';
  const hh = n => G.fmtH(Math.round(n * 10) / 10);
  let podsProba = 0, fokusWykres = null;
  /* Prognoza to szacunek, więc kwoty są zaokrąglone do pełnych złotych i poprzedzone znakiem ≈. */
  const zlSz = n => G.fmtLiczba(n, 0) + '\u00a0zł';
  const kwSz = n => G.lok.oko ? '≈\u00a0' + zlSz(n) : '•••';
  const SZAC = ' <span class="szac">szacunek</span>';
  /* Rozpisanie prognozy osoby, np. „śr. 8 h + 2,1 h nadg. × 9 dni"; bez doliczenia — krótki powód. */
  function rozpis(x) {
    if (!x.dni) return x.n ? 'bez dni do doliczenia' : 'brak przepracowanych dni do średniej';
    return 'śr.\u00a0' + hh(x.srP) + '\u00a0h' + (x.srN >= 0.05 ? ' + ' + hh(x.srN) + '\u00a0h nadg.' : '') + ' ×\u00a0' + x.dni + '\u00a0' + G.odm(x.dni, 'dzień', 'dni', 'dni');
  }

  function dane() {
    const k = ymk(), m = G.mies(k), dz = G.dzis(), wpisy = G.wpisyMies(k);
    const wiersze = G.rozlicz(S.prac, wpisy, m.zaliczki, S.ust), zywe = G.sumuj(wiersze);
    /* Miesiąc zamknięty: sumy grup i suma końcowa pochodzą z migawki zapisanej przy zamknięciu (stawki z tamtego dnia).
       Wierszy osób kontrakt nie zwraca, więc są liczone po obecnych stawkach — różnicę zgłaszamy na ekranie. */
    const mig = m.zamkniety ? zPods(st().rok, st().mies) : null;
    const zMig = o => { const x = {}; ['osob', 'podst', 'nadg_rob', 'nadg_week', 'wynagrodzenie', 'zaliczki'].forEach(n => { x[n] = +o[n] || 0; }); return x; };
    const maMig = !!(mig && mig.razem && mig.razem.podst != null);
    return {
      k: k, m: m, wiersze: wiersze, sm: maMig ? zMig(mig.razem) : zywe,
      /* Prognoza na koniec miesiąca (G.prognozuj w util.js): tylko właściciel, tylko miesiąc bieżący i niezamknięty. */
      prog: G.wlasciciel() && !m.zamkniety && k === G.ym(dz) ? G.prognozuj(wiersze, wpisy, k, dz, S.ust) : null,
      sg: g => maMig && mig.grupy && mig.grupy[g] ? zMig(mig.grupy[g]) : G.sumuj(wiersze.filter(r => r.p.grupa === g)),
      rozni: maMig && (Math.abs(zywe.wynagrodzenie - (+mig.razem.wynagrodzenie || 0)) > 0.005 || Math.abs(zywe.zaliczki - (+mig.razem.zaliczki || 0)) > 0.005),
    };
  }
  function zPods(r, mi) { return S.pods && S.pods.miesiace.find(x => x.rok === r && x.miesiac === mi); }
  function roznica(teraz, bylo, nazwa) {
    if (!bylo) return '<small class="kaf-r"></small>';
    const p = (teraz - bylo) / bylo * 100;
    return '<small class="kaf-r">' + (p >= 0 ? '▲' : '▼') + ' ' + G.fmtLiczba(Math.abs(p), 1) + '% do ' + nazwa + '</small>';
  }

  function tabela(d) {
    const u = S.ust, s = st(), pr = d.prog;
    /* Kolumna „Prognoza" (tylko gdy jest prognoza; nie trafia na wydruk): komórka osoby ma rozpisanie w title. */
    const kp = (n, tyt) => !pr ? '' : '<td class="l t-prog bez-druku"' + (tyt ? ' title="' + esc(tyt) + '"' : '') + '>' + (n == null ? '—' : G.lok.oko ? zlSz(n) : '•••') + '</td>';
    const sumaP = w => w.reduce((a, r) => a + (pr.osoby[r.p.id].wyn || 0), 0);
    let h = '<div class="tab-w druk"><table class="tab tab-roz"><caption class="tylko-druk">Rozliczenie: ' + G.fmtMies(s.rok, s.mies) + '</caption><thead><tr><th>Pracownik</th><th class="l">Stawka</th><th class="l">Podst. h</th><th class="l">Nadg. h ×' + G.fmtH(u.mnoznik_nadg) + '</th><th class="l">Weekend h ×' + G.fmtH(u.mnoznik_weekend) + '</th><th class="l">Wynagrodzenie</th>' + (pr ? '<th class="l t-prog bez-druku">Prognoza <small>szac.</small></th>' : '') + '<th class="l">Zaliczki</th><th class="l">Do wypłaty</th></tr></thead>';
    G.GRUPY.forEach(g => {
      const w = d.wiersze.filter(r => r.p.grupa === g); if (!w.length) return;
      const sg = d.sg(g), zw = s.zwin.has(g);
      h += '<tbody><tr class="t-gr"><th colspan="2"><button type="button" class="lnk zwij" data-a="zwin" data-v="' + g + '" aria-expanded="' + !zw + '"><i class="troj' + (zw ? '' : ' otw') + '"></i>' + G.GRUPA_N[g] + ' <small>' + w.length + '</small></button></th><td class="l">' + hh(sg.podst) + '</td><td class="l nadg">' + hh(sg.nadg_rob) + '</td><td class="l nadg">' + hh(sg.nadg_week) + '</td><td class="l">' + kw(sg.wynagrodzenie) + '</td>' + (pr ? kp(sumaP(w)) : '') + '<td class="l">' + kw(sg.zaliczki) + '</td><td class="l"><b>' + kw(sg.wynagrodzenie - sg.zaliczki) + '</b></td></tr>';
      if (!zw) w.forEach(r => {
        h += '<tr class="' + (r.wyn == null ? 'bez-st' : '') + '"><th scope="row"><button type="button" class="lnk" data-a="osobaZRozl" data-v="' + r.p.id + '">' + esc(G.nazwa(r.p)) + '</button></th><td class="l">' + (r.p.stawka == null ? '—' : G.lok.oko ? G.fmtLiczba(r.p.stawka, 2) : '•••') + '</td><td class="l">' + hh(r.podst) + '</td><td class="l nadg">' + (r.rob ? hh(r.rob) : '') + '</td><td class="l nadg">' + (r.week ? hh(r.week) : '') + '</td><td class="l">' + (r.wyn == null ? '—\u00a0zł' : kw(r.wyn)) + '</td>' + (pr ? kp(pr.osoby[r.p.id].wyn, rozpis(pr.osoby[r.p.id])) : '') +
          '<td class="l"><button type="button" class="lnk lnk-zal" data-a="zaliczki" data-v="' + r.p.id + '" aria-label="Zaliczki: ' + esc(G.nazwa(r.p)) + '">' + (r.zal ? kw(r.zal) : '+') + '</button></td><td class="l"><b>' + (r.wyn == null ? '—\u00a0zł' : kw(r.doWyp)) + '</b></td></tr>';
      });
      h += '</tbody>';
    });
    return h + '<tfoot><tr class="t-sum"><th colspan="2">Razem</th><td class="l">' + hh(d.sm.podst) + '</td><td class="l">' + hh(d.sm.nadg_rob) + '</td><td class="l">' + hh(d.sm.nadg_week) + '</td><td class="l">' + kw(d.sm.wynagrodzenie) + '</td>' + (pr ? kp(pr.wyn) : '') + '<td class="l">' + kw(d.sm.zaliczki) + '</td><td class="l">' + kw(d.sm.wynagrodzenie - d.sm.zaliczki) + '</td></tr></tfoot></table></div>';
  }
  /* Wzór wynagrodzenia osoby, np. „168 h × 32,00 + 12 h × 48,00 + 8 h × 64,00" — pokazywany tylko przy włączonym oku. */
  function wzor(r) {
    if (r.wyn == null || r.p.stawka == null) return '';
    const st0 = +r.p.stawka, cz = [[r.podst, st0], [r.rob, st0 * S.ust.mnoznik_nadg], [r.week, st0 * S.ust.mnoznik_weekend]].filter(x => x[0] > 0);
    return cz.map(x => hh(x[0]) + '\u00a0h\u00a0×\u00a0' + G.fmtLiczba(x[1], 2)).join(' + ');
  }
  function karty(d) {
    let h = '<p class="notka">Obróć telefon, aby zobaczyć pełną tabelę ze stawkami</p>';
    G.GRUPY.forEach(g => {
      const w = d.wiersze.filter(r => r.p.grupa === g); if (!w.length) return;
      const sg = d.sg(g);
      h += '<section class="gr"><h2 class="gr-n">' + G.GRUPA_N[g] + ' · ' + kw(sg.wynagrodzenie - sg.zaliczki) + '</h2><ul class="wiersze">' + w.map(r =>
        '<li class="w karta-r' + (r.wyn == null ? ' bez-st' : '') + '"><button type="button" class="w-gl" data-a="zaliczki" data-v="' + r.p.id + '"><span class="w-n">' + esc(G.nazwa(r.p)) + '<small>' + hh(r.podst) + '\u00a0h' + (r.rob + r.week ? ' <em>+' + hh(r.rob + r.week) + '</em>' : '') + (r.zal ? ' · zaliczki ' + kw(r.zal) : '') + '</small>' + (G.lok.oko && wzor(r) ? '<small class="w-wz">' + wzor(r) + '</small>' : '') +
        (d.prog ? '<small class="w-wz w-pr">Prognoza (szac.) ' + (r.wyn == null ? '' : kwSz(d.prog.osoby[r.p.id].wyn) + ' · ') + rozpis(d.prog.osoby[r.p.id]) + '</small>' : '') + '</span><span class="w-g"><small>Do wypłaty</small><b>' + (r.wyn == null ? '—\u00a0zł' : kw(r.doWyp)) + '</b></span></button></li>').join('') + '</ul></section>';
    });
    return h;
  }

  /* Wykres rysowany w układzie współrzędnych viewBox i rozciągany do szerokości karty (width="100%"), więc nie
     trzeba go przerysowywać przy zmianie rozmiaru okna. Szerokość W jest szacowana z okna i układu (bez mierzenia
     elementu), żeby tekst 14 px zostawał w przybliżeniu tekstem 14 px. Każdy miesiąc jest przyciskiem. */
  function wykres(el) {
    const ms = (S.pods && S.pods.miesiace || []).slice(-12), s = st();
    if (!ms.length) { el.innerHTML = '<p class="notka">' + (navigator.onLine ? 'Brak danych do wykresu' : 'Wykres wymaga połączenia z internetem') + '</p>'; return; }
    const iw0 = window.innerWidth, u = G.uklad;
    const W = Math.round(Math.max(300, Math.min(1100, u === 'tel' ? iw0 - 67 : u === 'sr' ? iw0 - 96 - 67 : iw0 >= 1600 ? 325 : iw0 - 220 - 83)));
    const H = G.niski ? 180 : u === 'tel' ? 220 : 280, gt = 26, gb = 26, tryb = s.wykres;
    const d = ms.map(m => { const r = m.razem || {}; return tryb === 'h' ? [+r.podst || 0, +r.nadg_rob || 0, +r.nadg_week || 0] : [+r.wynagrodzenie || 0, 0, 0]; });
    const sumy = d.map(x => x[0] + x[1] + x[2]), max = Math.max(1, Math.max.apply(null, sumy)), krok = W / Math.max(ms.length, 6), bw = Math.min(46, krok * 0.66), ph = H - gt - gb;
    /* Wąski ekran: etykiety wartości nad 12 słupkami nachodziłyby na siebie, więc zostaje tylko wybrany miesiąc (reszta jest w tabeli „Dane wykresu"). */
    const iw = ms.findIndex(m => m.rok === s.rok && m.miesiac === s.mies), ciasno = krok < 44, zEtykieta = i => !ciasno || i === (iw >= 0 ? iw : ms.length - 1);
    const kol = ['var(--series)', 'var(--signal)', 'var(--series-3)'];
    const wart = i => tryb === 'h' ? G.fmtLiczba(sumy[i], 0) : G.lok.oko ? G.fmtLiczba(sumy[i] / 1000, 0) : '•••';
    let svg = '<line x1="0" x2="' + W + '" y1="' + (H - gb + 0.5) + '" y2="' + (H - gb + 0.5) + '" stroke="var(--line)" stroke-width="1.5"/>';
    ms.forEach((m, i) => {
      const x = krok * i + (krok - bw) / 2, wybr = m.rok === s.rok && m.miesiac === s.mies; let y = H - gb;
      svg += '<g class="wy-m' + (wybr ? ' wy-wybr' : '') + '" role="button" tabindex="0" data-a="wykresMies" data-v="' + G.ymZ(m.rok, m.miesiac) + '"' + (wybr ? ' aria-current="true"' : '') + ' aria-label="' + G.fmtMies(m.rok, m.miesiac) + ': ' + (tryb === 'h' ? G.fmtLiczba(sumy[i], 0) + ' h' : G.lok.oko ? G.fmtZl(sumy[i]) : 'kwota ukryta') + '">' +
        '<rect class="wy-t" x="' + (krok * i).toFixed(1) + '" y="0" width="' + krok.toFixed(1) + '" height="' + H + '" fill="transparent"/><g opacity="' + (wybr ? 1 : 0.55) + '">';
      d[i].forEach((v, j) => { if (!v) return; const hgt = v / max * ph; y -= hgt; svg += '<rect x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + Math.max(0, hgt - 1).toFixed(1) + '" fill="' + (wybr && tryb !== 'h' ? 'var(--accent)' : kol[j]) + '"/>'; });
      svg += '</g>' + (wybr ? '<rect x="' + x.toFixed(1) + '" y="' + (H - gb + 2) + '" width="' + bw.toFixed(1) + '" height="3" fill="var(--accent)"/>' : '') +
        (zEtykieta(i) ? '<text x="' + Math.max(22, Math.min(W - 22, x + bw / 2)).toFixed(1) + '" y="' + (y - 7).toFixed(1) + '" text-anchor="middle" class="wy-w' + (wybr ? ' wy-b' : '') + '">' + wart(i) + '</text>' : '') +
        '<text x="' + (x + bw / 2).toFixed(1) + '" y="' + (H - 5) + '" text-anchor="middle" class="wy-o' + (wybr ? ' wy-b' : '') + '">' + G.MIES[m.miesiac - 1].slice(0, 3) + '</text></g>';
    });
    const p = ms[0], o = ms[ms.length - 1];
    el.innerHTML = '<svg width="100%" viewBox="0 0 ' + W + ' ' + H + '" role="group" aria-label="' + (tryb === 'h' ? 'Godziny' : 'Wynagrodzenia') + ' w ostatnich ' + ms.length + ' miesiącach, od ' + G.fmtMies(p.rok, p.miesiac) + ' do ' + G.fmtMies(o.rok, o.miesiac) + '. Stuknij miesiąc, aby otworzyć jego rozliczenie. Szczegóły w tabeli Dane wykresu.">' + svg + '</svg>';
  }
  function blokWykresu() {
    const s = st(), ms = (S.pods && S.pods.miesiace || []).slice(-12);
    return '<section class="karta wy bez-druku"><div class="wy-g"><h2>Porównanie miesięcy</h2>' + G.seg('Wykres', 'wykres', [['h', 'Godziny'], ['zl', 'Kwoty']], s.wykres) + '</div><div id="wykres"></div>' +
      '<p class="legenda">' + (s.wykres === 'h' ? '<span><i style="background:var(--series)"></i> podstawowe</span><span><i style="background:var(--signal)"></i> nadgodziny</span><span><i style="background:var(--series-3)"></i> weekend</span>' : '<span><i style="background:var(--series)"></i> wynagrodzenia, tys. zł</span>') + '</p>' +
      '<details class="wy-d"><summary>Dane wykresu</summary><div class="tab-w"><table class="tab tab-m"><thead><tr><th>Miesiąc</th><th class="l">Podst.</th><th class="l">Nadg.</th><th class="l">Weekend</th><th class="l">Wynagrodzenia</th></tr></thead><tbody>' +
      ms.map(m => { const r = m.razem || {}; return '<tr><th scope="row">' + (m.zamkniety ? G.ik('klodka') : '') + G.fmtMies(m.rok, m.miesiac) + '</th><td class="l">' + hh(+r.podst || 0) + '</td><td class="l">' + hh(+r.nadg_rob || 0) + '</td><td class="l">' + hh(+r.nadg_week || 0) + '</td><td class="l">' + kw(+r.wynagrodzenie || 0) + '</td></tr>'; }).join('') + '</tbody></table></div></details></section>';
  }

  const R = G.widoki.rozl = {
    wejscie() { G.wczytajPods(); },
    render() {
      if (!G.wlasciciel()) return '';
      /* Fokus na słupku wykresu: wykres jest rysowany dopiero w po(), już po tym, jak G.zFokusem próbował przywrócić
         fokus, więc zapamiętujemy miesiąc tutaj (stary ekran jeszcze istnieje) i oddajemy fokus po narysowaniu.
         Zostaje też na czas szkieletu wczytywania; znika, gdy użytkownik sam przeniósł fokus gdzie indziej. */
      const ae = document.activeElement, fg = ae && ae.closest && ae.closest('#wykres [data-a="wykresMies"]');
      if (fg) fokusWykres = fg.dataset.v; else if (ae && ae !== document.body && ae.id !== 'ekran') fokusWykres = null;
      const s = st(), d = dane(), m = G.potrzebny(d.k), zam = m.zamkniety;
      if (!S.pods && Date.now() - podsProba > 20000) { podsProba = Date.now(); G.wczytajPods(); }
      let h = G.naglMies('<button type="button" class="b b-ik bez-druku" data-a="oko" aria-pressed="' + !G.lok.oko + '" aria-label="' + (G.lok.oko ? 'Ukryj kwoty' : 'Pokaż kwoty') + '">' + G.ik(G.lok.oko ? 'oko' : 'okoOff') + '</button>') + G.paskiStanu(zam ? G.fmtMies(s.rok, s.mies) : null, m);
      if (!navigator.onLine && m.czas > 1) h += '<p class="notka">Stan z ' + G.fmtCzas(m.czas) + '</p>';
      if (G.laduje(m)) return h + G.szkielet(8);
      const pm = G.przesunMies(s.rok, s.mies, -1), pop = zPods(pm[0], pm[1]), po = pop && pop.razem, nz = G.MIES_D[pm[1] - 1];
      const ten = d.sm;
      const razem = (+ten.podst || 0) + (+ten.nadg_rob || 0) + (+ten.nadg_week || 0), nadg = (+ten.nadg_rob || 0) + (+ten.nadg_week || 0);
      /* Kafel: etykieta, wartość i zawsze dokładnie dwie linie 14 px pod spodem (pusta linia trzyma wysokość). */
      const pusta = '<small class="kaf-r"></small>';
      const kaf = (et, w, l1, l2, kl) => '<div class="kaf-l' + (kl || '') + '"><small class="kaf-e">' + et + '</small><b>' + w + '</b>' + (l1 || pusta) + (l2 || pusta) + '</div>';
      const pr = d.prog;
      h += '<div class="kafle-l' + (pr ? ' kafle-5' : '') + '">' +
        kaf('Do wypłaty', kw((+ten.wynagrodzenie || 0) - (+ten.zaliczki || 0)), '<small class="kaf-r">zaliczki ' + kw(+ten.zaliczki || 0) + '</small>', '', ' kaf-gl') +
        kaf('Wynagrodzenia' + (zam ? '' : ' (szac.)'), kw(+ten.wynagrodzenie || 0), roznica(+ten.wynagrodzenie || 0, po && +po.wynagrodzenie, nz)) +
        /* Prognoza: tylko bieżący, otwarty miesiąc. Szacunek — przerywana ramka, znak ≈, etykieta „szacunek"; nie trafia na wydruk. */
        (pr ? kaf('Prognoza na koniec miesiąca' + SZAC, kwSz(pr.wyn), '<small class="kaf-r">' + (pr.dni ? 'jeszcze ' + pr.dni + ' ' + G.odm(pr.dni, 'dzień roboczy', 'dni robocze', 'dni roboczych') : 'bez pozostałych dni roboczych') + ' · ' + (G.lok.oko ? '+' + zlSz(pr.dod) : '+•••') + ' do dziś</small>',
          '<small class="kaf-r">wg średniej dziennej każdej osoby</small>', ' kaf-pr bez-druku') : '') +
        kaf('Godziny razem', G.fmtLiczba(razem, 0) + '\u00a0h', roznica(razem, po && (+po.podst + +po.nadg_rob + +po.nadg_week), nz)) +
        kaf('Nadgodziny', G.fmtLiczba(nadg, 0) + '\u00a0h', '<small class="kaf-r">robocze ' + hh(+ten.nadg_rob || 0) + ' · weekend ' + hh(+ten.nadg_week || 0) + '</small>', roznica(nadg, po && (+po.nadg_rob + +po.nadg_week), nz)) + '</div>';
      const bezSt = d.wiersze.filter(r => r.wyn == null), br = G.braki(d.k, S.prac);
      if (bezSt.length) h += '<button type="button" class="pas pas-syg pas-b bez-druku" data-a="idz" data-v="prac">Brak stawki: ' + bezSt.length + ' ' + G.odm(bezSt.length, 'osoba', 'osoby', 'osób') + ' (' + esc(bezSt.slice(0, 3).map(r => G.nazwa(r.p)).join(', ')) + (bezSt.length > 3 ? '…' : '') + ')</button>';
      if (d.rozni) h += '<p class="pas pas-zamk"><span>Sumy pochodzą z rozliczenia zapisanego przy zamknięciu miesiąca. Wiersze osób są liczone po obecnych stawkach i zaliczkach, dlatego nie sumują się do tych kwot.</span></p>';
      if (br.length && !zam) h += '<button type="button" class="pas pas-syg pas-b bez-druku" data-a="idz" data-v="miesiac">Dni robocze bez wpisu: ' + br.length + ' (u ' + new Set(br.map(b => b.p.id)).size + ' ' + G.odm(new Set(br.map(b => b.p.id)).size, 'osoby', 'osób', 'osób') + ')</button>';
      h += '<div class="rozl-uk"><div class="rozl-t">' + (d.wiersze.length ? (G.uklad !== 'tel' ? tabela(d) : karty(d) + '<div class="tylko-druk">' + tabela(d) + '</div>') : '<div class="pusto"><p>Brak danych w tym miesiącu</p></div>') + '</div>' + blokWykresu() + '</div>';
      h += '<div class="stopka bez-druku"><button type="button" class="b b-dr" data-a="drukuj">' + G.ik('druk') + ' Drukuj / PDF</button>' + (zam ? '' : '<button type="button" class="b b-gl" data-a="zamkArkusz"' + (navigator.onLine ? '' : ' disabled title="Wymaga internetu"') + '>' + G.ik('klodka') + ' Zamknij miesiąc</button>') + '</div>';
      return h;
    },
    po(root) {
      const el = root.querySelector('#wykres'); if (!el) return;
      wykres(el);
      if (fokusWykres && !G.arkusze.length) {
        const g = el.querySelector('[data-a="wykresMies"][data-v="' + fokusWykres + '"]') || el.querySelector('.wy-wybr');
        if (g && g.focus) g.focus({ preventScroll: true });
      }
      fokusWykres = null;
    },
    klawisz(e) {
      const g = (e.key === 'Enter' || e.key === ' ') && e.target.closest && e.target.closest('[data-a="wykresMies"]');
      if (g) { e.preventDefault(); R.akcje.wykresMies(g); }
    },
    akcje: {
      oko() { G.lok.oko = !G.lok.oko; G.zapiszLok(); G.render(); },
      wykres(el) { st().wykres = el.dataset.v; G.render(); },
      zwin(el) { const z = st().zwin, g = el.dataset.v; if (z.has(g)) z.delete(g); else z.add(g); G.render(); },
      drukuj() { window.print(); },
      zaliczki(el) { arkuszRozl(el.dataset.v); },
      osobaZRozl(el) { const s = st(); s.osoba = el.dataset.v; G.idz('miesiac'); },
      zamkArkusz() { arkuszZamkniecia(); },
      /* Stuknięcie słupka przełącza rozliczenie na ten miesiąc (ta sama funkcja co strzałki w nagłówku). */
      wykresMies(el) { const s = st(), v = el.dataset.v, n = (+v.slice(0, 4) - s.rok) * 12 + (+v.slice(5, 7) - s.mies); if (n) G.zmienMies(n); },
    },
  };

  function arkuszRozl(pid) {
    const p = G.prac(pid), s = st(), k = ymk(), t = new Date();
    const dom = k === G.ym(G.dzis()) ? G.dzis() : G.ymZ(s.rok, s.mies) + '-' + String(G.dniMies(s.rok, s.mies)).padStart(2, '0');
    let trwa = false, blad = ''; void t;
    G.arkusz({
      tytul: () => esc(G.nazwa(p)) + '<small>' + G.fmtMies(s.rok, s.mies) + '</small>',
      tresc() {
        const d = dane(), r = d.wiersze.find(x => x.p.id === pid) || { podst: 0, rob: 0, week: 0, zal: 0, wyn: null }, zal = d.m.zaliczki.filter(z => z.pracownik_id === pid), zam = d.m.zamkniety;
        const wr = (a, b, kl) => '<div class="dl-w ' + (kl || '') + '"><dt>' + a + '</dt><dd>' + b + '</dd></div>';
        /* Składnik: „168 h × 32,00 zł = 5 376,00 zł" — sumę da się sprawdzić na kalkulatorze. Przy ukrytych kwotach same godziny. */
        const maSt = p.stawka != null && p.stawka !== '', st0 = +p.stawka || 0;
        const skl = (g, mn) => hh(g) + '\u00a0h' + (maSt && G.lok.oko ? ' ×\u00a0' + G.fmtLiczba(st0 * mn, 2) + '\u00a0zł = <b>' + G.fmtZl(G.r2(g * st0 * mn)) + '</b>' : maSt ? ' ×\u00a0•••' : '');
        let h = '<dl class="dl">' + wr('Stawka', !maSt ? 'brak' : (G.lok.oko ? G.fmtLiczba(p.stawka, 2) : '•••') + '\u00a0zł/h') + wr('Godziny podstawowe', skl(r.podst, 1)) + wr('Nadgodziny robocze ×' + G.fmtH(S.ust.mnoznik_nadg), skl(r.rob, S.ust.mnoznik_nadg)) + wr('Nadgodziny weekendowe ×' + G.fmtH(S.ust.mnoznik_weekend), skl(r.week, S.ust.mnoznik_weekend)) +
          wr('Wynagrodzenie', r.wyn == null ? '—\u00a0zł' : kw(r.wyn)) + wr('Zaliczki', (r.zal ? '−\u00a0' : '') + kw(r.zal)) + wr('Do wypłaty', r.wyn == null ? '—\u00a0zł' : kw(r.doWyp), 'dl-s') + '</dl>';
        /* Prognoza osoby (bieżący, otwarty miesiąc): kwota, a bez stawki godziny; pod spodem rozpisanie średniej i dni. */
        const x = d.prog && d.prog.osoby[pid];
        if (x) h += '<dl class="dl dl-prog">' + wr('Prognoza na koniec miesiąca' + SZAC, (r.wyn == null ? '≈\u00a0' + hh(x.podst + x.rob + x.week) + '\u00a0h' : kwSz(x.wyn)) + '<small>' + rozpis(x) + '</small>') + '</dl>';
        h += '<h3>Zaliczki</h3>';
        h += zal.length ? '<ul class="lista-kr">' + zal.map(z => '<li><span>' + G.fmtDK(z.dzien) + (z.opis ? ' · ' + esc(z.opis) : '') + '</span><b>' + kw(z.kwota) + '</b>' + (zam ? '' : '<button type="button" class="b b-ik b-zle" data-a="usunZal" data-v="' + z.id + '" aria-label="Usuń zaliczkę ' + G.fmtZl(z.kwota) + '">' + G.ik('kosz') + '</button>') + '</li>').join('') + '</ul>' : '<p class="notka">Brak zaliczek w tym miesiącu</p>';
        if (!zam) h += '<form class="form-zal" data-a-submit="dodajZal"><div class="pola2"><label class="pole"><span>Kwota zł</span><input name="kwota" data-f="zk" data-zach inputmode="decimal" autocomplete="off" enterkeyhint="next" placeholder="np. 500" aria-describedby="zalBlad"' + (blad ? ' class="zle" aria-invalid="true"' : '') + ' required></label><label class="pole"><span>Data</span><input name="dzien" data-f="zd" data-zach type="date" value="' + dom + '" min="' + k + '-01" max="' + k + '-' + String(G.dniMies(s.rok, s.mies)).padStart(2, '0') + '" required></label></div><p class="blad" id="zalBlad" role="alert">' + esc(blad) + '</p><label class="pole"><span>Notatka</span><input name="opis" data-f="zo" data-zach maxlength="80" autocomplete="off" enterkeyhint="done"></label><button type="submit" class="b b-64 b-gl">' + G.ik('plus') + ' Dodaj zaliczkę</button></form>';
        return h;
      },
      akcje: {
        async usunZal(el, e, a) {
          const m = G.mies(k), z = m.zaliczki.find(x => x.id === el.dataset.v); if (!z) return;
          if (!await G.wykonaj('godz_zaliczka_usun', { p_id: z.id }, 'Nie udało się usunąć zaliczki')) return;
          m.zaliczki = m.zaliczki.filter(x => x !== z); G.render(); G.wczytajPods();
          G.toast('Usunięto zaliczkę ' + G.fmtZl(z.kwota), async () => { const j = await G.wykonaj('godz_zaliczka_zapisz', { p_dane: { pracownik_id: z.pracownik_id, dzien: z.dzien, kwota: z.kwota, opis: z.opis } }); if (j) { j.zaliczka.kwota = +j.zaliczka.kwota; G.mies(k).zaliczki.push(j.zaliczka); G.render(); } });
        },
      },
      async wyslanie(e, a) {
        const f = e.target, kwota = G.liczba(f.kwota.value), dz = f.dzien.value;
        const dzOk = /^\d{4}-\d{2}-\d{2}$/.test(dz) && !G.zamkniety(dz);
        /* Błąd pod polem Kwota (role="alert") i fokus na błędnym polu; arkusz przerysowuje się, a wpisane wartości zostają (data-zach). */
        const zlaKw = !(kwota > 0);
        blad = zlaKw ? 'Wpisz kwotę większą od zera, np. 500' : !dzOk ? 'Wybierz dzień z tego, otwartego miesiąca' : '';
        if (blad) {
          a.odswiez();
          const nf = a.el.querySelector('form');
          if (nf) { nf.kwota.classList.toggle('zle', zlaKw); nf.kwota.toggleAttribute('aria-invalid', zlaKw); nf.dzien.classList.toggle('zle', !dzOk); (zlaKw ? nf.kwota : nf.dzien).focus(); }
          return;
        }
        if (trwa) return;
        trwa = true;
        const j = await G.wykonaj('godz_zaliczka_zapisz', { p_dane: { pracownik_id: pid, dzien: dz, kwota: kwota, opis: f.opis.value.trim() } }, 'Nie udało się dodać zaliczki');
        trwa = false;
        if (!j) return;
        const z = j.zaliczka; z.kwota = +z.kwota; z.dzien = String(z.dzien).slice(0, 10);
        G.mies(G.ym(z.dzien)).zaliczki.push(z);
        f.reset(); f.dzien.value = dom; G.render(); G.wczytajPods(); G.toast('Dodano zaliczkę ' + G.fmtZl(z.kwota));
      },
    });
  }

  function arkuszZamkniecia() {
    const s = st(), k = ymk(), nazwa = G.fmtMies(s.rok, s.mies);
    let spr = false, pokaz = false, trwa = false;
    G.arkusz({
      tytul: 'Zamknięcie: ' + nazwa,
      tresc() {
        const d = dane(), br = G.braki(k, S.prac), bez = d.wiersze.filter(r => r.wyn == null).length, nw = S.kolejka.length, on = navigator.onLine;
        let h = '<ul class="lista-kr lista-spr"><li><span>Dni robocze bez wpisu</span><b>' + br.length + (br.length ? ' (u ' + new Set(br.map(b => b.p.id)).size + ' os.)' : '') + '</b>' + (br.length ? '<button type="button" class="b b-dr" data-a="pokaz" aria-expanded="' + pokaz + '">' + (pokaz ? 'Zwiń' : 'Pokaż') + '</button>' : '') + '</li>';
        if (pokaz) h += '<li class="lista-wew"><ul>' + br.slice(0, 60).map(b => '<li><button type="button" class="lnk" data-a="doDnia" data-v="' + b.d + '">' + esc(G.nazwa(b.p)) + ' · ' + G.fmtDK(b.d) + '</button></li>').join('') + (br.length > 60 ? '<li>… i ' + (br.length - 60) + ' kolejnych</li>' : '') + '</ul></li>';
        h += '<li><span>Osoby bez stawki</span><b>' + bez + '</b></li><li><span>Niewysłane zmiany</span><b>' + nw + '</b></li></ul>';
        if (nw) h += '<p class="blad" role="alert">Poczekaj na wysłanie zmian.</p>';
        if (!on) h += '<p class="blad" role="alert">Zamknięcie wymaga połączenia z internetem.</p>';
        h += '<p class="notka">Po zamknięciu stawki i kwoty tego miesiąca zostają zapisane na stałe, a wpisów nie da się zmieniać, dopóki nie otworzysz miesiąca ponownie.</p>' +
          '<label class="pole-spr"><input type="checkbox" class="pw" data-f="spr"' + (spr ? ' checked' : '') + '><span>Sprawdziłem braki</span></label>' +
          '<button type="button" class="b b-64 b-gl" data-a="zamkMies"' + (spr && !nw && on && !trwa ? '' : ' disabled') + '>Zamknij ' + nazwa + '</button>';
        return h;
      },
      zmiana(e, a) { if (e.target.dataset.f === 'spr') { spr = e.target.checked; a.odswiez(); } },
      akcje: {
        pokaz(el, e, a) { pokaz = !pokaz; a.odswiez(); },
        doDnia(el, e, a) { a.zamknij(); G.stan.dzien = el.dataset.v; G.stan.zazn.clear(); G.idz('dzien'); },
        async zamkMies(el, e, a) {
          trwa = true; a.odswiez();
          const j = await G.wykonaj('godz_zamknij_miesiac', { p_rok: s.rok, p_miesiac: s.mies }, 'Nie udało się zamknąć miesiąca');
          trwa = false;
          if (!j) { a.odswiez(); return; }
          G.mies(k).zamkniety = true; a.zamknij(); G.render(); G.wczytajPods();
          G.toast(nazwa.charAt(0).toUpperCase() + nazwa.slice(1) + ' zamknięty');
        },
      },
    });
  }
})();

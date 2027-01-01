/* Godziny — ekran Miesiąc: siatka pracownicy × dni, obsługa klawiaturą, widok „Osoba". */
(function () {
  'use strict';
  const G = window.G, esc = G.esc, S = G.S;
  const st = () => G.stan;
  const ymk = () => G.ymZ(st().rok, st().mies);
  let rz = [], dni = [], schowek = null, chceFokus = false, przewin = null;
  /* Bez edycji: miesiąc zamknięty albo rola kontrola (podgląd). */
  const bezEdycji = () => G.mies(ymk()).zamkniety || G.kontrola();

  G.naglMies = function (dodatek) {
    const s = st(), t = new Date(), biez = s.rok === t.getFullYear() && s.mies === t.getMonth() + 1, zam = G.mies(ymk()).zamkniety;
    return '<header class="nagl"><div class="nagl-w"><button type="button" class="b b-ik b-56" data-a="miesPop" aria-label="Poprzedni miesiąc">' + G.ik('lewo') + '</button>' +
      '<h1 class="nagl-h1"><span class="nagl-t">' + (zam ? G.ik('klodka') + '<span class="sr">Zamknięty: </span>' : '') + G.fmtMies(s.rok, s.mies) + '</span></h1>' +
      '<button type="button" class="b b-ik b-56" data-a="miesNast" aria-label="Następny miesiąc">' + G.ik('prawo') + '</button>' +
      (biez ? '' : '<button type="button" class="b b-dr" data-a="miesBiez">Bieżący</button>') + '<span class="rozp"></span>' + (dodatek || '') + G.pigulka() + '</div></header>';
  };

  /* Gramatyka wpisu w komórce: 8 | 8,5 | 7-15 | 7-15:30 | 7 1530 | p u c o n w */
  G.parsujKom = function (txt) {
    const t = String(txt).trim().toLowerCase();
    const lit = { p: 'praca', u: 'urlop', c: 'chorobowe', ch: 'chorobowe', o: 'opieka', n: 'nieobecny', w: 'wolne' }[t];
    if (lit) return { typ: 'status', status: lit };
    if (/^\d{1,2}([.,]\d{1,2})?$/.test(t)) { const h = G.liczba(t); return h <= 24 ? { typ: 'h', h: h } : null; }
    const x = /^(\d{1,2}(?:[:.]?\d{2})?)\s*(?:[-–—]|\s)\s*(\d{1,2}(?:[:.]?\d{2})?)$/.exec(t);
    if (x) { const a = G.parseT(x[1]), b = G.parseT(x[2]); if (a && b) return { typ: 'czas', s: a, k: b }; }
    return null;
  };
  function zbuduj(o, pid, d) {
    const w = G.wpis(pid, d), b = { pracownik_id: pid, dzien: d, status: 'praca', uwagi: w ? w.uwagi : '', przerwa_min: 0 };
    if (o.typ === 'status') { if (o.status === 'praca' && w && w.status === 'praca') return Object.assign({}, w); b.status = o.status; }
    else if (o.typ === 'h') { const n = S.ust.norma_dzienna; if (G.weekend(d)) b.godz_nadg = o.h; else { b.godz_podst = Math.min(o.h, n); b.godz_nadg = G.r2(o.h - b.godz_podst); } }
    else { b.start_t = o.s; b.koniec_t = o.k; b.przerwa_min = w && w.start_t ? w.przerwa_min : G.lok.przerwa; }
    return b;
  }
  const tekstWpisu = w => !w ? '' : w.status !== 'praca' ? G.ST_L[w.status].toLowerCase() : w.start_t && w.koniec_t ? G.fmtT(w.start_t) + '-' + G.fmtT(w.koniec_t) : G.reczny(w) ? G.fmtH(G.razemH(w)) : 'p';
  function trescKom(w) {
    if (!w) return '';
    if (w.status !== 'praca') return '<b class="s st-' + w.status + '">' + G.ST_L[w.status] + '</b>';
    const h = G.razemH(w);
    if (!h) return w.start_t || w.koniec_t ? '<span class="trwa">…</span>' : '<b class="s st-praca">P</b>';
    if (G.weekend(w.dzien)) return '<span class="nadg">' + G.fmtH(h) + '</span>';
    return G.fmtH(w.godz_podst) + (w.godz_nadg ? '<sup>+' + G.fmtH(w.godz_nadg) + '</sup>' : '');
  }
  function ariaKom(p, d, w) {
    const sw = G.swieto(d), kiedy = (+d.slice(8)) + ' ' + G.MIES_D[+d.slice(5, 7) - 1] + (sw ? ' (' + sw + ')' : '');
    return G.nazwa(p) + ', ' + kiedy + ', ' + (!w ? 'brak wpisu' : w.status !== 'praca' ? G.ST_N[w.status].toLowerCase() : G.fmtH(G.razemH(w)) + ' godzin' + (w.godz_nadg ? ', w tym ' + G.fmtH(w.godz_nadg) + ' nadgodzin' : ''));
  }
  function infoKom(pid, d) {
    const w = G.wpis(pid, d), p = G.prac(pid), sw = G.swieto(d), pre = esc(G.nazwa(p)) + ' · ' + G.fmtDK(d) + (sw ? ' · ' + esc(sw) : '') + ' · ';
    if (!w) return pre + 'brak wpisu';
    if (w.status !== 'praca') return pre + G.ST_N[w.status] + (w.uwagi ? ' · ' + esc(w.uwagi) : '');
    return pre + (w.start_t || w.koniec_t ? (w.start_t ? G.fmtT(w.start_t) : '…') + '–' + (w.koniec_t ? G.fmtT(w.koniec_t) : '…') + ' · przerwa ' + w.przerwa_min + ' min · ' : G.reczny(w) ? 'ręcznie · ' : '') +
      (G.weekend(d) ? G.fmtHh(w.godz_nadg) + ' nadg. weekendowych' : G.fmtHh(w.godz_podst) + ' podst. + ' + G.fmtHh(w.godz_nadg) + ' nadg.') + (w.uwagi ? ' · ' + esc(w.uwagi) : '');
  }

  const komEl = k => k && document.querySelector('.siatka td.c[data-pid="' + k.pid + '"][data-d="' + k.d + '"]');
  function zakres() {
    const s = st(); if (!s.kom) return [];
    const a = s.kot || s.kom, r1 = rz.indexOf(a.pid), r2 = rz.indexOf(s.kom.pid), c1 = dni.indexOf(a.d), c2 = dni.indexOf(s.kom.d), o = [];
    if (r1 < 0 || r2 < 0 || c1 < 0 || c2 < 0) return [s.kom];
    for (let r = Math.min(r1, r2); r <= Math.max(r1, r2); r++) for (let c = Math.min(c1, c2); c <= Math.max(c1, c2); c++) o.push({ pid: rz[r], d: dni[c] });
    return o;
  }
  function oznacz() {
    const s = st(), root = document.querySelector('.siatka'); if (!root) return;
    root.querySelectorAll('.zak,.fok').forEach(e => { e.classList.remove('zak', 'fok'); });
    root.querySelectorAll('td.c[tabindex="0"]').forEach(e => { e.tabIndex = -1; });
    const z = zakres();
    if (z.length > 1) z.forEach(k => { const e = komEl(k); if (e) e.classList.add('zak'); });
    const f = komEl(s.kom), inf = document.getElementById('sinfo');
    if (f) { f.classList.add('fok'); f.tabIndex = 0; } else { const p = root.querySelector('td.c'); if (p) p.tabIndex = 0; }
    if (inf) inf.innerHTML = s.kom && f ? infoKom(s.kom.pid, s.kom.d) + (z.length > 1 ? ' · zaznaczono ' + z.length + ' komórek' : '') : G.kontrola() ? 'Kliknij komórkę, aby zobaczyć szczegóły dnia · dwuklik — pełny wpis' : 'Strzałki — ruch · Enter — edycja (np. 8, 7-15, u) · Delete — wyczyść · Ctrl+Z — cofnij';
  }
  function fokus(pid, d, rozszerz) {
    const s = st();
    if (rozszerz) { if (!s.kot) s.kot = s.kom; } else s.kot = null;
    s.kom = { pid: pid, d: d };
    const e = komEl(s.kom); if (e) { e.focus({ preventScroll: false }); }
    oznacz();
  }
  function rusz(dr, dc, rozszerz) {
    const s = st(); if (!s.kom) return;
    const r = Math.max(0, Math.min(rz.length - 1, rz.indexOf(s.kom.pid) + dr)), c = Math.max(0, Math.min(dni.length - 1, dni.indexOf(s.kom.d) + dc));
    fokus(rz[r], dni[c], rozszerz);
  }
  function zapamietaj(cof) { if (!cof.length) return; const s = st(); s.cofki.push(cof); if (s.cofki.length > 20) s.cofki.shift(); }
  function poZmianie(dr, dc) {
    const s = st();
    if (dr || dc) { const r = Math.max(0, Math.min(rz.length - 1, rz.indexOf(s.kom.pid) + dr)), c = Math.max(0, Math.min(dni.length - 1, dni.indexOf(s.kom.d) + dc)); s.kom = { pid: rz[r], d: dni[c] }; s.kot = null; }
    chceFokus = true; G.render();
  }
  function edytuj(pocz) {
    const s = st(), el = komEl(s.kom);
    if (!el || bezEdycji() || el.querySelector('input')) return;
    const inp = document.createElement('input');
    inp.className = 'c-in'; inp.setAttribute('aria-label', 'Wpis: ' + el.getAttribute('aria-label')); inp.autocomplete = 'off';
    inp.value = pocz != null ? pocz : tekstWpisu(G.wpis(s.kom.pid, s.kom.d));
    let koniec = false;
    const zamknij = () => { koniec = true; inp.remove(); if (G.renderOdlozony) G.odswiez(); };
    const zatw = (dr, dc) => {
      if (koniec) return true;
      const v = inp.value.trim(), cele = zakres();
      let lista;
      if (!v) lista = cele.filter(k => G.wpis(k.pid, k.d)).map(k => ({ pracownik_id: k.pid, dzien: k.d, usun: true }));
      else {
        const o = G.parsujKom(v);
        if (!o) { inp.classList.add('zle'); const inf = document.getElementById('sinfo'); if (inf) inf.innerHTML = '<span class="blad">Wpisz np. 8, 7-15 albo literę statusu (p, u, c, o, n, w)</span>'; return false; }
        lista = cele.map(k => zbuduj(o, k.pid, k.d));
      }
      zamknij(); zapamietaj(G.zmien(lista)); poZmianie(dr, dc); return true;
    };
    inp.addEventListener('keydown', e => {
      e.stopPropagation();
      if (e.key === 'Enter') { e.preventDefault(); zatw(1, 0); }
      else if (e.key === 'Tab') { e.preventDefault(); zatw(0, e.shiftKey ? -1 : 1); }
      else if (e.key === 'Escape') { zamknij(); el.focus(); oznacz(); }
    });
    inp.addEventListener('blur', () => { if (!koniec && !zatw(0, 0)) zamknij(); });
    el.appendChild(inp); inp.focus();
    if (pocz == null) inp.select();
  }

  function siatka(m) {
    const s = st(), k = ymk(), dz = G.dzis(), wl = G.widziKwoty(), zam = bezEdycji();
    const ma = new Set(Object.keys(m.wpisy).map(x => x.slice(0, -11)));
    const os = G.widoczni(p => ma.has(p.id));
    dni = G.listaDni(s.rok, s.mies); rz = os.map(p => p.id);
    /* Dni wolne: weekendy i święta mają to samo tło; święto dodatkowo nazwę w nagłówku kolumny (title i aria-label). */
    const swt = {}, wolne = {};
    dni.forEach(d => { swt[d] = G.swieto(d); wolne[d] = !G.roboczy(d); });
    const wiersze = G.rozlicz(os, G.wpisyMies(k), wl ? m.zaliczki : [], S.ust), mapa = {};
    wiersze.forEach(r => { mapa[r.p.id] = r; });
    const sumy = (r, th) => { const t = th ? 'th' : 'td'; return '<' + t + ' class="s-s s-1" style="--pr:' + (wl ? 312 : 216) + 'px">' + G.fmtH(r.podst) + '</' + t + '><' + t + ' class="s-s nadg" style="--pr:' + (wl ? 240 : 144) + 'px">' + G.fmtH(r.rob) + '</' + t + '><' + t + ' class="s-s nadg" style="--pr:' + (wl ? 168 : 72) + 'px">' + G.fmtH(r.week) + '</' + t + '><' + t + ' class="s-s s-r" style="--pr:' + (wl ? 96 : 0) + 'px">' + G.fmtH(r.razem) + '</' + t + '>' + (wl ? '<' + t + ' class="s-s s-kw" style="--pr:0px">' + (r.wyn == null ? '—' : G.lok.oko ? G.fmtLiczba(r.wyn, 2) : '•••') + '</' + t + '>' : ''); };
    let h = '<div class="siatka-w" data-k="' + k + '|' + G.lok.grupa + '"><table class="siatka' + (zam ? ' zamk' : '') + '" role="grid" aria-label="Godziny: ' + G.fmtMies(s.rok, s.mies) + '"><thead><tr role="row"><th class="s-n" role="columnheader">Pracownik</th>' +
      dni.map(d => { const dt = G.data(d).getDay(); return '<th role="columnheader" class="s-d' + (wolne[d] ? ' wk' : '') + (swt[d] ? ' sw' : '') + (d === dz ? ' dzis' : '') + (dt === 1 ? ' pn' : '') + '" data-d="' + d + '"' + (swt[d] ? ' title="' + esc(swt[d]) + '" aria-label="' + G.DNI[dt] + ' ' + (+d.slice(8)) + ', ' + esc(swt[d]) + '"' : '') + '><small>' + G.DNI_KR[dt] + '</small><b>' + (+d.slice(8)) + '</b></th>'; }).join('') +
      '<th class="s-s s-1" style="--pr:' + (wl ? 312 : 216) + 'px" role="columnheader">Podst.</th><th class="s-s" style="--pr:' + (wl ? 240 : 144) + 'px" role="columnheader">Nadg.</th><th class="s-s" style="--pr:' + (wl ? 168 : 72) + 'px" role="columnheader">Weekend</th><th class="s-s" style="--pr:' + (wl ? 96 : 0) + 'px" role="columnheader">Razem</th>' + (wl ? '<th class="s-s s-kw" style="--pr:0px" role="columnheader">Kwota</th>' : '') + '</tr></thead>';
    const sumaDnia = {}; dni.forEach(d => { sumaDnia[d] = 0; });
    G.GRUPY.forEach(g => {
      const lista = os.filter(p => p.grupa === g); if (!lista.length) return;
      const sg = {}; dni.forEach(d => { sg[d] = 0; });
      h += '<tbody><tr class="s-gr" role="row"><th class="s-n" colspan="1">' + G.GRUPA_N[g] + ' <small>' + lista.length + '</small></th><td colspan="' + (dni.length + (wl ? 5 : 4)) + '"></td></tr>';
      lista.forEach((p, i) => {
        h += '<tr role="row" class="' + ((i + 1) % 5 === 0 ? 'co5' : '') + (p.aktywny ? '' : ' arch') + '"><th class="s-n" role="rowheader"><button type="button" class="lnk" data-a="osobaWidok" data-v="' + p.id + '">' + esc(G.nazwa(p)) + '</button></th>';
        dni.forEach(d => {
          const w = m.wpisy[G.klucz(p.id, d)], wk = wolne[d], kk = G.klucz(p.id, d), hh = G.razemH(w);
          sg[d] += hh; sumaDnia[d] += hh;
          h += '<td class="c' + (wk ? ' wk' : '') + (d === dz ? ' dzis' : '') + (!w && !wk && d < dz && p.aktywny ? ' brak' : '') + (G.wKolejce(p.id, d) ? ' nw' : '') + (S.bledy[kk] ? ' zle' : '') + '" role="gridcell" tabindex="-1" data-pid="' + p.id + '" data-d="' + d + '" aria-label="' + esc(ariaKom(p, d, w)) + '">' + trescKom(w) + '</td>';
        });
        h += sumy(mapa[p.id]) + '</tr>';
      });
      const sw = wiersze.filter(r => r.p.grupa === g), sm = G.sumuj(sw);
      h += '<tr class="s-sum" role="row"><th class="s-n">' + G.GRUPA_N[g] + ' razem</th>' + dni.map(d => '<td class="' + (wolne[d] ? 'wk' : '') + '">' + (sg[d] ? G.fmtH(Math.round(sg[d] * 10) / 10) : '') + '</td>').join('') +
        sumy({ podst: sm.podst, rob: sm.nadg_rob, week: sm.nadg_week, razem: G.r2(sm.podst + sm.nadg_rob + sm.nadg_week), wyn: sm.wynagrodzenie }) + '</tr></tbody>';
    });
    const sm = G.sumuj(wiersze);
    h += '<tfoot><tr class="s-sum s-stopka" role="row"><th class="s-n">Razem dzień</th>' + dni.map(d => '<td class="' + (wolne[d] ? 'wk' : '') + '">' + (sumaDnia[d] ? G.fmtH(Math.round(sumaDnia[d] * 10) / 10) : '') + '</td>').join('') +
      sumy({ podst: sm.podst, rob: sm.nadg_rob, week: sm.nadg_week, razem: G.r2(sm.podst + sm.nadg_rob + sm.nadg_week), wyn: sm.wynagrodzenie }) + '</tr></tfoot></table></div>';
    return h + (G.komp ? '<p class="s-info" id="sinfo"></p>' : '<p class="s-info">Stuknij komórkę, aby ' + (G.kontrola() ? 'zobaczyć wpis' : 'wpisać godziny') + '. Stuknij nazwisko, aby zobaczyć cały miesiąc osoby.</p>') +
      '<p class="legenda"><span><i class="l-brak"></i> brak wpisu w dniu roboczym</span><span><i class="l-wk"></i> weekend i święta</span><span><em>+2</em> nadgodziny</span>' + G.STATUSY.slice(1).map(x => '<span><b class="s st-' + x + '">' + G.ST_L[x] + '</b> ' + G.ST_N[x].toLowerCase() + '</span>').join('') + '</p>';
  }

  function osobaWidok(m) {
    const s = st(), p = G.prac(s.osoba), k = ymk();
    if (!p) { s.osoba = null; return ''; }
    const r = G.rozlicz([p], G.wpisyMies(k), [], S.ust)[0] || { podst: 0, rob: 0, week: 0, razem: 0 }, dz = G.dzis();
    const licz = (e, v, kl) => '<div class="os-l ' + (kl || '') + '"><small>' + e + '</small><b>' + G.fmtH(v) + '</b></div>';
    return '<div class="os-g"><button type="button" class="b b-dr" data-a="osobaWroc">' + G.ik('lewo') + ' Wróć</button><h2>' + esc(G.nazwa(p)) + '</h2></div>' +
      '<div class="os-liczby">' + licz('Podst.', r.podst) + licz('Nadg.', r.rob, 'nadg') + licz('Weekend', r.week, 'nadg') + licz('Razem', r.razem) + '</div><ul class="os-dni">' +
      G.listaDni(s.rok, s.mies).map(d => {
        const w = m.wpisy[G.klucz(p.id, d)], o = G.opisWpisu(w), sw = G.swieto(d);
        return '<li class="' + (G.roboczy(d) ? '' : 'wk') + (d === dz ? ' dzis' : '') + '"' + (sw ? ' title="' + esc(sw) + '"' : '') + '><button type="button" data-a="osobaDzien" data-v="' + d + '" aria-label="' + G.fmtDP(d) + (sw ? ' (' + esc(sw) + ')' : '') + ', ' + esc(o.aria) + '"><span class="os-d">' + G.fmtDK(d) + '</span><span class="os-w">' + o.l1 + '</span><span class="os-s">' + (o.l2 || (sw ? esc(sw) : '')) + '</span></button>' + G.pasekZmiany(w) + '</li>';
      }).join('') + '</ul>';
  }

  const M = G.widoki.miesiac = {
    render() {
      const stary = document.querySelector('.siatka-w');
      przewin = stary ? { k: stary.dataset.k, x: stary.scrollLeft, y: stary.scrollTop } : null;
      if (stary && stary.contains(document.activeElement) && document.activeElement.tagName === 'TD') chceFokus = true;
      const s = st(), k = ymk(), m = G.potrzebny(k);
      let h = G.naglMies() + G.paskiStanu(m.zamkniety ? G.fmtMies(s.rok, s.mies) : null, m);
      if (G.laduje(m)) return h + G.szkielet(9);
      if (s.osoba) return h + osobaWidok(m);
      h += G.segGrup();
      if (!S.prac.length) return h + '<div class="pusto"><p>Nie ma jeszcze pracowników</p></div>';
      return h + siatka(m);
    },
    po(root) {
      const sw = root.querySelector('.siatka-w'); if (!sw) return;
      const s = st();
      if (przewin && przewin.k === sw.dataset.k) { sw.scrollLeft = przewin.x; sw.scrollTop = przewin.y; }
      else {
        const t = new Date(), th = s.rok === t.getFullYear() && s.mies === t.getMonth() + 1 ? sw.querySelector('th.dzis') : null;
        if (th) {
          const lewa = sw.querySelector('th.s-n').offsetWidth;
          if (G.komp) { if (th.offsetLeft + th.offsetWidth > sw.clientWidth - 360) sw.scrollLeft = th.offsetLeft - lewa - sw.clientWidth / 3; }
          else { const pn = G.dodajDni(G.dzis(), -((t.getDay() + 6) % 7)), c = sw.querySelector('th[data-d="' + pn + '"]') || sw.querySelector('th.s-d'); sw.scrollLeft = c.offsetLeft - lewa; }
        }
      }
      if (!G.komp) return;
      if (s.kom && (rz.indexOf(s.kom.pid) < 0 || dni.indexOf(s.kom.d) < 0)) { s.kom = null; s.kot = null; }
      oznacz();
      if (chceFokus && s.kom && !G.arkusze.length) { const e = komEl(s.kom); if (e) e.focus(); }
      chceFokus = false;
      let ciagnie = false;
      sw.addEventListener('mousedown', e => { const c = e.target.closest('td.c'); if (!c || e.target.tagName === 'INPUT') return; ciagnie = true; fokus(c.dataset.pid, c.dataset.d, e.shiftKey); if (!e.shiftKey) st().kot = { pid: c.dataset.pid, d: c.dataset.d }; e.preventDefault(); });
      sw.addEventListener('mouseover', e => { if (!ciagnie || e.buttons !== 1) { ciagnie = false; return; } const c = e.target.closest('td.c'); if (c) { st().kom = { pid: c.dataset.pid, d: c.dataset.d }; oznacz(); } });
      sw.addEventListener('dblclick', e => { const c = e.target.closest('td.c'); if (c) G.arkuszOsoby(c.dataset.pid, c.dataset.d); });
      sw.addEventListener('focusin', e => { const c = e.target.closest && e.target.tagName === 'TD' && e.target.closest('td.c'); if (c && !st().kom) { st().kom = { pid: c.dataset.pid, d: c.dataset.d }; oznacz(); } });
    },
    klik(e) {
      if (G.komp) return false;
      const c = e.target.closest('td.c'); if (!c) return false;
      G.arkuszOsoby(c.dataset.pid, c.dataset.d); return true;
    },
    klawisz(e) {
      if (!G.komp || !e.target.closest || !e.target.closest('.siatka') || e.target.tagName === 'INPUT') return;
      const s = st(), zam = bezEdycji(), ctrl = e.ctrlKey || e.metaKey;
      if (e.target.tagName !== 'TD') return;
      if (!s.kom) s.kom = { pid: e.target.dataset.pid, d: e.target.dataset.d };
      const strz = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[e.key];
      if (strz) { e.preventDefault(); e.stopPropagation(); rusz(strz[0], strz[1], e.shiftKey); return; }
      if (e.key === 'Home') { e.preventDefault(); fokus(s.kom.pid, dni[0]); return; }
      if (e.key === 'End') { e.preventDefault(); fokus(s.kom.pid, dni[dni.length - 1]); return; }
      if (ctrl && e.key.toLowerCase() === 'z') { e.preventDefault(); const c = s.cofki.pop(); if (c) { G.cofnij(c); poZmianie(0, 0); G.toast('Cofnięto zmianę'); } return; }
      if (ctrl && e.key.toLowerCase() === 'c') {
        e.preventDefault(); const z = zakres(), kol = new Set(z.map(k => k.d)).size;
        schowek = []; z.forEach((k, i) => { const r = Math.floor(i / kol); (schowek[r] = schowek[r] || []).push(G.wpis(k.pid, k.d)); });
        G.toast('Skopiowano ' + z.length + ' ' + G.odm(z.length, 'komórkę', 'komórki', 'komórek')); return;
      }
      if (ctrl && e.key.toLowerCase() === 'v') {
        e.preventDefault(); if (!schowek || zam) return;
        const z = zakres(), lista = [], wstaw = (w, pid, d) => {
          if (!w) { if (G.wpis(pid, d)) lista.push({ pracownik_id: pid, dzien: d, usun: true }); return; }
          /* Wpis ręczny przenoszony między dniem roboczym a weekendem: godziny dzielimy od nowa wg dnia docelowego. */
          if (G.reczny(w) && G.weekend(w.dzien) !== G.weekend(d)) lista.push(Object.assign(zbuduj({ typ: 'h', h: G.razemH(w) }, pid, d), { uwagi: w.uwagi }));
          else lista.push(Object.assign({}, w, { pracownik_id: pid, dzien: d }));
        };
        if (schowek.length === 1 && schowek[0].length === 1) z.forEach(k => wstaw(schowek[0][0], k.pid, k.d));
        else { const r0 = rz.indexOf(z[0].pid), c0 = dni.indexOf(z[0].d); schowek.forEach((w, i) => w.forEach((x, j) => { if (rz[r0 + i] && dni[c0 + j]) wstaw(x, rz[r0 + i], dni[c0 + j]); })); }
        zapamietaj(G.zmien(lista)); poZmianie(0, 0); return;
      }
      if (ctrl || e.altKey) return;
      if (e.key === 'Enter' || e.key === 'F2') { e.preventDefault(); edytuj(null); return; }
      if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault(); if (zam) return;
        zapamietaj(G.zmien(zakres().filter(k => G.wpis(k.pid, k.d)).map(k => ({ pracownik_id: k.pid, dzien: k.d, usun: true })))); poZmianie(0, 0); return;
      }
      if (e.key === 'Escape') { s.kot = null; oznacz(); return; }
      if (e.key.length === 1 && /[0-9pucownPUCOWN]/.test(e.key)) { e.preventDefault(); e.stopPropagation(); edytuj(e.key); }
    },
    akcje: {
      grupa(el) { G.lok.grupa = el.dataset.v; G.zapiszLok(); st().kom = null; G.render(); },
      osobaWidok(el) { st().osoba = el.dataset.v; G.render(); window.scrollTo(0, 0); },
      osobaWroc() { st().osoba = null; G.render(); },
      osobaDzien(el) { G.arkuszOsoby(st().osoba, el.dataset.v); },
    },
  };
})();

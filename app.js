(() => {
  const C = window.CALC;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const KIND_NAME = { MIN: 'Mineiro', CDB: 'Copa do Brasil', SUL: 'Sula', FIFA: 'Data Fifa', PAUSA: 'Pausa', OUTRO: 'Outro' };
  const MONTHS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  const ICON = {
    gear: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
  };

  let S = null, H = null, view = 'proj', who = 'oficial', sel = null, ADMIN = false;
  // ---------- dados deste PC (navegador) ----------
  const LKEY = 'galoProjecao2027';
  let L = null;
  function readLocal() { try { return JSON.parse(localStorage.getItem(LKEY) || 'null'); } catch (e) { return null; } }
  function saveLocal() {
    L.savedAt = new Date().toISOString();
    try { localStorage.setItem(LKEY, JSON.stringify(L)); } catch (e) { toast('Não consegui salvar neste navegador'); }
  }
  function downloadLocal() {
    const blob = new Blob([JSON.stringify({ tipo: 'projecao-galo-2027', ...L }, null, 1)], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
    a.download = `minha-projecao-galo-2027-${new Date().toLocaleDateString('sv')}.json`;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    L.downloadedAt = new Date().toISOString(); saveLocal();
  }

  // ---------- util ----------
  async function api(url, opts = {}) {
    const o = { method: opts.method || 'GET', headers: {} };
    if (opts.body instanceof FormData) o.body = opts.body;
    else if (opts.body !== undefined) { o.headers['Content-Type'] = 'application/json'; o.body = JSON.stringify(opts.body); }
    const r = await fetch(url, o);
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || 'Erro ' + r.status);
    return j;
  }
  let toastT;
  function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 2200); }
  const team = (id) => S.teams.find((t) => t.id === id);
  function textOn(hex) {
    const h = (hex || '#888888').replace('#', ''); const n = parseInt(h.length === 3 ? h.replace(/./g, '$&$&') : h, 16);
    const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    return (r * 299 + g * 587 + b * 114) / 1000 > 150 ? '#111' : '#fff';
  }
  function crest(t, size = 28) {
    if (!t) return `<span class="crest fb" style="width:${size}px;height:${size}px"></span>`;
    if (t.crest) return `<span class="crest" style="width:${size}px;height:${size}px"><img src="${esc(t.crest)}" alt=""></span>`;
    return `<span class="crest fb" style="width:${size}px;height:${size}px;background:${esc(t.color)};color:${textOn(t.color)};font-size:${Math.round(size * 0.32)}px">${esc(t.short)}</span>`;
  }
  const d2 = (iso) => { const [, m, d] = iso.split('-'); return `${d}/${m}`; };
  function dateLabel(r) {
    if (!r.dates.length) return '—';
    const a = r.dates[0], b = r.dates[r.dates.length - 1];
    if (a === b) return d2(a);
    return a.slice(5, 7) === b.slice(5, 7) ? `${a.slice(8)}–${d2(b)}` : `${d2(a)}–${d2(b)}`;
  }
  const getProj = (w) => (r) => (S.projections[w] || {})[r.n] || null;
  const getReal = (r) => C.resOf(r.real);
  const years = () => { const out = []; for (let y = S.settings.history.from; y <= S.settings.history.to; y++) if (H && H[y]) out.push(y); return out; };
  const whoName = (w) => (w === 'oficial' ? 'Oficial do canal' : w);
  const allWho = () => ['oficial', ...S.settings.presenters];
  const lastReal = () => S.rounds.reduce((a, r) => (r.real ? r.n : a), 0);
  const sign = (x) => (x > 0 ? `+${x}` : x < 0 ? `−${-x}` : '=');
  const zoneColor = (p) => (p === 1 ? '#FFD23F' : p <= 4 ? '#34C77B' : p <= 6 ? '#9AD94F' : p <= 12 ? '#F29B38' : p <= 16 ? '#C9702F' : '#EF5257');

  // ---------- palco 1920x1080 ----------
  function fit() {
    const s = Math.min(innerWidth / 1920, innerHeight / 1080);
    const st = $('#stage');
    st.style.transform = `scale(${s})`;
    st.style.left = `${(innerWidth - 1920 * s) / 2}px`;
    st.style.top = `${(innerHeight - 1080 * s) / 2}px`;
  }
  addEventListener('resize', () => { fit(); if (view === 'proj') sizeRows(); });

  // ---------- render ----------
  const TABS = [['proj', 'Projeção'], ['acomp', 'Acompanhamento'], ['casa', 'Casa x fora'], ['apres', 'Apresentadores']];
  function render() {
    if (!allWho().includes(who)) who = 'oficial';
    const [t1, ...rest] = (S.settings.title || 'Projeção | Brasileirão 2027').split('|');
    $('#title').innerHTML = rest.length ? `<span class="t1">${esc(t1.trim())}</span><span class="tsep">|</span>${esc(rest.join('|').trim())}` : `<span class="t1">${esc(t1)}</span>`;
    if (S.settings.demo && S.settings.demo.on) $('#title').innerHTML += '<span class="demo-pill" title="Desligue nas configurações">resultados fictícios</span>';
    $('#tabs').innerHTML = TABS.map(([k, n]) => `<button class="${view === k ? 'on' : ''}" data-view="${k}">${n}</button>`).join('') +
      `<button class="icon" data-act="intro" title="Explicação do site">?</button><button class="icon ${view === 'cfg' ? 'on' : ''}" data-view="cfg" title="Configurações">${ICON.gear}</button>`;
    document.body.classList.toggle('wide', view === 'cfg');
    if (sel === null) sel = defaultSel();
    ({ proj: renderProj, acomp: renderAcomp, cal: renderCal, casa: renderCasa, apres: renderApres, cfg: renderCfg })[view]();
    if (view !== 'cfg') renderPanel();
  }
  function defaultSel() {
    const lr = lastReal(); if (lr) return lr;
    const p = S.projections[who] || {}; const ks = Object.keys(p).map(Number);
    return ks.length ? Math.max(...ks) : 1;
  }

  function whoBar(extra = '') {
    return `<div class="whobar">${allWho().map((w) => `<button class="chip ${w === who ? 'on' : ''}" data-who="${esc(w)}">${esc(whoName(w))}</button>`).join('')}${extra}</div>`;
  }

  // ---------- Projeção ----------
  function gapsForRounds() {
    const kinds = S.settings.eventKinds || {};
    const evs = S.events.filter((e) => kinds[e.kind] !== false).slice().sort((a, b) => a.start.localeCompare(b.start));
    const rs = S.rounds;
    const before = rs.map(() => []); const after = [];
    evs.forEach((e) => {
      const i = rs.findIndex((r) => r.dates[0] && e.start <= r.dates[0]);
      if (i === -1) after.push(e); else before[i].push(e);
    });
    return { before, after };
  }
  // Rótulo curto de um grupo de datas de outra competição (para a lateral)
  const SHORT_KIND = { MIN: 'Mineiro', CDB: 'Copa do Brasil', SUL: 'Sula', FIFA: 'Data Fifa', PAUSA: 'Pausa', OUTRO: '' };
  function eventLines(list) {
    const groups = [];
    list.forEach((e) => { const g = groups.find((x) => x.kind === e.kind); g ? g.items.push(e) : groups.push({ kind: e.kind, items: [e] }); });
    return groups.map((g) => {
      const pre = SHORT_KIND[g.kind] || '';
      let txt;
      if (g.kind === 'PAUSA') txt = 'Pausa da Copa Feminina';
      else if (g.kind === 'FIFA') txt = 'Data Fifa';
      else if (g.items.length === 1) txt = g.items[0].label.replace(/\s*·\s*/, ' ').replace(' (grupos)', '');
      else txt = `${pre}, ${g.items.length} jogos`;
      const tip = g.items.map((e) => `${e.label} (${d2(e.start)}${e.end ? ' a ' + d2(e.end) : ''})`).join('\n');
      return { kind: g.kind, txt, tip };
    });
  }
  function posText(list) {
    return eventLines(list).map((e) => `<span class="pe" title="${esc(e.tip)}"><i style="background:var(--${e.kind})"></i>pós-${esc((e.kind === 'PAUSA' ? 'Copa Feminina' : e.txt).replace('Copa do Brasil', 'Copa do BR'))}</span>`).join('');
  }
  function gameRow(r, evs, bk) {
    const t = team(r.opp), v = (S.projections[who] || {})[r.n] || null, realV = getReal(r);
    let act = `<button class="vbtn ${v || ''}" data-tog="${r.n}" aria-label="Projeção da rodada ${r.n}">${v || '–'}</button>`;
    if (r.real) {
      const sc = r.home ? `${r.real.gf}–${r.real.ga}` : `${r.real.ga}–${r.real.gf}`;
      act = `<span class="rcell"><button class="vbtn small ${v || ''}" data-tog="${r.n}" title="Projeção">${v || '–'}</button><span class="real ${realV}">${sc}</span>${v ? (v === realV ? '<span class="hit ok">✓</span>' : '<span class="hit no">✗</span>') : '<span class="hit"></span>'}</span>`;
    }
    const blk = bk ? `<span class="pbtag">${esc(bk.label)}: previsto ${bk.proj}, feito ${bk.real} <b class="${bk.diff > 0 ? 'pos' : bk.diff < 0 ? 'neg' : ''}">${bk.diff ? sign(bk.diff) : '='}</b></span>` : '';
    return `<div class="lr ${r.week} ${sel === r.n ? 'sel' : ''} ${bk ? 'blkend' : ''}" data-sel="${r.n}">
      <span class="lr-n">${r.n}</span>
      <span class="lr-t">${crest(t, 30)}<b>${esc(t ? t.name.replace('Red Bull ', '') : '?')}</b></span>
      <span class="lr-i"><b>${dateLabel(r).replace('–', ' a ')}</b><small>${r.week === 'fds' ? 'fim de semana' : 'meio de semana'}, <span class="${r.home ? 'casa' : 'fora'}">${r.home ? 'casa' : 'fora'}</span>${r.time ? `, ${esc(r.time)}` : ''}</small></span>
      ${act}
      <span class="lr-p">${evs}</span>${blk}</div>`;
  }
  function renderProj() {
    const P = getProj(who), lr = lastReal();
    const s = C.summary(S.rounds, P);
    let sum;
    if (lr) {
      const played = S.rounds.filter((r) => r.real), real = C.summary(played, getReal), proj = C.summary(played, P);
      const hits = played.filter((r) => P(r) && P(r) === getReal(r)).length, d = real.pts - proj.pts;
      sum = `<div class="sumbar"><span class="big">${real.pts}<small>pts reais</small></span><span>projeção até aqui <b>${proj.pts}</b> ${d ? `<b class="${d > 0 ? 'pos' : 'neg'}">${sign(d)}</b>` : ''}</span><span>acertos <b>${hits} de ${played.length}</b></span></div>`;
    } else {
      sum = `<div class="sumbar"><span class="big">${s.pts}<small>pts</small></span><span><b>${s.V}</b> V <b>${s.E}</b> E <b>${s.D}</b> D</span><span><b>${s.pct}%</b></span><span>casa <b>${s.home.pts}</b> fora <b>${s.away.pts}</b></span></div>`;
    }
    const { before } = gapsForRounds();
    const blocks = C.makeBlocks(S.settings.blocks, S.rounds).map((b) => C.blockCompare(b, S.rounds, P));
    const half = (a, b, label) => {
      let h = '';
      for (let i = a; i < b; i++) {
        const r = S.rounds[i];
        h += gameRow(r, before[i].length ? posText(before[i]) : '', blocks.find((x) => x.to === r.n && x.played > 0));
      }
      return `<div class="half2"><div class="h2h">${label} <em>${C.summary(S.rounds.slice(a, b), P).pts} pts</em></div><div class="h2rows">${h}</div></div>`;
    };
    $('#main').innerHTML = whoBar(sum) + `<div class="lado">${half(0, 19, '1º turno')}${half(19, 38, '2º turno')}</div>`;
    sizeRows();
  }
  function sizeRows() {
    $$('.h2rows').forEach((box) => box.style.setProperty('--rh', Math.max(36, Math.min(52, Math.floor((box.clientHeight - 2) / 19))) + 'px'));
  }

  // ---------- Painel de curiosidades (embaixo da câmera) ----------
  function renderPanel() {
    const P = $('#panel'), k = sel;
    const lr = lastReal();
    const head = `<div class="pn-round"><div class="ttl">Depois da <span>${k}ª rodada</span></div><button class="nav" data-nav="-1" aria-label="Rodada anterior">‹</button><button class="nav" data-nav="1" aria-label="Próxima rodada">›</button></div>`;
    if (!H) { P.innerHTML = head + '<div class="pn-txt">Carregando Brasileirões anteriores…</div>'; return; }
    const ys = years();
    const yFrom = ys[0], nY = ys.length;
    const desde = `nos ${nY} Brasileirões desde ${yFrom}`;
    const yearBars = (cur) => `<div class="yb">${cur.rows.filter((x) => x.year >= Math.max(2020, yFrom)).map((x) => `<div class="bar" title="${x.year}: ${x.pos}º"><em>${x.pos}º</em><i style="height:${((21 - x.pos) / 20) * 100}px;background:${zoneColor(x.pos)}"></i><small>${String(x.year).slice(2)}</small></div>`).join('')}</div>
      <div class="zone-legend"><span><i style="background:#FFD23F"></i>líder</span><span><i style="background:#2FC57A"></i>G4</span><span><i style="background:#9AD94F"></i>G6</span><span><i style="background:#F29B38"></i>meio</span><span><i style="background:#EB5757"></i>Z4</span></div>`;
    if (lr && k <= lr) {
      const real = C.cumulative(S.rounds, getReal)[k - 1] || 0;
      const proj = C.cumulative(S.rounds, getProj(who))[k - 1] || 0;
      const cur = C.curiosity(H, ys, k, real);
      const d = real - proj;
      P.innerHTML = head + `
        <div class="pn-big"><b>${real} pts</b><span>reais<br>projeção ${esc(whoName(who))}: ${proj} <span style="color:${d > 0 ? 'var(--V)' : d < 0 ? 'var(--D)' : 'var(--muted)'}">${d === 0 ? '(igual)' : `(${sign(d)})`}</span></span></div>
        ${miniLine(k)}
        <div class="facts"><div class="fh">Comparando com os ${nY} Brasileirões desde ${yFrom}</div>
          <div>Com ${real} pts nessa rodada, posição mais comum<b>${cur.q1 === cur.q3 ? `${cur.median}º` : `${cur.q1}º a ${cur.q3}º`}</b></div>
          <div>Ritmo real para 38 jogos<b>${Math.round((real / k) * 38)} pts</b></div>
          <div>Melhor que campanhas do Galo nesta rodada<b>${cur.galoWorse} de ${cur.galoTotal}</b></div>
          ${presLeader(k)}
        </div>`;
      return;
    }
    const pts = C.cumulative(S.rounds, getProj(who))[k - 1] || 0;
    const s = C.summary(S.rounds.slice(0, k), getProj(who));
    const cur = C.curiosity(H, ys, k, pts);
    const N = cur.rows.length, cnt = (f) => cur.rows.filter(f).length;
    const yrs = (f) => `${cnt(f)} de ${N}`;
    P.innerHTML = head + `
      <div class="pn-big"><b>${pts} pts</b><span>${s.V} vitórias, ${s.E} empates, ${s.D} derrotas${s.open ? `<br>${s.open} ${s.open === 1 ? 'jogo' : 'jogos'} sem projeção até aqui` : ''}</span></div>
      <div class="pn-txt">Com ${pts} pontos nessa altura, em que posição o Galo estaria em cada Brasileirão desde ${Math.max(2020, yFrom)}:</div>
      ${yearBars(cur)}
      <div class="facts"><div class="fh">${desde.charAt(0).toUpperCase() + desde.slice(1)}</div>
        <div>Posição mais comum<b>${cur.q1 === cur.q3 ? `${cur.median}º` : `${cur.q1}º a ${cur.q3}º`}</b></div>
        ${k === 38 ? `<div>Seria campeão<b>${yrs((x) => x.pos === 1)}</b></div>` : ''}
        <div>Ficaria no G6<b>${yrs((x) => x.pos <= 6)}</b></div>
        <div>Ficaria no G8<b>${yrs((x) => x.pos <= 8)}</b></div>
        <div>Ficaria no top 10<b>${yrs((x) => x.pos <= 10)}</b></div>
        <div>Seria rebaixado<b>${yrs((x) => x.pos >= 17)}</b></div>
        <div>Melhor que campanhas do Galo nesta rodada<b>${cur.galoWorse} de ${cur.galoTotal}</b></div>
        ${H[2021] && H[2021].g ? `<div>O Galo campeão de 2021 tinha<b>${H[2021].g[k - 1]} pts</b></div>` : ''}
        ${H[2026] && H[2026].g ? `<div>O Galo de 2026 tinha<b>${H[2026].g[k - 1]} pts</b></div>` : ''}
      </div>`;
  }
  function presLeader(k) {
    const played = S.rounds.filter((r) => r.real && r.n <= k);
    if (!played.length) return '';
    const rank = allWho().map((w) => ({ w, hits: played.filter((r) => getProj(w)(r) === getReal(r)).length })).sort((a, b) => b.hits - a.hits);
    return `<div>Quem mais acertou<b>${esc(whoName(rank[0].w))}, ${rank[0].hits} de ${played.length}</b></div>`;
  }
  function miniLine(k) {
    const W = 470, Hh = 120;
    const real = C.cumulative(S.rounds, getReal), proj = C.cumulative(S.rounds, getProj(who));
    const max = Math.max(10, ...real.filter((x) => x !== null), ...proj.filter((x) => x !== null));
    const x = (i) => (i / 37) * W, y = (v) => Hh - (v / max) * (Hh - 6) - 3;
    const lr = lastReal();
    const path = (a, lim) => a.map((v, i) => (v === null || i >= lim ? '' : `${i && a[i - 1] !== null ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`)).join(' ');
    return `<svg width="${W}" height="${Hh}"><line x1="${x(k - 1)}" x2="${x(k - 1)}" y1="0" y2="${Hh}" stroke="#34343E" stroke-dasharray="3 4"/>
      <path d="${path(proj, 38)}" fill="none" stroke="#9C9CA6" stroke-width="2.5" stroke-dasharray="7 5"/>
      <path d="${path(real, lr)}" fill="none" stroke="#FFD23F" stroke-width="4" stroke-linejoin="round"/></svg>
      <div class="zone-legend"><span><i style="background:#FFD23F"></i>real</span><span><i style="background:#9C9CA6"></i>projeção ${esc(whoName(who))}</span></div>`;
  }

  // ---------- Acompanhamento ----------
  const PRES_COLORS = ['#5EC8F2', '#F28DB2', '#9AD94F', '#F29B38', '#C9A2FF', '#5ED6B6', '#F5C542'];
  function renderAcomp() {
    const P = getProj(who), lr = lastReal();
    const played = S.rounds.filter((r) => r.real);
    const real = C.summary(played, getReal), proj = C.summary(played, P);
    const hits = played.filter((r) => P(r) && P(r) === getReal(r)).length, d = real.pts - proj.pts;
    const sum = lr
      ? `<div class="sumbar"><span class="big">${real.pts}<small>pts reais</small></span><span>projeção até aqui <b>${proj.pts}</b> ${d ? `<b class="${d > 0 ? 'pos' : 'neg'}">${sign(d)}</b>` : '<b>(igual)</b>'}</span><span>acertos <b>${hits} de ${played.length}</b></span></div>`
      : `<div class="sumbar"><span>Nenhum jogo disputado ainda. Os blocos comparam a projeção com o resultado real conforme os jogos acontecem.</span></div>`;
    const cfg = S.settings.blocks;
    const blocks = C.makeBlocks(cfg, S.rounds).map((b) => C.blockCompare(b, S.rounds, P));
    const modeBtn = (m, size, label) => { const on = cfg.mode === m && (m !== 'size' || cfg.size === size); return `<button class="bm ${on ? 'on' : ''}" data-bmode="${m}" data-bsize="${size || ''}">${label}</button>`; };
    const bar = `<div class="blkbar"><span class="bl">Blocos</span>${modeBtn('size', 3, 'de 3')}${modeBtn('size', 4, 'de 4')}${modeBtn('size', 5, 'de 5')}${modeBtn('month', 0, 'por mês')}${modeBtn('turno', 0, 'por turno')}${modeBtn('custom', 0, 'personalizado')}
      <span class="hint">${cfg.mode === 'custom' ? 'clique na tesoura entre dois jogos para dividir ou juntar blocos' : 'em “personalizado”, vocês escolhem onde cada bloco começa e termina'}</span></div>`;
    const row = (r, lastOfHalf) => {
      const t = team(r.opp), v = P(r), rv = getReal(r);
      const sc = r.real ? (r.home ? `${r.real.gf}–${r.real.ga}` : `${r.real.ga}–${r.real.gf}`) : '';
      const cut = cfg.mode === 'custom' && !lastOfHalf ? `<button class="cut ${blocks.some((b) => b.to === r.n) ? 'on' : ''}" data-cut="${r.n}" title="Dividir ou juntar blocos aqui">✂</button>` : '';
      const bend = !lastOfHalf && blocks.some((b) => b.to === r.n);
      return `<div class="ar ${r.week} ${bend ? 'bend' : ''} ${sel === r.n ? 'sel' : ''}" data-sel="${r.n}">
        <span class="lr-n">${r.n}</span>
        <span class="lr-t">${crest(t, 28)}<b>${esc(t ? t.name.replace('Red Bull ', '') : '?')}</b></span>
        <span class="lr-i"><b>${dateLabel(r).replace('–', ' a ')}</b><small>${r.week === 'fds' ? 'fim de semana' : 'meio de semana'}, <span class="${r.home ? 'casa' : 'fora'}">${r.home ? 'casa' : 'fora'}</span></small></span>
        <span class="ar-v"><span class="pv ${v || ''}" title="Projeção">${v || '–'}</span>${r.real ? `<span class="real ${rv}">${sc}</span>${v ? `<span class="hit ${v === rv ? 'ok' : 'no'}">${v === rv ? '✓' : '✗'}</span>` : '<span class="hit"></span>'}` : '<span class="ar-pend">a jogar</span>'}</span>
        ${cut}</div>`;
    };
    const half = (a, b, label) => {
      let rows = '', cells = '';
      for (let i = a; i < b; i++) rows += row(S.rounds[i], i === b - 1);
      // blocos (partes dentro deste turno)
      blocks.forEach((bk) => {
        const from = Math.max(bk.from, a + 1), to = Math.min(bk.to, b);
        if (from > to) return;
        const st = from - a, span = to - from + 1;
        const state = !bk.played ? 'wait' : bk.diff > 0 ? 'pos' : bk.diff < 0 ? 'neg' : 'eq';
        cells += `<div class="bc ${state}" style="grid-row:${st} / span ${span}">
          <span class="bc-l">${esc(bk.label)}</span>
          ${bk.played ? `<span class="bc-d">${bk.diff > 0 ? '+' + bk.diff : bk.diff < 0 ? '−' + -bk.diff : '='}</span><span class="bc-s">previsto <b>${bk.proj}</b> de ${bk.played * 3}</span><span class="bc-s">feito <b>${bk.real}</b> de ${bk.played * 3} possíveis</span>${bk.played < bk.total ? `<span class="bc-s">${bk.played} de ${bk.total} jogos</span>` : ''}`
            : `<span class="bc-s">previsto <b>${bk.projAll}</b> de ${bk.total * 3} possíveis</span><span class="bc-s bc-w">${span > 1 ? 'a jogar' : ''}</span>`}
        </div>`;
      });
      return `<div class="half2"><div class="h2h">${label}</div><div class="agrid"><div class="arows">${rows}</div><div class="acells">${cells}</div></div></div>`;
    };
    $('#main').innerHTML = whoBar(sum) + bar + `<div class="lado">${half(0, 19, '1º turno')}${half(19, 38, '2º turno')}</div>`;
    $$('.agrid').forEach((g) => g.style.setProperty('--rh', Math.max(34, Math.min(50, Math.floor((g.clientHeight - 2) / 19))) + 'px'));
  }
  function drawBig() {
    const box = $('#bigchart'); if (!box || !H) return;
    const W = box.clientWidth, Hh = box.clientHeight, pl = 44, pr = 120, pt = 10, pb = 30;
    const cut = C.cutLines(H, years());
    const series = [];
    const lr = lastReal();
    const trunc = (w) => { const P = getProj(w), c = C.cumulative(S.rounds, P); let last = -1; S.rounds.forEach((r, i) => { if (P(r)) last = i; }); return c.map((v, i) => (i > last ? null : v)); };
    allWho().forEach((w, i) => series.push({ w, data: trunc(w), color: w === 'oficial' ? '#FFFFFF' : PRES_COLORS[(i - 1) % PRES_COLORS.length], dash: w === 'oficial' ? '9 6' : '4 5', width: w === who ? 3.5 : 2, op: w === who || w === 'oficial' ? 1 : 0.55 }));
    const realC = C.cumulative(S.rounds, getReal);
    const max = Math.max(90, ...cut.leader);
    const x = (i) => pl + (i / 37) * (W - pl - pr), y = (v) => pt + (1 - v / max) * (Hh - pt - pb);
    const line = (a, lim = 38) => a.map((v, i) => (v === null || v === undefined || i >= lim ? '' : `${i && a[i - 1] !== null && a[i - 1] !== undefined ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`)).join(' ');
    const area = (top, bot) => `M${top.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' L')} L${bot.map((v, i) => `${x(37 - i).toFixed(1)},${y(bot[37 - i]).toFixed(1)}`).join(' L')} Z`;
    const zero = Array(38).fill(0);
    let g = '';
    for (let v = 0; v <= max; v += 10) g += `<line x1="${pl}" x2="${W - pr}" y1="${y(v)}" y2="${y(v)}" stroke="#202027"/><text x="${pl - 8}" y="${y(v) + 4}" text-anchor="end" fill="#63636D" font-size="12">${v}</text>`;
    for (let i = 0; i < 38; i += 1) if ((i + 1) % 5 === 0 || i === 0) g += `<text x="${x(i)}" y="${Hh - 8}" text-anchor="middle" fill="#63636D" font-size="12">R${i + 1}</text>`;
    const lab = (arr, txt, col) => `<text x="${W - pr + 8}" y="${y(arr[37]) + 4}" fill="${col}" font-size="13" font-weight="700">${txt}</text>`;
    const zones = `<path d="${area(cut.leader, cut.g4)}" fill="#FFD23F" opacity=".07"/><path d="${area(cut.g4, cut.g6)}" fill="#34C77B" opacity=".08"/><path d="${area(cut.z4, zero)}" fill="#EF5257" opacity=".07"/>
      <path d="${line(cut.leader)}" fill="none" stroke="#FFD23F" stroke-width="1.2" opacity=".5"/><path d="${line(cut.g4)}" fill="none" stroke="#34C77B" stroke-width="1.2" opacity=".6"/><path d="${line(cut.g6)}" fill="none" stroke="#9AD94F" stroke-width="1.2" opacity=".5"/><path d="${line(cut.z4)}" fill="none" stroke="#EF5257" stroke-width="1.2" opacity=".6"/>
      ${lab(cut.leader, `líder (média) ${Math.round(cut.leader[37])}`, '#FFD23F')}${lab(cut.g4, `4º ${Math.round(cut.g4[37])}`, '#34C77B')}${lab(cut.g6, `6º ${Math.round(cut.g6[37])}`, '#9AD94F')}${lab(cut.z4, `17º ${Math.round(cut.z4[37])}`, '#EF5257')}`;
    const lines = series.map((s) => `<path d="${line(s.data)}" fill="none" stroke="${s.color}" stroke-width="${s.width}" stroke-dasharray="${s.dash}" opacity="${s.op}"/>`).join('');
    const realL = lr ? `<path d="${line(realC, lr)}" fill="none" stroke="#FFD23F" stroke-width="5" stroke-linejoin="round"/><circle cx="${x(lr - 1)}" cy="${y(realC[lr - 1])}" r="6" fill="#FFD23F"/>` : '';
    const legend = series.map((s) => `<span style="display:inline-flex;align-items:center;gap:6px;margin-right:14px;opacity:${s.op}"><i style="width:18px;height:3px;background:${s.color};display:inline-block"></i>${esc(whoName(s.w))}</span>`).join('') + (lr ? '<span style="display:inline-flex;align-items:center;gap:6px"><i style="width:18px;height:5px;background:#FFD23F;display:inline-block"></i>real</span>' : '');
    box.innerHTML = `<svg width="${W}" height="${Hh - 24}" viewBox="0 0 ${W} ${Hh}" preserveAspectRatio="none">${g}${zones}${lines}${realL}</svg><div class="hint" style="font-weight:700">${legend}</div>`;
  }

  // ---------- Calendário ----------
  function renderCal() {
    $('#main').innerHTML = whoBar('<span class="hint" style="margin-left:auto">Bolinhas do Brasileirão na cor da projeção selecionada · clique numa rodada para ver as curiosidades</span>') +
      `<div class="card cal" id="calbox"></div><div class="card" id="busy" style="flex:none"></div>`;
    const box = $('#calbox');
    const W = box.clientWidth - 36, Hh = box.clientHeight - 32;
    const t0 = Date.UTC(2027, 0, 1), t1 = Date.UTC(2027, 11, 31);
    const X = (iso) => 120 + ((Date.parse(iso + 'T12:00:00Z') - t0) / (t1 - t0)) * (W - 130);
    const kinds = S.settings.eventKinds || {};
    const lanes = [['BRA', 'Brasileirão', '#FFD23F'], ['MIN', 'Mineiro', 'var(--MIN)'], ['CDB', 'Copa do Brasil', 'var(--CDB)'], ['SUL', 'Sul-Americana', 'var(--SUL)']].filter((l) => l[0] === 'BRA' || kinds[l[0]] !== false);
    const top = 40, lh = (Hh - top - 10) / lanes.length;
    const LY = (k) => top + lanes.findIndex((l) => l[0] === k) * lh + lh / 2;
    let svg = '';
    for (let m = 0; m < 12; m++) {
      const iso = `2027-${String(m + 1).padStart(2, '0')}-01`, x = X(iso);
      svg += `<line x1="${x}" x2="${x}" y1="20" y2="${Hh}" stroke="#202027"/><text x="${x + 6}" y="24" fill="#9C9CA6" font-size="15" font-weight="700">${MONTHS[m].toUpperCase()}</text>`;
    }
    S.events.filter((e) => e.end && kinds[e.kind] !== false).forEach((e) => {
      const x1 = X(e.start), x2 = X(e.end);
      svg += `<rect x="${x1}" y="32" width="${Math.max(3, x2 - x1)}" height="${Hh - 32}" fill="var(--${e.kind})" opacity="${e.kind === 'PAUSA' ? 0.14 : 0.12}"><title>${esc(e.label)}</title></rect>
        <text x="${(x1 + x2) / 2}" y="${Hh - 6}" text-anchor="middle" fill="var(--${e.kind})" font-size="12.5" font-weight="700">${esc(e.kind === 'PAUSA' ? 'Copa Feminina' : 'Data Fifa')}</text>`;
    });
    lanes.forEach(([k, n, c], i) => { svg += `<text x="0" y="${top + i * lh + lh / 2 + 5}" fill="${c}" font-size="15" font-weight="800">${n}</text><line x1="116" x2="${W}" y1="${top + i * lh + lh / 2}" y2="${top + i * lh + lh / 2}" stroke="#26262E"/>`; });
    S.events.filter((e) => !e.end && kinds[e.kind] !== false && lanes.some((l) => l[0] === e.kind)).forEach((e) => {
      svg += `<circle cx="${X(e.start)}" cy="${LY(e.kind)}" r="8" fill="var(--${e.kind})"><title>${esc(e.label)} · ${d2(e.start)}</title></circle>`;
    });
    const P = getProj(who);
    S.rounds.forEach((r) => {
      if (!r.dates[0]) return;
      const v = r.real ? getReal(r) : P(r);
      const col = v ? `var(--${v})` : '#34343E';
      svg += `<g data-sel="${r.n}" style="cursor:pointer"><circle cx="${X(r.dates[0])}" cy="${LY('BRA') + (r.n % 2 ? -12 : 12)}" r="13" fill="${col}" stroke="${sel === r.n ? '#FFD23F' : r.real ? '#fff' : 'none'}" stroke-width="3"><title>R${r.n} · ${esc((team(r.opp) || {}).name || '')} · ${dateLabel(r)}</title></circle>
        <text x="${X(r.dates[0])}" y="${LY('BRA') + (r.n % 2 ? -12 : 12) + 4.5}" text-anchor="middle" font-size="12" font-weight="800" fill="${v ? '#111' : '#9C9CA6'}" pointer-events="none">${r.n}</text></g>`;
    });
    box.innerHTML = `<svg width="${W + 4}" height="${Hh}">${svg}</svg>`;
    // semanas mais cheias
    const weekKey = (iso) => { const d = new Date(iso + 'T12:00:00Z'); const day = (d.getUTCDay() + 6) % 7; d.setUTCDate(d.getUTCDate() - day); return d.toISOString().slice(0, 10); };
    const wk = {};
    const addW = (iso, lab) => { const k = weekKey(iso); (wk[k] = wk[k] || []).push(lab); };
    S.rounds.forEach((r) => r.dates[0] && addW(r.dates[0], `Brasileirão R${r.n}`));
    S.events.filter((e) => !e.end && ['MIN', 'CDB', 'SUL'].includes(e.kind) && kinds[e.kind] !== false).forEach((e) => addW(e.start, e.label));
    const busy = Object.entries(wk).filter(([, l]) => l.length >= 3).sort((a, b) => a[0].localeCompare(b[0]));
    $('#busy').innerHTML = `<h3 style="margin-bottom:6px">Semanas com 3 jogos ou mais <span class="hint">(${busy.length})</span></h3><div style="display:flex;flex-wrap:wrap;gap:8px">${busy.map(([k, l]) => `<span style="background:var(--panel-2);border-radius:10px;padding:6px 10px;font-size:14px;font-weight:600"><b style="color:var(--yellow)">sem. de ${d2(k)}</b> · ${esc(l.join(' · '))}</span>`).join('') || '<span class="hint">Nenhuma.</span>'}</div>`;
  }

  // ---------- Casa x fora ----------
  function renderCasa() {
    const P = getProj(who), s = C.summary(S.rounds, P);
    const played = S.rounds.filter((r) => r.real), rs = C.summary(played, getReal);
    const side = (home) => {
      const o = home ? s.home : s.away, rr = home ? rs.home : rs.away;
      const list = S.rounds.filter((r) => r.home === home);
      const tot = list.length;
      const ved = ['V', 'E', 'D'].map((k) => (o[k] ? `<i style="flex:${o[k]};background:var(--${k})">${o[k]}${k}</i>` : '')).join('');
      return `<div class="ha-side card">
        <h2>${home ? 'Casa' : 'Fora'}<span>${tot} jogos</span></h2>
        <div class="stat-row" style="grid-template-columns:repeat(3,1fr)">
          <div class="stat y"><span>Pontos projetados</span><b>${o.pts}</b><small>de ${tot * 3} possíveis</small></div>
          <div class="stat"><span>Aproveitamento</span><b>${o.pct}%</b><small>${o.n}/${tot} definidos</small></div>
          <div class="stat"><span>Real</span><b>${rr.n ? rr.pts : '—'}</b><small>${rr.n ? `${rr.n} jogos · ${rr.pct}%` : 'nenhum jogo ainda'}</small></div>
        </div>
        <div class="vedbar">${ved || '<i style="flex:1;color:var(--dim)">nada projetado</i>'}</div>
        <div class="ha-games">${list.map((r) => { const v = r.real ? getReal(r) : P(r); const t = team(r.opp); return `<div class="ha-g ${v || ''}" data-sel="${r.n}">${crest(t, 34)}<b>${esc(t ? t.short : '')}</b><small>R${r.n} · ${r.dates[0] ? d2(r.dates[0]) : ''}${r.real ? ` · ${r.home ? `${r.real.gf}–${r.real.ga}` : `${r.real.ga}–${r.real.gf}`}` : ''}</small></div>`; }).join('')}</div>
      </div>`;
    };
    $('#main').innerHTML = whoBar() + `<div class="ha">${side(true)}${side(false)}</div>`;
  }

  // ---------- Apresentadores ----------
  function renderApres() {
    const played = S.rounds.filter((r) => r.real);
    const rows = allWho().map((w) => {
      const P = getProj(w), s = C.summary(S.rounds, P);
      const hits = played.filter((r) => P(r) && P(r) === getReal(r)).length;
      let fin = '—';
      if (H && s.n === 38) { const c = C.curiosity(H, years(), 38, s.pts); fin = `${c.median}º`; }
      return `<tr class="${w === who ? 'sel' : ''}"><td style="font-weight:800${w === 'oficial' ? ';color:var(--yellow)' : ''}">${esc(whoName(w))}</td><td class="num">${s.pts}</td><td class="num">${s.V}-${s.E}-${s.D}</td><td class="num">${s.pct}%</td><td class="num">${s.home.pts}</td><td class="num">${s.away.pts}</td><td class="num">${s.n}/38</td><td class="num">${fin}</td><td class="num">${played.length ? `${hits}/${played.length}` : '—'}</td></tr>`;
    }).join('');
    const ws = allWho();
    const cols = 38;
    let grid = `<div class="pres-grid" style="grid-template-columns:150px repeat(${cols},minmax(0,1fr))"><span></span>`;
    for (let n = 1; n <= 38; n++) grid += `<span class="ph">${n}</span>`;
    const dis = {};
    S.rounds.forEach((r) => { const vals = ws.map((w) => getProj(w)(r)).filter(Boolean); dis[r.n] = new Set(vals).size > 1; });
    if (played.length) {
      grid += `<span class="nm">Real</span>`;
      S.rounds.forEach((r) => { const v = getReal(r); grid += `<span class="c ${v || ''} ${v ? 'isreal' : ''}">${v || ''}</span>`; });
    }
    ws.forEach((w) => {
      grid += `<span class="nm" ${w === 'oficial' ? 'style="color:var(--yellow)"' : ''}>${esc(whoName(w))}</span>`;
      S.rounds.forEach((r) => { const v = getProj(w)(r); grid += `<span class="c ${v || ''}" ${dis[r.n] && v ? 'style="outline:2px solid rgba(255,210,63,.55);outline-offset:-2px"' : ''}>${v || ''}</span>`; });
    });
    grid += '</div>';
    const nd = Object.values(dis).filter(Boolean).length;
    $('#main').innerHTML = `<div class="card"><table class="tb"><thead><tr><th>Projeção</th><th class="num">Pontos</th><th class="num">V-E-D</th><th class="num">%</th><th class="num">Casa</th><th class="num">Fora</th><th class="num">Definidos</th><th class="num">Posição final*</th><th class="num">Acertos</th></tr></thead><tbody>${rows}</tbody></table>
      <div class="hint" style="margin-top:6px">* posição mais provável com essa pontuação nos Brasileirões de ${S.settings.history.from} a ${S.settings.history.to}, quando os 38 jogos estão definidos.</div></div>
      <div class="card" style="flex:1;display:flex;flex-direction:column;gap:10px"><h3 style="margin:0">Jogo a jogo <span class="hint">· contorno amarelo = eles discordam (${nd} jogos)</span></h3>${grid}</div>`;
  }

  // ---------- Configurações ----------
  function renderCfg() {
    const opts = S.teams.filter((t) => t.id !== S.settings.galoId).map((t) => `<option value="${t.id}">${esc(t.name)}</option>`).join('');
    const rr = S.rounds.map((r) => `<span style="font-weight:800;color:var(--muted)">R${r.n}</span>
      <select data-r="${r.n}" data-f="home"><option value="1" ${r.home ? 'selected' : ''}>Casa</option><option value="0" ${r.home ? '' : 'selected'}>Fora</option></select>
      <select data-r="${r.n}" data-f="opp">${opts.replace(`value="${r.opp}"`, `value="${r.opp}" selected`)}</select>
      <input type="text" data-r="${r.n}" data-f="dates" value="${esc(r.dates.map(d2).join(', '))}" title="Datas-base, separadas por vírgula (dd/mm)">
      <input type="time" data-r="${r.n}" data-f="time" value="${esc(r.time || '')}">
      <span class="cfg-line" style="gap:4px;flex-wrap:nowrap"><input type="number" min="0" data-r="${r.n}" data-f="gf" value="${r.real && !r.fake ? r.real.gf : ''}" placeholder="Galo">x<input type="number" min="0" data-r="${r.n}" data-f="ga" value="${r.real && !r.fake ? r.real.ga : ''}" placeholder="Adv"></span>`).join('');
    const kindOpts = (k) => Object.keys(KIND_NAME).map((x) => `<option value="${x}" ${x === k ? 'selected' : ''}>${KIND_NAME[x]}</option>`).join('');
    const evs = S.events.slice().sort((a, b) => a.start.localeCompare(b.start)).map((e) => `<select data-e="${e.id}" data-f="kind">${kindOpts(e.kind)}</select>
      <input type="text" data-e="${e.id}" data-f="label" value="${esc(e.label)}"><input type="date" data-e="${e.id}" data-f="start" value="${e.start}"><input type="date" data-e="${e.id}" data-f="end" value="${e.end || ''}" title="Fim (só para períodos)">
      <button class="btn del" data-del-ev="${e.id}" title="Apagar">✕</button>`).join('');
    const b = S.settings.blocks;
    const LOCAL_CARD = `
        <div class="card local"><h3>Neste PC</h3><p class="hint" style="margin:-4px 0 12px">As projeções e os blocos ficam salvos neste navegador, sem senha, e só valem para este PC. Baixe o arquivo de vez em quando: se limpar o navegador ou trocar de PC, é com ele que a projeção volta.</p>
          <div class="cfg-line"><button class="btn y big" data-act="dl-local">Baixar minha projeção</button><label class="btn big" style="display:inline-flex;align-items:center">Carregar de arquivo<input type="file" id="imp-local" accept="application/json,.json" hidden></label>
          <span class="hint" style="margin-left:6px">${L && L.downloadedAt ? `Último arquivo baixado: ${new Date(L.downloadedAt).toLocaleDateString('pt-BR')} às ${new Date(L.downloadedAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}` : 'Você ainda não baixou nenhum arquivo neste PC.'}</span></div>
          <h4>Projeções</h4>
          <div style="display:flex;flex-direction:column;gap:6px">${['oficial', ...S.settings.presenters].map((p) => `<div class="cfg-line"><span style="flex:1;font-weight:600">${esc(whoName(p))} <span class="hint">· ${Object.keys(L.projections[p] || {}).length} de 38 jogos</span></span>${p !== 'oficial' ? `<button class="btn" data-copy="${esc(p)}">Copiar da oficial</button>` : ''}<button class="btn" data-clear="${esc(p)}">Limpar</button></div>`).join('')}</div>
          <h4>Blocos do Acompanhamento</h4>
          <div class="cfg-line"><select id="blk-mode"><option value="size" ${b.mode === 'size' ? 'selected' : ''}>A cada N jogos</option><option value="month" ${b.mode === 'month' ? 'selected' : ''}>Por mês</option><option value="turno" ${b.mode === 'turno' ? 'selected' : ''}>Por turno</option><option value="custom" ${b.mode === 'custom' ? 'selected' : ''}>Personalizado</option></select>
          <label class="hint">N = <input type="number" id="blk-size" min="2" max="19" value="${b.size}"></label></div>
          <textarea id="blk-custom" rows="3" placeholder="Um bloco por linha: 1-5 Início&#10;6-9 Antes da Data Fifa" style="width:100%;margin-top:8px;background:var(--panel-2);border:1px solid var(--line-2);border-radius:9px;padding:8px;font-size:14px">${esc((b.custom || []).map((x) => `${x.from}-${x.to} ${x.label || ''}`.trim()).join('\n'))}</textarea>
          <div class="cfg-line" style="margin-top:8px"><button class="btn y" data-act="save-blocks">Salvar blocos</button></div></div>
`;
    const ADMIN_LOGIN = `
        <div class="card"><h3>Admin</h3><p class="hint" style="margin:-4px 0 12px">Resultados, rodadas, datas, escudos, nomes dos apresentadores e o texto de explicação valem para todos os PCs. Para mudar, entre com a senha de admin.</p>
          <div class="cfg-line"><input type="password" id="adm-pw" placeholder="Senha de admin" style="flex:1" onkeydown="if(event.key==='Enter'){event.preventDefault();document.querySelector('[data-act=admin-login]').click()}"><button class="btn y" data-act="admin-login">Entrar</button></div>
          <div id="adm-err" class="hint" style="color:var(--D);margin-top:6px"></div></div>
`;
    if (!ADMIN) { $('#main').innerHTML = `<div class="cfg"><div class="cfg-col">${LOCAL_CARD}</div><div class="cfg-col">${ADMIN_LOGIN}</div></div>`; return; }
    $('#main').innerHTML = `<div class="cfg">
      <div class="cfg-col">
        <div class="card"><h3>Rodadas do Brasileirão</h3><p class="hint" style="margin:-4px 0 10px">Salva sozinho ao sair do campo. Datas em dd/mm separadas por vírgula. O placar é sempre <b>Galo x adversário</b>; deixe em branco enquanto o jogo não aconteceu.</p>
          <div class="cfg-rounds"><span class="h">Rod.</span><span class="h">Mando</span><span class="h">Adversário</span><span class="h">Datas-base</span><span class="h">Horário</span><span class="h">Resultado</span>${rr}</div></div>
      </div>
      <div class="cfg-col">
        ${LOCAL_CARD}
        <div class="card"><h3>Apresentadores</h3><p class="hint" style="margin:-4px 0 10px">Os nomes valem para todos os PCs. Renomear mantém a projeção; tirar da lista só esconde a aba.</p>
          <div id="pres-list" style="display:flex;flex-direction:column;gap:6px">${S.settings.presenters.map((p) => `<div class="cfg-line"><input type="text" value="${esc(p)}" data-pres="${esc(p)}" style="flex:1"><button class="btn del" data-rm-pres="${esc(p)}">✕</button></div>`).join('')}</div>
          <div class="cfg-line" style="margin-top:8px"><input type="text" id="new-pres" placeholder="Novo apresentador" style="flex:1"><button class="btn y" data-act="add-pres">Adicionar</button></div></div>
        <div class="card"><h3>Brasileirões para comparar</h3><div class="cfg-line">de <select id="h-from">${Array.from({ length: 21 }, (_, i) => 2006 + i).map((y) => `<option ${y === S.settings.history.from ? 'selected' : ''}>${y}</option>`).join('')}</select> até <select id="h-to">${Array.from({ length: 21 }, (_, i) => 2006 + i).map((y) => `<option ${y === S.settings.history.to ? 'selected' : ''}>${y}</option>`).join('')}</select><button class="btn y" data-act="save-hist">Salvar</button></div>
          <p class="hint" style="margin:8px 0 0">Tabela rodada a rodada calculada com os resultados de cada Brasileirão (pontos; empate em pontos conta a posição mais alta).</p></div>
        <div class="card"><h3>Calendário</h3><div class="cfg-line" style="margin-bottom:10px">${Object.keys(KIND_NAME).map((k) => `<label class="kchip"><input type="checkbox" data-kind="${k}" ${S.settings.eventKinds[k] !== false ? 'checked' : ''}><span style="color:var(--${k})">${KIND_NAME[k]}</span></label>`).join('')}</div>
          <div class="cfg-ev">${evs}</div><div class="cfg-line" style="margin-top:8px"><button class="btn y" data-act="add-ev">Adicionar data</button></div></div>
        <div class="card"><h3>Times e escudos</h3><p class="hint" style="margin:-4px 0 10px">Arraste a imagem do escudo em cima do time: um arquivo do computador ou uma imagem de outro site aberto no navegador.</p><div class="cfg-teams">${S.teams.map((t) => `<div class="cfg-team" data-team="${t.id}" title="Arraste uma imagem para cá">${crest(t, 30)}<span>${esc(t.name)}</span><label>${t.crest ? 'Trocar' : 'Escolher arquivo'}<input type="file" accept="image/png,image/webp,image/svg+xml" data-crest="${t.id}"></label>${t.crest ? `<button class="btn del" data-rm-crest="${t.id}" style="height:26px;padding:0 8px">✕</button>` : ''}</div>`).join('')}</div></div>
        <div class="card"><h3>Explicação do site (pop-up)</h3><p class="hint" style="margin:-4px 0 10px">Aparece para os apresentadores ao abrir o site (uma vez por sessão) e no botão <b>?</b> ao lado das abas. Use <b># Título</b>, <b>## Seção</b>, <b>- item</b> e <b>**negrito**</b>.</p>
          <textarea id="intro-text" rows="12" style="width:100%;background:var(--panel-2);border:1px solid var(--line-2);border-radius:9px;padding:10px;font-size:14px;line-height:1.45">${esc((S.settings.intro || {}).text || '')}</textarea>
          <div class="cfg-line" style="margin-top:8px"><label class="kchip"><input type="checkbox" id="intro-auto" ${(S.settings.intro || {}).auto ? 'checked' : ''}><span>Abrir sozinho ao entrar no site</span></label><button class="btn" data-act="intro-preview" style="margin-left:auto">Ver como fica</button><button class="btn y" data-act="save-intro">Salvar</button></div></div>
        <div class="card"><h3>Teste visual</h3><p class="hint" style="margin:-4px 0 10px">Preenche os jogos sem resultado com placares inventados, para ver como ficam o Acompanhamento e o painel. Os resultados de verdade não são alterados. Desligue antes da live.</p>
          <div class="cfg-line"><label class="kchip"><input type="checkbox" id="demo-on" ${S.settings.demo && S.settings.demo.on ? 'checked' : ''}><span>Ativar resultados fictícios</span></label><label class="hint">até a rodada <input type="number" id="demo-upto" min="1" max="38" value="${(S.settings.demo || {}).upto || 15}"></label><button class="btn y" data-act="save-demo" style="margin-left:auto">Aplicar</button></div></div>
        <div class="card"><h3>Geral</h3><div class="cfg-line"><input type="text" id="title-in" value="${esc(S.settings.title)}" style="flex:1"><button class="btn y" data-act="save-title">Salvar título</button></div>
          <div class="cfg-line" style="margin-top:10px"><a class="btn" href="/api/export" style="display:inline-flex;align-items:center;text-decoration:none">Baixar backup do servidor</a><label class="btn" style="display:inline-flex;align-items:center">Restaurar backup do servidor<input type="file" id="imp" accept="application/json" hidden></label><button class="btn del" data-act="logout" style="margin-left:auto">Sair do admin</button></div></div>
      </div></div>`;
  }
  function parseDates(txt) {
    return String(txt).split(/[,;\s]+/).filter(Boolean).map((p) => { const [d, m] = p.split('/'); return d && m ? `2027-${m.padStart(2, '0')}-${d.padStart(2, '0')}` : null; }).filter(Boolean);
  }

  // ---------- eventos ----------
  document.addEventListener('click', async (e) => {
    const t = e.target;
    const tg = t.closest('[data-tog]');
    if (tg) {
      e.stopPropagation();
      const n = tg.dataset.tog, cur = (S.projections[who] || {})[n] || null;
      const next = { null: 'V', V: 'E', E: 'D', D: null }[cur];
      S.projections[who] = S.projections[who] || {};
      if (next) S.projections[who][n] = next; else delete S.projections[who][n];
      sel = +n;
      render();
      saveVal(who, n, next);
      return;
    }
    const cutb = t.closest('[data-cut]');
    if (cutb) {
      e.stopPropagation();
      const n = +cutb.dataset.cut;
      const ends = new Set(C.makeBlocks(S.settings.blocks, S.rounds).map((b) => b.to));
      ends.has(n) ? ends.delete(n) : ends.add(n);
      ends.add(19); ends.add(38);
      const list = [...ends].sort((x, y) => x - y); let from = 1; const custom = [];
      list.forEach((to) => { custom.push({ from, to, label: '' }); from = to + 1; });
      S.settings.blocks = { ...S.settings.blocks, mode: 'custom', custom };
      render(); saveBlocks();
      return;
    }
    const sv = t.closest('[data-sel]');
    if (sv) { sel = +sv.dataset.sel; if (view === 'proj' || view === 'acomp') $$('.lr,.ar').forEach((r) => r.classList.toggle('sel', +r.dataset.sel === sel)); if (view === 'cal') renderCal(); renderPanel(); return; }
    const nv = t.closest('[data-nav]');
    if (nv) { sel = Math.max(1, Math.min(38, sel + +nv.dataset.nav)); if (view === 'proj' || view === 'acomp') $$('.lr,.ar').forEach((r) => r.classList.toggle('sel', +r.dataset.sel === sel)); renderPanel(); return; }
    const bmb = t.closest('[data-bmode]');
    if (bmb) {
      const mode = bmb.dataset.bmode, size = +bmb.dataset.bsize || S.settings.blocks.size;
      let custom = S.settings.blocks.custom || [];
      if (mode === 'custom' && !custom.length) custom = C.makeBlocks(S.settings.blocks, S.rounds).map((b) => ({ from: b.from, to: b.to, label: '' }));
      S.settings.blocks = { mode, size, custom };
      render(); saveBlocks();
      return;
    }
    const vw = t.closest('[data-view]');
    if (vw) { view = vw.dataset.view; render(); return; }
    const wh = t.closest('[data-who]');
    if (wh) { who = wh.dataset.who; render(); return; }
    const a = t.closest('[data-act]');
    try {
      if (t.closest('[data-copy]')) { const p = t.closest('[data-copy]').dataset.copy; if (confirm(`Copiar a projeção oficial para ${p} neste PC? A projeção atual de ${p} será substituída.`)) { L.projections[p] = { ...L.projections.oficial }; saveLocal(); render(); toast('Copiado'); } return; }
      if (t.closest('[data-clear]')) { const p = t.closest('[data-clear]').dataset.clear; if (confirm(`Apagar todos os V/E/D da projeção ${whoName(p)} neste PC?`)) { L.projections[p] = {}; S.projections = L.projections; saveLocal(); render(); toast('Projeção limpa'); } return; }
      if (t.closest('[data-rm-pres]')) { const p = t.closest('[data-rm-pres]').dataset.rmPres; await api('/api/settings', { method: 'PUT', body: { presenters: S.settings.presenters.filter((x) => x !== p) } }); return; }
      if (t.closest('[data-del-ev]')) { await api(`/api/events-cal/${t.closest('[data-del-ev]').dataset.delEv}`, { method: 'DELETE' }); return; }
      if (t.closest('[data-rm-crest]')) { await api(`/api/teams/${t.closest('[data-rm-crest]').dataset.rmCrest}/crest`, { method: 'DELETE' }); return; }
      if (!a) return;
      const act = a.dataset.act;
      if (act === 'add-pres') { const v = $('#new-pres').value.trim(); if (v) await api('/api/settings', { method: 'PUT', body: { presenters: [...S.settings.presenters, v] } }); }
      if (act === 'save-blocks') {
        const custom = $('#blk-custom').value.split('\n').map((l) => l.trim()).filter(Boolean).map((l) => { const m = l.match(/^(\d+)\s*[-–a]\s*(\d+)\s*(.*)$/); return m ? { from: Math.max(1, Math.min(38, +m[1])), to: Math.max(1, Math.min(38, +m[2])), label: m[3].slice(0, 40) } : null; }).filter((x) => x && x.to >= x.from);
        S.settings.blocks = { mode: $('#blk-mode').value, size: Math.max(2, Math.min(19, +$('#blk-size').value || 5)), custom }; saveBlocks(); render(); toast('Blocos salvos neste PC');
      }
      if (act === 'dl-local') { downloadLocal(); render(); toast('Arquivo baixado'); return; }
      if (act === 'admin-login') {
        try { await api('/api/login', { method: 'POST', body: { password: $('#adm-pw').value } }); ADMIN = true; render(); toast('Entrou como admin'); }
        catch (err) { $('#adm-err').textContent = err.message; }
        return;
      }
      if (act === 'save-hist') { await api('/api/settings', { method: 'PUT', body: { history: { from: +$('#h-from').value, to: +$('#h-to').value } } }); toast('Salvo'); }
      if (act === 'add-ev') await api('/api/events-cal', { method: 'POST', body: { kind: 'OUTRO', label: 'Nova data', start: '2027-01-01' } });
      if (act === 'intro') { showIntro(); return; }
      if (act === 'intro-close') { $('#intro').hidden = true; return; }
      if (act === 'intro-preview') { showIntro($('#intro-text').value); return; }
      if (act === 'save-intro') { await api('/api/settings', { method: 'PUT', body: { intro: { text: $('#intro-text').value, auto: $('#intro-auto').checked } } }); toast('Explicação salva'); return; }
      if (act === 'save-demo') { await api('/api/settings', { method: 'PUT', body: { demo: { on: $('#demo-on').checked, upto: $('#demo-upto').value } } }); toast($('#demo-on').checked ? 'Resultados fictícios ligados' : 'Resultados fictícios desligados'); return; }
      if (act === 'save-title') { await api('/api/settings', { method: 'PUT', body: { title: $('#title-in').value } }); toast('Salvo'); }
      if (act === 'logout') { await api('/api/logout', { method: 'POST' }); ADMIN = false; render(); toast('Saiu do admin'); }
    } catch (err) { toast(err.message); }
  });
  document.addEventListener('change', async (e) => {
    const t = e.target;
    try {
      if (t.dataset.r) {
        const n = t.dataset.r, f = t.dataset.f; let body = {};
        if (f === 'home') body.home = t.value === '1';
        else if (f === 'opp') body.opp = t.value;
        else if (f === 'dates') body.dates = parseDates(t.value);
        else if (f === 'time') body.time = t.value;
        else if (f === 'gf' || f === 'ga') {
          const gf = $(`[data-r="${n}"][data-f="gf"]`).value, ga = $(`[data-r="${n}"][data-f="ga"]`).value;
          body.real = gf !== '' && ga !== '' ? { gf: +gf, ga: +ga } : null;
          if ((gf === '') !== (ga === '')) return; // espera os dois campos
        }
        await api(`/api/rounds/${n}`, { method: 'PUT', body }); toast(`R${n} salva`); return;
      }
      if (t.dataset.e) { await api(`/api/events-cal/${t.dataset.e}`, { method: 'PUT', body: { [t.dataset.f]: t.value || null } }); return; }
      if (t.dataset.kind) { await api('/api/settings', { method: 'PUT', body: { eventKinds: { [t.dataset.kind]: t.checked } } }); return; }
      if (t.dataset.pres !== undefined) {
        const old = t.dataset.pres, nw = t.value.trim();
        if (!nw || nw === old) return;
        await api('/api/settings', { method: 'PUT', body: { presenters: S.settings.presenters.map((x) => (x === old ? nw : x)), renames: { [old]: nw } } });
        if (L.projections[old] && !L.projections[nw]) { L.projections[nw] = L.projections[old]; delete L.projections[old]; saveLocal(); }
        if (who === old) who = nw;
        return;
      }
      if (t.dataset.crest) { const fd = new FormData(); fd.append('crest', t.files[0]); await api(`/api/teams/${t.dataset.crest}/crest`, { method: 'POST', body: fd }); toast('Escudo enviado'); return; }
      if (t.id === 'imp-local') {
        const j = JSON.parse(await t.files[0].text()); t.value = '';
        if (!j || typeof j.projections !== 'object') { toast('Esse arquivo não é uma projeção do site'); return; }
        if (!confirm('Substituir as projeções deste PC pelas do arquivo?')) return;
        const clean = {};
        Object.entries(j.projections).forEach(([w, m]) => { clean[w] = {}; Object.entries(m || {}).forEach(([n, v]) => { if (['V', 'E', 'D'].includes(v) && +n >= 1 && +n <= 38) clean[w][+n] = v; }); });
        L = { v: 1, projections: clean, blocks: j.blocks || null, downloadedAt: j.downloadedAt };
        saveLocal(); await load(); toast('Projeção carregada'); return;
      }
      if (t.id === 'imp') { const j = JSON.parse(await t.files[0].text()); if (confirm('Substituir tudo pelo backup?')) { await api('/api/import', { method: 'POST', body: j }); toast('Backup restaurado'); } return; }
    } catch (err) { toast(err.message); }
  });
  // Escudos: arrastar arquivo do computador ou imagem de outro site
  document.addEventListener('dragover', (e) => {
    const tm = e.target.closest && e.target.closest('[data-team]');
    if (!tm) return;
    e.preventDefault(); e.dataTransfer.dropEffect = 'copy';
    $$('.cfg-team.drop').forEach((x) => x !== tm && x.classList.remove('drop'));
    tm.classList.add('drop');
  });
  document.addEventListener('dragleave', (e) => { const tm = e.target.closest && e.target.closest('[data-team]'); if (tm && !tm.contains(e.relatedTarget)) tm.classList.remove('drop'); });
  document.addEventListener('drop', async (e) => {
    const tm = e.target.closest && e.target.closest('[data-team]');
    if (!tm) return;
    e.preventDefault(); tm.classList.remove('drop');
    const id = tm.dataset.team, dt = e.dataTransfer;
    try {
      const file = [...(dt.files || [])].find((f) => /^image\//.test(f.type));
      if (file) { const fd = new FormData(); fd.append('crest', file); await api(`/api/teams/${id}/crest`, { method: 'POST', body: fd }); toast('Escudo salvo'); return; }
      let url = (dt.getData('text/uri-list') || '').split('\n').find((l) => l && !l.startsWith('#'));
      const html = dt.getData('text/html');
      if (html) { const m = html.match(/<img[^>]+src=["']([^"']+)["']/i); if (m) url = m[1].replace(/&amp;/g, '&'); }
      if (!url) url = dt.getData('text/plain');
      if (!url) return toast('Não reconheci a imagem. Tente salvar no computador e arrastar o arquivo.');
      if (url.startsWith('data:image/')) {
        const blob = await (await fetch(url)).blob(); const fd = new FormData(); fd.append('crest', new File([blob], 'escudo.png', { type: blob.type }));
        await api(`/api/teams/${id}/crest`, { method: 'POST', body: fd }); toast('Escudo salvo'); return;
      }
      toast('Baixando imagem…');
      await api(`/api/teams/${id}/crest-url`, { method: 'POST', body: { url } }); toast('Escudo salvo');
    } catch (err) { toast(err.message); }
  });
  document.addEventListener('dragover', (e) => { if (view === 'cfg') e.preventDefault(); });
  document.addEventListener('drop', (e) => { if (view === 'cfg' && !(e.target.closest && e.target.closest('[data-team]'))) e.preventDefault(); });

  document.addEventListener('keydown', (e) => {
    if (view === 'cfg' || /INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowRight') { sel = Math.min(38, sel + 1); render(); }
    if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') { sel = Math.max(1, sel - 1); render(); }
    const map = { v: 'V', e: 'E', d: 'D', '-': null, Backspace: null, '1': 'V', '2': 'E', '3': 'D', '0': null };
    if (view === 'proj' && Object.prototype.hasOwnProperty.call(map, e.key)) {
      const v = map[e.key];
      S.projections[who] = S.projections[who] || {};
      if (v) S.projections[who][sel] = v; else delete S.projections[who][sel];
      saveVal(who, sel, v);
      if (v && sel < 38) sel++;
      render();
    }
  });

  // ---------- carregar / ao vivo ----------
  let es = null, version = 0, pending = 0, stale = false;
  // Salva um V/E/D. Enquanto houver cliques sendo salvos, as atualizações do servidor esperam
  // (senão um clique rápido "voltava" por um instante para o valor antigo).
  function saveVal() { saveLocal(); }
  function saveBlocks() { L.blocks = S.settings.blocks; saveLocal(); }
  // Resultados fictícios (só para testar o visual; nunca são salvos)
  function applyDemo() {
    const d = S.settings.demo;
    if (!d || !d.on) return;
    S.rounds.forEach((r) => {
      if (r.real || r.n > d.upto) return;
      const h = ((r.n * 2654435761) >>> 0) % 100, h2 = ((r.n * 40503 + 7) >>> 0) % 100;
      const winP = r.home ? 55 : 38, drawP = 27;
      let gf, ga;
      if (h < winP) { gf = 1 + (h2 % 3); ga = Math.max(0, gf - 1 - (h2 % 2)); }
      else if (h < winP + drawP) { gf = ga = h2 % 3; }
      else { ga = 1 + (h2 % 2); gf = Math.max(0, ga - 1 - (h2 % 2)); }
      r.real = { gf, ga }; r.fake = true;
    });
  }
  // Pop-up de explicação
  function mdLite(t) {
    const inl = (x) => esc(x).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
    let out = '', inList = false;
    String(t || '').split('\n').forEach((ln) => {
      const l = ln.trim();
      if (/^[-•]\s+/.test(l)) { if (!inList) { out += '<ul>'; inList = true; } out += `<li>${inl(l.replace(/^[-•]\s+/, ''))}</li>`; return; }
      if (inList) { out += '</ul>'; inList = false; }
      if (!l) return;
      if (l.startsWith('## ')) out += `<h3>${inl(l.slice(3))}</h3>`;
      else if (l.startsWith('# ')) out += `<h2>${inl(l.slice(2))}</h2>`;
      else out += `<p>${inl(l)}</p>`;
    });
    return out + (inList ? '</ul>' : '');
  }
  function showIntro(text) {
    let el = $('#intro');
    if (!el) { el = document.createElement('div'); el.id = 'intro'; $('#stage').appendChild(el); }
    el.innerHTML = `<div class="intro-box"><div class="intro-body">${mdLite(text !== undefined ? text : (S.settings.intro || {}).text)}</div><div class="intro-foot"><button class="btn y" data-act="intro-close">Entendi</button></div></div>`;
    el.hidden = false;
  }
  async function load() {
    const s = await api('/api/state');
    version = s.version; S = s;
    if (!L) {
      L = readLocal();
      if (!L || !L.projections) { // primeira vez neste PC: começa com o que estava no servidor
        L = { v: 1, projections: JSON.parse(JSON.stringify(s.projections || {})), blocks: null };
        saveLocal();
      }
    }
    S.projections = L.projections;
    ['oficial', ...S.settings.presenters].forEach((w) => { L.projections[w] = L.projections[w] || {}; });
    if (L.blocks) S.settings.blocks = L.blocks;
    applyDemo();
    if (!H) api('/api/history').then((h) => { H = h; render(); }).catch(() => toast('Não consegui carregar os Brasileirões anteriores'));
    render();
  }
  function listen() {
    if (es) es.close();
    es = new EventSource('/api/events');
    es.addEventListener('update', (ev) => {
      const v = JSON.parse(ev.data).version;
      if (pending) { if (v > version) stale = true; return; }
      if (v !== version) {
        const focused = document.activeElement && /INPUT|TEXTAREA/.test(document.activeElement.tagName) && view === 'cfg';
        if (!focused) load(); else version = v;
      }
    });
  }
  async function boot() {
    const me = await api('/api/me').catch(() => ({}));
    ADMIN = !!me.admin;
    start();
  }
  async function start() {
    $('#viewport').hidden = false;
    fit();
    await load();
    listen();
    try { if (S.settings.intro && S.settings.intro.auto && S.settings.intro.text && !sessionStorage.getItem('introSeen')) { showIntro(); sessionStorage.setItem('introSeen', '1'); } } catch (e) { /* sem storage */ }
    if (document.fonts) document.fonts.ready.then(() => view === 'proj' && sizeRows());
  }
  boot();
})();

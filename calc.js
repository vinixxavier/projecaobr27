// Contas da projeção (usadas no site). Sem dependências.
(function (root) {
  const PTS = { V: 3, E: 1, D: 0 };
  const resOf = (real) => (!real ? null : real.gf > real.ga ? 'V' : real.gf < real.ga ? 'D' : 'E');

  // Resumo de uma projeção (ou do real) num conjunto de rodadas
  function summary(rounds, getVal) {
    const s = { pts: 0, V: 0, E: 0, D: 0, n: 0, open: 0, home: { pts: 0, V: 0, E: 0, D: 0, n: 0 }, away: { pts: 0, V: 0, E: 0, D: 0, n: 0 } };
    for (const r of rounds) {
      const v = getVal(r);
      if (!v) { s.open++; continue; }
      const side = r.home ? s.home : s.away;
      s.pts += PTS[v]; s[v]++; s.n++;
      side.pts += PTS[v]; side[v]++; side.n++;
    }
    const pct = (o) => (o.n ? Math.round((o.pts / (o.n * 3)) * 100) : 0);
    s.pct = pct(s); s.home.pct = pct(s.home); s.away.pct = pct(s.away);
    return s;
  }

  // Pontos acumulados rodada a rodada (array de 38; null quando o jogo não tem valor e não há nada antes)
  function cumulative(rounds, getVal) {
    let acc = 0, any = false;
    return rounds.map((r) => { const v = getVal(r); if (v) { acc += PTS[v]; any = true; } return any ? acc : null; });
  }

  // Posição que uma pontuação teria depois da rodada k num ano (1 + times com mais pontos)
  function posIn(year, k, pts) {
    const arr = year.r[k - 1];
    let above = 0;
    for (const p of arr) if (p > pts) above++;
    return above + 1;
  }
  function quantile(sorted, q) {
    if (!sorted.length) return null;
    const i = (sorted.length - 1) * q, lo = Math.floor(i), hi = Math.ceil(i);
    return sorted[lo] + (sorted[hi] - sorted[lo]) * (i - lo);
  }

  // Curiosidades de uma pontuação depois da rodada k, nos Brasileirões do intervalo
  function curiosity(H, years, k, pts) {
    const rows = years.filter((y) => H[y]).map((y) => {
      const Y = H[y], arr = Y.r[k - 1];
      return { year: y, pos: posIn(Y, k, pts), leader: arr[0], g4: arr[3], g6: arr[5], z4: arr[16], galo: Y.g ? Y.g[k - 1] : null, champ: Y.champ };
    });
    const pos = rows.map((r) => r.pos).sort((a, b) => a - b);
    const galoRows = rows.filter((r) => r.galo !== null);
    return {
      rows,
      median: Math.round(quantile(pos, 0.5)),
      q1: Math.round(quantile(pos, 0.25)),
      q3: Math.round(quantile(pos, 0.75)),
      best: pos[0], worst: pos[pos.length - 1],
      leaderMin: Math.min(...rows.map((r) => r.leader)), leaderMax: Math.max(...rows.map((r) => r.leader)),
      galoWorse: galoRows.filter((r) => r.galo < pts).length,
      galoSame: galoRows.filter((r) => r.galo === pts).length,
      galoTotal: galoRows.length,
      galoBest: galoRows.reduce((a, b) => (!a || b.galo > a.galo ? b : a), null),
      galoRows,
    };
  }

  // Média histórica de pontos de cada posição de referência, rodada a rodada (para as faixas do gráfico)
  function cutLines(H, years) {
    const ys = years.filter((y) => H[y]);
    const avg = (idx) => Array.from({ length: 38 }, (_, k) => ys.reduce((a, y) => a + H[y].r[k][idx], 0) / ys.length);
    return { leader: avg(0), g4: avg(3), g6: avg(5), z4: avg(16), n: ys.length };
  }

  // Blocos de comparação
  function makeBlocks(cfg, rounds) {
    const out = [];
    if (cfg.mode === 'custom' && cfg.custom && cfg.custom.length) {
      cfg.custom.forEach((b) => out.push({ from: b.from, to: b.to, label: b.label || `R${b.from}–R${b.to}` }));
    } else if (cfg.mode === 'turno') {
      out.push({ from: 1, to: 19, label: '1º turno' }, { from: 20, to: 38, label: '2º turno' });
    } else if (cfg.mode === 'month') {
      const M = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
      let cur = null;
      rounds.forEach((r) => {
        const m = (r.dates[0] || '').slice(5, 7);
        if (!cur || cur.m !== m) { cur = { m, from: r.n, to: r.n, label: M[+m - 1] || m }; out.push(cur); } else cur.to = r.n;
      });
    } else {
      const size = cfg.size || 5;
      // recomeça no 2º turno, para nenhum bloco atravessar a pausa
      [[1, 19], [20, 38]].forEach(([s0, e0]) => { for (let a = s0; a <= e0; a += size) { const b = Math.min(e0, a + size - 1); out.push({ from: a, to: b, label: `R${a}–R${b}` }); } });
    }
    return out;
  }

  // Comparação de um bloco: só os jogos que já têm resultado real entram na conta
  function blockCompare(block, rounds, getProj) {
    const rs = rounds.filter((r) => r.n >= block.from && r.n <= block.to);
    const played = rs.filter((r) => r.real);
    let proj = 0, real = 0, hits = 0, projAll = 0;
    rs.forEach((r) => { const v = getProj(r); if (v) projAll += PTS[v]; });
    played.forEach((r) => {
      const v = getProj(r), rv = resOf(r.real);
      if (v) proj += PTS[v];
      real += PTS[rv];
      if (v === rv) hits++;
    });
    return { ...block, total: rs.length, played: played.length, proj, real, diff: real - proj, hits, projAll };
  }

  const api = { PTS, resOf, summary, cumulative, posIn, curiosity, cutLines, makeBlocks, blockCompare, quantile };
  if (typeof module !== 'undefined') module.exports = api; else root.CALC = api;
})(typeof window !== 'undefined' ? window : globalThis);

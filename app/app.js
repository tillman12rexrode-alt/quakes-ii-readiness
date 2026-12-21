{
const D = window.DATA;
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const f1 = v => v == null ? '–' : (+v).toFixed(1);
const f2 = v => v == null ? '–' : (+v).toFixed(2);
const pctTxt = v => v == null ? '–' : (v * 100).toFixed(v < 0.1 ? 1 : 0) + '%';
const sgn = v => v == null ? '–' : (v > 0 ? '+' : '') + (+v).toFixed(2);
const pcls = p => p == null ? '' : p >= 80 ? 'p-hi' : p >= 55 ? 'p-md' : p >= 30 ? 'p-lo' : 'p-vl';
const GROUP = {GK:'GK',CB:'DEF',FB:'DEF',DM:'MID',CM:'MID',AM:'MID',W:'ATT',ST:'ATT'};
const POSNAME = {GK:'Goalkeeper',CB:'Center back',FB:'Fullback',DM:'Defensive mid',CM:'Central mid',AM:'Attacking mid',W:'Winger',ST:'Striker'};
const GCOL = {GK:'#f2b134',DEF:'#3b9bff',MID:'#2fbf71',ATT:'#e0323c'};
const players = D.players;
const PCOL = {'p-hi':'#36d27f','p-md':'#e8d34a','p-lo':'#f08a3c','p-vl':'#ef4d4d'};
const pcolor = p => PCOL[pcls(p)] || '#5d6b7c';
const topPct = r => Math.max(1, Math.ceil(r.pos_rank / r.pos_n * 100));
const rankLbl = r => topPct(r) <= 50 ? 'Top ' + topPct(r) + '%' : 'Bottom ' + Math.max(1, Math.ceil((r.pos_n - r.pos_rank + 1) / r.pos_n * 100)) + '%';
const ord = n => n + (['th','st','nd','rd'][(n % 100 - 20) % 10] || ['th','st','nd','rd'][n % 100] || 'th');
const keysFor = pos => D.key[pos] || ['g_total', 'pass_pct', 'pcoe', 'touch'];

// ---------- password gate (keeps casual visitors out; the data itself is public)
const GATE = 'c0239d74';
const fnv = str => { let h = 0x811c9dc5; for (const ch of str) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; } return h.toString(16); };
const unlock = () => document.body.classList.remove('locked');
if (sessionStorage.getItem('qh_ok') === '1') unlock();
$('gateForm').addEventListener('submit', e => {
  e.preventDefault();
  const v = $('gatePw').value.trim().toLowerCase().replace(/\s+/g, ' ');
  if (fnv(v) === GATE) { sessionStorage.setItem('qh_ok', '1'); unlock(); }
  else { $('gateErr').textContent = 'Wrong password. Try again.'; const c = $('gateForm'); c.classList.remove('shake'); void c.offsetWidth; c.classList.add('shake'); $('gatePw').select(); }
});
const byId = Object.fromEntries(players.map(p => [p.id, p]));
const initials = n => n.split(' ').filter(Boolean).map(w => w[0]).slice(0, 2).join('').toUpperCase();
const avatar = (p, s) => `<div class="av" style="width:${s}px;height:${s}px;font-size:${Math.round(s * .38)}px;position:relative">${esc(initials(p.name))}<img src="assets/players/${esc(p.id)}.jpg" alt="" style="position:absolute;inset:0" onerror="this.remove()"></div>`;

// tooltip
const tip = $('tip');
document.addEventListener('mousemove', e => {
  const t = e.target.closest('[data-tip]');
  if (!t) { tip.style.opacity = 0; return; }
  tip.innerHTML = t.dataset.tip; tip.style.opacity = 1;
  const x = Math.min(e.clientX + 14, innerWidth - tip.offsetWidth - 8);
  tip.style.left = x + 'px'; tip.style.top = (e.clientY + 14) + 'px';
});

$('brandSub').textContent = `${D.meta.team} · ${D.meta.league}`;
$('seasonPill').textContent = D.meta.season + ' season';

// ---------- navigation
let view = 'team', current = null, tab = new URLSearchParams(location.search).get('tab') || 'overview';
function show(v) {
  view = v;
  $('viewTeam').classList.toggle('hidden', v !== 'team');
  $('viewRoster').classList.toggle('hidden', v !== 'roster');
  $('navTeam').classList.toggle('on', v === 'team');
  $('navRoster').classList.toggle('on', v === 'roster');
  location.hash = v === 'roster' && current ? 'player-' + current : v;
  scrollTo({top: 0});
}
document.querySelectorAll('.navbtn').forEach(b => b.addEventListener('click', () => show(b.dataset.view)));
function openPlayer(id) { current = id; tab = 'overview'; renderList(); renderProfile(); show('roster'); }

// ---------- small charts
function hbars(rows, max, opts = {}) {
  return rows.map(r => `<div class="row ${r.id ? 'click' : ''}" ${r.id ? `data-open="${esc(r.id)}"` : ''}>
    <div class="n">${r.label}</div>
    <div class="trk" ${r.tip ? `data-tip="${esc(r.tip)}"` : ''}>${r.lo != null ? `<i class="rg" style="left:${r.lo / max * 100}%;width:${Math.max((r.hi - r.lo) / max * 100, 1)}%"></i>` : ''}
      ${opts.dot ? `<span class="dot" style="left:${Math.min(r.v / max * 100, 100)}%"></span>` : `<i style="left:0;width:${Math.max(0, Math.min(r.v / max * 100, 100))}%;background:${r.c || 'var(--blue)'}"></i>`}
      ${opts.mark != null ? `<span class="mk" style="left:${opts.mark / max * 100}%"></span>` : ''}</div>
    <div class="num">${r.txt}</div></div>`).join('');
}
function divbars(rows, ext) {
  return rows.map(r => {
    const w = Math.min(Math.abs(r.v) / ext * 50, 50);
    return `<div class="row"><div class="n">${r.label}</div><div class="trk" data-tip="${esc(r.tip || '')}"><span class="mk" style="left:50%;border-left-style:solid;border-color:#3a4a5e"></span><i style="left:${r.v >= 0 ? 50 : 50 - w}%;width:${w}%;background:${r.v >= 0 ? 'var(--green)' : 'var(--red)'}"></i></div><div class="num ${r.v >= 0 ? 'good' : 'bad'}">${sgn(r.v)}</div></div>`;
  }).join('');
}
function radar(series, labels, size = 320) {
  const n = labels.length, cx = size / 2, cy = size / 2, R = size / 2 - 58;
  const pt = (i, v) => { const a = -Math.PI / 2 + i * 2 * Math.PI / n; return [cx + Math.cos(a) * R * v / 100, cy + Math.sin(a) * R * v / 100]; };
  let g = '';
  [25, 50, 75, 100].forEach(l => { g += `<polygon points="${labels.map((_, i) => pt(i, l).join(',')).join(' ')}" fill="none" stroke="#243041" stroke-width="1"/>`; });
  labels.forEach((l, i) => { const [x, y] = pt(i, 100); const [lx, ly] = pt(i, 124); g += `<line x1="${cx}" y1="${cy}" x2="${x}" y2="${y}" stroke="#243041"/><text x="${lx}" y="${ly}" text-anchor="middle" dominant-baseline="middle">${esc(l)}</text>`; });
  series.forEach(s => {
    const pts = s.vals.map((v, i) => pt(i, v ?? 0));
    g += `<polygon points="${pts.map(p => p.join(',')).join(' ')}" fill="${s.c}" fill-opacity=".22" stroke="${s.c}" stroke-width="2"/>`;
    pts.forEach((p, i) => { g += `<circle cx="${p[0]}" cy="${p[1]}" r="4" fill="${s.c}" stroke="#121821" stroke-width="2" data-tip="${esc(s.name)}: ${esc(labels[i])} ${s.vals[i] ?? '–'}th pct"/>`; });
  });
  return `<svg viewBox="0 0 ${size} ${size}" width="100%" style="max-width:${size + 40}px;display:block;margin:auto">${g}</svg>`;
}
function pitch(pos) {
  const spots = {GK:[[8,50]],CB:[[24,38],[24,62]],FB:[[30,14],[30,86]],DM:[[42,50]],CM:[[55,36],[55,64]],AM:[[70,50]],W:[[76,14],[76,86]],ST:[[88,50]]};
  const all = Object.values(spots).flat();
  const mine = spots[pos] || [];
  return `<svg viewBox="0 0 100 64" width="100%" class="pitch" style="display:block">
    <rect x="2" y="2" width="96" height="60" fill="none" stroke="#5f9c78" stroke-width=".5"/><line x1="50" y1="2" x2="50" y2="62" stroke="#5f9c78" stroke-width=".5"/>
    <circle cx="50" cy="32" r="7" fill="none" stroke="#5f9c78" stroke-width=".5"/><rect x="2" y="18" width="12" height="28" fill="none" stroke="#5f9c78" stroke-width=".5"/><rect x="86" y="18" width="12" height="28" fill="none" stroke="#5f9c78" stroke-width=".5"/>
    ${all.map(([x, y]) => `<circle cx="${x}" cy="${y * .6 + 2}" r="2" fill="#174a31"/>`).join('')}
    ${mine.map(([x, y]) => `<circle cx="${x}" cy="${y * .6 + 2}" r="3.6" fill="#36d27f" stroke="#fff" stroke-width=".8"/>`).join('')}</svg>`;
}
function gauge(r) {
  if (!r) return `<div class="gauge"><div style="font:700 26px/1 var(--hd);color:var(--mut)">N/A</div><div class="lab">Readiness not modeled<br>(GK or under 450 min)</div></div>`;
  const a = v => Math.PI * (1 - Math.min(v, 1)), P = (v, rr) => [80 + Math.cos(a(v)) * rr, 80 - Math.sin(a(v)) * rr];
  const arc = (v0, v1, c, w) => { const [x0, y0] = P(v0, 60), [x1, y1] = P(v1, 60); return `<path d="M${x0} ${y0} A60 60 0 0 1 ${x1} ${y1}" stroke="${c}" stroke-width="${w}" fill="none" stroke-linecap="round"/>`; };
  const sc = v => Math.min(v / 0.8, 1);
  const [bx, by] = P(sc(D.model.base), 72);
  return `<div class="gauge"><svg viewBox="0 0 160 96" width="170">${arc(0.001, .999, '#1d2a3a', 12)}${arc(sc(r.lo), sc(r.hi), '#2a4f7c', 12)}${arc(0.001, sc(r.p), 'var(--blue2)', 5)}
    <line x1="${P(sc(D.model.base), 50)[0]}" y1="${P(sc(D.model.base), 50)[1]}" x2="${bx}" y2="${by}" stroke="#8a99ab" stroke-dasharray="2 2"/>
    <text x="80" y="76" text-anchor="middle" style="fill:#fff;font:700 28px 'Barlow Condensed'">${pctTxt(r.p)}</text></svg>
    <div class="lab">First-team readiness for 2027<br>Range ${pctTxt(r.lo)}–${pctTxt(r.hi)} · league base 8.8%</div></div>`;
}
function lineChart(el, series, xs, opts) {
  const draw = () => {
    const W = el.clientWidth || 600, H = 260, m = {l: 44, r: 14, t: 14, b: 30};
    const all = series.flatMap(s => s.vals).filter(v => v != null);
    if (!all.length) { el.innerHTML = '<div class="empty">Not enough matches yet.</div>'; return; }
    let lo = Math.min(0, ...all), hi = Math.max(...all); const pad = (hi - lo) * .1 || .1; lo -= pad; hi += pad;
    const X = i => m.l + (W - m.l - m.r) * (xs.length > 1 ? i / (xs.length - 1) : .5), Y = v => m.t + (H - m.t - m.b) * (1 - (v - lo) / (hi - lo));
    let g = '';
    for (let k = 0; k <= 4; k++) { const v = lo + (hi - lo) * k / 4; g += `<line x1="${m.l}" x2="${W - m.r}" y1="${Y(v)}" y2="${Y(v)}" stroke="#1b2431"/><text x="${m.l - 6}" y="${Y(v) + 4}" text-anchor="end">${v.toFixed(2)}</text>`; }
    g += `<line x1="${m.l}" x2="${W - m.r}" y1="${Y(0)}" y2="${Y(0)}" stroke="#3a4a5e"/>`;
    (opts.breaks || []).forEach(b => { g += `<line x1="${X(b.i)}" x2="${X(b.i)}" y1="${m.t}" y2="${H - m.b}" stroke="#3a4a5e" stroke-dasharray="3 3"/><text x="${X(b.i) + 4}" y="${m.t + 10}">${esc(b.label)}</text>`; });
    const step = Math.ceil(xs.length / 8);
    xs.forEach((x, i) => { if (i % step === 0) g += `<text x="${X(i)}" y="${H - 10}" text-anchor="middle">${esc(x.slice(5))}</text>`; });
    series.forEach(s => {
      let d = '', on = false;
      s.vals.forEach((v, i) => { if (v == null) { on = false; return; } d += (on ? 'L' : 'M') + X(i) + ' ' + Y(v); on = true; });
      g += `<path d="${d}" fill="none" stroke="${s.c}" stroke-width="2.2"/>`;
      s.vals.forEach((v, i) => { if (v != null) g += `<circle cx="${X(i)}" cy="${Y(v)}" r="7" fill="transparent" data-tip="${esc(s.name)} · ${esc(xs[i])}: ${v.toFixed(2)}"/>`; });
    });
    el.innerHTML = `<svg width="${W}" height="${H}">${g}</svg>`;
  };
  draw(); new ResizeObserver(draw).observe(el);
}

// ---------- TEAM VIEW
let teamN = 10, leaderKey = 'g_total', tpos = 'All';
const inPos = p => tpos === 'All' || GROUP[p.pos] === tpos || p.pos === tpos;
function renderTeam() {
  const t = D.team, c = t.cards;
  const kp = (label, k, better = 'high', dec = 2) => {
    const x = c[k], good = better === 'high' ? x.v >= x.lg : x.v <= x.lg;
    return `<div class="kpi"><div class="l">${label}</div><div class="v ${good ? 'good' : 'bad'}">${(+x.v).toFixed(dec)}</div><div class="s">Rank <b>${x.rank}</b> of ${x.of} · league ${(+x.lg).toFixed(dec)}</div></div>`;
  };
  const ready = players.filter(p => p.ready && p.enough && p.pos !== 'GK' && inPos(p)).sort((a, b) => b.ready.p - a.ready.p);
  const mx = Math.max(.1, ...ready.map(p => p.ready.hi)) * 1.05;
  const rk = players.filter(p => p.rank && inPos(p)).sort((a, b) => a.rank.pos_rank / a.rank.pos_n - b.rank.pos_rank / b.rank.pos_n);
  const posBtns = ['All', 'DEF', 'MID', 'ATT', '|', 'GK', 'CB', 'FB', 'DM', 'CM', 'AM', 'W', 'ST'];
  const outfield = players.filter(p => p.enough && p.pos !== 'GK' && inPos(p));
  const L = {g_total:'Goals added /90', xg:'xG /90', xa:'xA /90', goals:'Goals /90', pcoe:'Passing over expected'};
  const lead = outfield.filter(p => p.metrics[leaderKey].v != null).sort((a, b) => b.metrics[leaderKey].v - a.metrics[leaderKey].v).slice(0, 8);
  const lmax = Math.max(0, ...lead.map(p => Math.abs(p.metrics[leaderKey].v))) || 1;
  const gnames = {passing:'Passing',receiving:'Receiving',dribbling:'Dribbling',shooting:'Shooting',interrupting:'Defending',fouling:'Fouling',claiming:'GK claiming',shotstopping:'GK shot stopping'};
  const gp = Object.entries(t.gplus).map(([k, v]) => ({label: gnames[k] || k, v: v.v, tip: `${gnames[k] || k}: goals added for minus against, season total`}));
  const gext = Math.max(...gp.map(r => Math.abs(r.v))) || 1;
  const res = teamN === 'all' ? t.results : t.results.slice(-teamN);
  const rw = res.reduce((a, r) => (a[r.res]++, a), {W: 0, D: 0, L: 0});
  $('viewTeam').innerHTML = `
  <div class="hero">
    <div class="club"><img src="assets/logo.png" alt="" onerror="this.remove()"><div><h1>Quakes II</h1><div class="note">${esc(D.meta.league)} · ${D.meta.season}</div>
      <div class="rec"><div>${t.record.W}<small>Wins</small></div><div>${t.record.D}<small>Draws</small></div><div>${t.record.L}<small>Losses</small></div><div>${t.points}<small>Points</small></div></div></div></div>
    <div class="kpis">${kp('Points per game', 'points_pg')}${kp('Goals for per game', 'goals_for_pg')}${kp('Goals against per game', 'goals_against_pg', 'low')}${kp('xG for per game', 'xgoals_for_pg')}${kp('xG against per game', 'xgoals_against_pg', 'low')}${kp('Shots for per game', 'shots_for_pg', 'high', 1)}</div>
  </div>
  <div class="filterbar" role="group" aria-label="Filter by position"><span class="lbl">Position</span>${posBtns.map(b => b === '|' ? '<span class="sep"></span>' : `<button class="chip ${tpos === b ? 'on' : ''}" data-tp="${b}">${b}</button>`).join('')}
    <span class="note" style="margin-left:auto">${tpos === 'All' ? 'Showing every player' : `Showing ${tpos} only (${players.filter(inPos).length} players)`}</span></div>
  <div class="grid g2">
    <div class="panel"><div class="ph"><h3>First-team readiness ranking</h3><span class="note">Chance of 500+ MLS min in 2027</span></div>
      <div class="legend" style="margin-bottom:8px"><span style="--c:var(--blue2)">Model estimate</span><span style="--c:#2a4466">80% range</span><span style="--c:transparent;border-left:2px dashed var(--mut)">League base rate 8.8%</span></div>
      ${hbars(ready.map(p => ({id: p.id, label: `${esc(p.name)}<small>${p.pos} · ${Math.floor(p.age)} · ${p.mls_min ? p.mls_min.toLocaleString() + ' MLS min' : 'no MLS min'}</small>`, v: p.ready.p, lo: p.ready.lo, hi: p.ready.hi, txt: pctTxt(p.ready.p), tip: `Range ${pctTxt(p.ready.lo)} to ${pctTxt(p.ready.hi)}`})), mx, {dot: true, mark: D.model.base})}
      ${ready.length ? '' : '<div class="empty">No players with 450+ minutes at this position.</div>'}
      <p class="note">Logistic regression on 1,933 NEXT Pro player-seasons (AUC ${D.model.auc} on unseen seasons). Click a player to open his profile.</p></div>
    <div class="panel"><div class="ph"><h3>League ranking by position</h3><span class="note">Where each player ranks in MLS NEXT Pro</span></div>
      ${rk.length ? hbars(rk.map(p => ({id: p.id, label: `${esc(p.name)}<small>${p.pos} · #${p.rank.pos_rank} of ${p.rank.pos_n} ${p.pos}s</small>`, v: p.rank.score, txt: rankLbl(p.rank), c: GCOL[GROUP[p.pos]], tip: `Position score ${p.rank.score}/100 · #${p.rank.all_rank} of ${p.rank.all_n} outfield players overall`})), 100, {mark: 50}) : '<div class="empty">No ranked players at this position.</div>'}
      <p class="note">Position score = average league percentile on the five stats that matter most for that position (for example, a center back is judged on defending, passing value, passing over expected, pass % and total goals added). 450+ minutes needed. Dashed line = league average.</p></div>
    <div class="grid" style="align-content:start">
      <div class="panel"><div class="ph"><h3>Results</h3><div class="seg" id="resSeg">${[5, 10, 20, 'all'].map(n => `<button data-n="${n}" class="${teamN == n ? 'on' : ''}">${n === 'all' ? 'Season' : 'Last ' + n}</button>`).join('')}</div></div>
        <div>${res.map(r => `<span class="res ${r.res}" data-tip="${esc(r.date)} · ${r.home ? 'vs' : '@'} ${esc(r.opp)} · ${esc(r.score)}">${r.res}</span>`).join('')}</div>
        <p class="note">${rw.W}W ${rw.D}D ${rw.L}L · ${((rw.W * 3 + rw.D) / res.length).toFixed(2)} points per game in this window</p></div>
      <div class="panel"><div class="ph"><h3>Where the team gains and loses value</h3></div>${divbars(gp, gext)}<p class="note">Goals added for minus goals added against, by action type, whole season. Green means Quakes II out-produced opponents there.</p></div>
    </div>
    <div class="panel"><div class="ph"><h3>Squad leaders</h3><select id="leadSel">${Object.entries(L).map(([k, v]) => `<option value="${k}" ${k === leaderKey ? 'selected' : ''}>${v}</option>`).join('')}</select></div>
      ${hbars(lead.map(p => ({id: p.id, label: `${esc(p.name)}<small>${p.pos} · ${p.min.toLocaleString()} min</small>`, v: Math.max(p.metrics[leaderKey].v, 0), txt: f2(p.metrics[leaderKey].v), c: GCOL[GROUP[p.pos]]})), lmax)}
      <p class="note">Outfield players with 450+ minutes.</p></div>
    <div class="panel"><div class="ph"><h3>Squad profile: age vs minutes</h3><div class="legend">${Object.entries(GCOL).map(([k, c]) => `<span style="--c:${c}">${k}</span>`).join('')}</div></div><div id="scatter"></div></div>
    <div class="panel"><div class="ph"><h3>League table</h3><span class="note">Sorted by points per game</span></div><div class="tw" style="max-height:420px;overflow:auto"><table><thead><tr><th>#</th><th style="text-align:left">Team</th><th>GP</th><th>Pts</th><th>PPG</th><th>xGD</th></tr></thead><tbody>
      ${t.table.map((r, i) => `<tr class="${r.me ? 'me' : ''}"><td>${i + 1}</td><td style="text-align:left">${esc(r.team)}</td><td>${r.gp}</td><td>${r.pts}</td><td>${(r.pts / r.gp).toFixed(2)}</td><td class="${r.xgd >= 0 ? 'good' : 'bad'}">${r.xgd > 0 ? '+' : ''}${r.xgd}</td></tr>`).join('')}</tbody></table></div></div>
  </div>`;
  document.querySelectorAll('#resSeg button').forEach(b => b.onclick = () => { teamN = b.dataset.n === 'all' ? 'all' : +b.dataset.n; renderTeam(); });
  $('leadSel').onchange = e => { leaderKey = e.target.value; renderTeam(); };
  $('viewTeam').querySelectorAll('[data-open]').forEach(r => r.onclick = () => openPlayer(r.dataset.open));
  $('viewTeam').querySelectorAll('[data-tp]').forEach(b => b.onclick = () => { tpos = b.dataset.tp; renderTeam(); });
  scatter($('scatter'));
}
function scatter(el) {
  const ps = players.filter(p => p.age && inPos(p));
  if (!ps.length) { el.innerHTML = '<div class="empty">No players at this position.</div>'; return; }
  const draw = () => {
    const W = el.clientWidth || 500, H = 300, m = {l: 50, r: 14, t: 10, b: 34};
    const ax = [Math.floor(Math.min(...ps.map(p => p.age))) - 1, Math.ceil(Math.max(...ps.map(p => p.age))) + 1], my = Math.max(...ps.map(p => p.min)) * 1.08;
    const X = a => m.l + (W - m.l - m.r) * (a - ax[0]) / (ax[1] - ax[0]), Y = v => m.t + (H - m.t - m.b) * (1 - v / my);
    let g = '';
    for (let a = ax[0]; a <= ax[1]; a += 2) g += `<line x1="${X(a)}" x2="${X(a)}" y1="${m.t}" y2="${H - m.b}" stroke="#1b2431"/><text x="${X(a)}" y="${H - 14}" text-anchor="middle">${a}</text>`;
    for (let k = 0; k <= 4; k++) { const v = my * k / 4; g += `<text x="${m.l - 6}" y="${Y(v) + 4}" text-anchor="end">${Math.round(v / 100) * 100}</text>`; }
    g += `<text x="${(W + m.l) / 2}" y="${H - 1}" text-anchor="middle">Age</text>`;
    ps.forEach(p => { g += `<circle data-open="${esc(p.id)}" class="click" cx="${X(p.age)}" cy="${Y(p.min)}" r="7" fill="${GCOL[GROUP[p.pos]]}" fill-opacity=".85" stroke="#121821" stroke-width="2" data-tip="${esc(p.name)} · ${p.pos} · age ${Math.floor(p.age)} · ${p.min.toLocaleString()} min"/>`; });
    el.innerHTML = `<svg width="${W}" height="${H}">${g}</svg>`;
    el.querySelectorAll('[data-open]').forEach(c => c.onclick = () => openPlayer(c.dataset.open));
  };
  draw(); new ResizeObserver(draw).observe(el);
}

// ---------- ROSTER VIEW
let q = '', grp = 'All';
$('posFilter').innerHTML = ['All', 'GK', 'DEF', 'MID', 'ATT'].map(g => `<button class="chip ${g === grp ? 'on' : ''}" data-g="${g}">${g}</button>`).join('');
$('posFilter').querySelectorAll('.chip').forEach(b => b.onclick = () => { grp = b.dataset.g; $('posFilter').querySelectorAll('.chip').forEach(x => x.classList.toggle('on', x === b)); renderList(); });
$('search').addEventListener('input', e => { q = e.target.value.toLowerCase(); renderList(); });
function renderList() {
  const ps = players.filter(p => (grp === 'All' || GROUP[p.pos] === grp) && p.name.toLowerCase().includes(q));
  $('playerList').innerHTML = ps.map(p => `<button class="pl ${p.id === current ? 'on' : ''}" data-id="${esc(p.id)}">${avatar(p, 38)}<div><div class="nm">${esc(p.name)}</div><div class="sub"><span class="pos">${p.pos}</span> ${p.age ? Math.floor(p.age) + ' yrs · ' : ''}${p.min.toLocaleString()} min</div></div><div class="rd">${p.ready && p.enough && p.pos !== 'GK' ? pctTxt(p.ready.p) : ''}</div></button>`).join('') || '<div class="empty">No players match.</div>';
  $('playerList').querySelectorAll('.pl').forEach(b => b.onclick = () => { current = b.dataset.id; tab = 'overview'; renderList(); renderProfile(); location.hash = 'player-' + current; });
}

const GROUPS = [
  ['Attacking', ['goals', 'xg', 'shots', 'xa', 'kp', 'g_shooting']],
  ['Possession', ['g_passing', 'g_receiving', 'g_dribbling', 'pass_pct', 'pcoe', 'touch']],
  ['Defending & overall', ['g_interrupting', 'g_total']],
];
const RADAR = ['goals', 'xg', 'xa', 'kp', 'g_passing', 'g_receiving', 'g_dribbling', 'g_interrupting', 'pcoe', 'touch'];
const SHORT = {goals:'Goals', xg:'xG', shots:'Shots', xa:'xA', kp:'Key passes', g_total:'g+ total', g_passing:'Passing', g_receiving:'Receiving', g_dribbling:'Dribbling', g_shooting:'Shooting', g_interrupting:'Defending', pass_pct:'Pass %', pcoe:'Pass vs exp', touch:'Touch share'};
let formN = 5, cmpWith = '';

function renderProfile() {
  const p = byId[current];
  if (!p) { $('profile').innerHTML = '<div class="panel empty">Pick a player from the list.</div>'; return; }
  const tabs = [['overview', 'Overview'], ['report', 'Report'], ['firstteam', 'vs First Team'], ['compare', 'Comparison'], ['form', 'Recent form'], ['progress', 'Progress'], ['shots', 'Shooting'], ['career', 'Career']];
  $('profile').innerHTML = `
  <div class="phead">${avatar(p, 92)}
    <div><h2>${esc(p.name)}</h2><div style="margin-top:6px"><span class="pos">${p.pos}</span> <span class="note">${POSNAME[p.pos] || ''} · Quakes II</span>${p.rank ? `<span class="rankbadge" data-tip="Position score ${p.rank.score}/100 among ${p.rank.pos_n} NEXT Pro ${p.pos}s with 450+ min">#${p.rank.pos_rank} of ${p.rank.pos_n} ${p.pos}s in the league</span>` : ''}</div>
      <div class="facts"><span>Age <b>${p.age ? Math.floor(p.age) : '–'}</b></span><span>Born <b>${esc(p.birth || '–')}</b></span><span>Nation <b>${esc(p.nat || '–')}</b></span><span>Height <b>${esc(p.height || '–')}</b></span><span>Weight <b>${p.weight ? p.weight + ' lb' : '–'}</b></span></div>
      <div class="facts"><span>Apps <b>${p.games}</b></span><span>Minutes <b>${p.min.toLocaleString()}</b></span><span>Goals <b>${p.goals}</b></span><span>Assists <b>${p.ast}</b></span><span>xG <b>${f2(p.xg)}</b></span><span>xA <b>${f2(p.xa)}</b></span><span>g+ <b>${sgn(p.gp)}</b></span><span>MLS min <b>${p.mls_min.toLocaleString()}</b></span></div></div>
    ${gauge(p.ready && p.enough && p.pos !== 'GK' ? p.ready : null)}</div>
  <div class="tabs" role="tablist">${tabs.map(([k, l]) => `<button class="tab ${k === tab ? 'on' : ''}" data-t="${k}" role="tab">${l}</button>`).join('')}</div>
  <div id="tabBody"></div>`;
  $('profile').querySelectorAll('.tab').forEach(b => b.onclick = () => { tab = b.dataset.t; renderProfile(); });
  (({overview, report, firstteam, compare, form, progress, shots, career})[tab] || overview)(p, $('tabBody'));
  $('tabBody').querySelectorAll('[data-goto]').forEach(b => b.onclick = () => { tab = b.dataset.goto; renderProfile(); });
}
const lowMin = p => p.enough ? '' : `<p class="note" style="color:var(--amber)">Under 450 minutes this season, so the percentiles are based on a small sample.</p>`;

const fm = (k, v) => v == null ? '–' : (+v).toFixed(k.startsWith('g_') ? 3 : 2);
const sgm = (k, v) => v == null ? '–' : (v > 0 ? '+' : '') + (+v).toFixed(k.startsWith('g_') ? 3 : 2);
function strengthsWeak(p) {
  const ks = Object.keys(D.metrics).filter(k => p.metrics[k].pct != null);
  const srt = ks.slice().sort((a, b) => p.metrics[b].pct - p.metrics[a].pct);
  return {top: srt.filter(k => p.metrics[k].pct >= 50).slice(0, 3), low: srt.filter(k => p.metrics[k].pct < 50).reverse().slice(0, 3)};
}
function ftData(p) {
  const ft = D.first_team[p.pos];
  if (!ft || !ft.players.length) return null;
  // closest first-team regular: distance on the position's key stats, each scaled by its spread across both squads
  const keys = keysFor(p.pos);
  const sd = Object.fromEntries(keys.map(k => {
    const vs = players.map(x => x.metrics[k].v).concat(ft.players.map(x => x.m[k])).filter(v => v != null);
    const m = vs.reduce((a, v) => a + v, 0) / vs.length;
    return [k, Math.sqrt(vs.reduce((a, v) => a + (v - m) ** 2, 0) / vs.length) || 1];
  }));
  let near = null, best = Infinity;
  ft.players.forEach(f => {
    const d = keys.reduce((a, k) => a + (p.metrics[k].v == null || f.m[k] == null ? 0 : ((p.metrics[k].v - f.m[k]) / sd[k]) ** 2), 0);
    if (d < best) { best = d; near = f; }
  });
  return {ft, near, keys};
}
const fmtLever = (k, v) => k === 'min_per_game' ? Math.round(v) + ' min' : k === 'share_team_touches' ? (v * 100).toFixed(1) + '%' : k === 'passes_completed_over_expected_p100' ? sgn(v) + ' per 100' : (+v).toFixed(3) + ' /90';

function overview(p, el) {
  const m = p.metrics, keys = keysFor(p.pos), sw = strengthsWeak(p), fd = ftData(p);
  const tile = (l, v, s) => `<div class="tile"><div class="l">${l}</div><div class="v">${v}</div><div class="s">${s}</div></div>`;
  const li = k => `<li data-tip="${esc(D.metrics[k])}: ${fm(k, m[k].v)} · league ${p.pos} avg ${fm(k, m[k].lg)}"><span>${esc(D.metrics[k])}</span><b style="color:${pcolor(m[k].pct)}">${ord(m[k].pct)}</b></li>`;
  el.innerHTML = `
  <div class="tiles">
    ${p.rank ? tile('League rank', `#${p.rank.pos_rank}<small>of ${p.rank.pos_n}</small>`, `${rankLbl(p.rank)} of NEXT Pro ${(POSNAME[p.pos] || p.pos).toLowerCase()}s`) : tile('League rank', '–', 'Needs 450+ minutes to be ranked')}
    ${p.rank ? tile('Position score', `${Math.round(p.rank.score)}<small>/100</small>`, `Average percentile on the key ${p.pos} stats`) : tile('Position score', '–', 'Not enough minutes')}
    ${tile('Readiness', p.ready && p.enough && p.pos !== 'GK' ? pctTxt(p.ready.p) : 'N/A', 'Chance of 500+ MLS minutes in 2027')}
    ${p.agepeer ? tile('Vs his age group', ord(p.agepeer.score), `Stats-only score vs ${p.agepeer.n} players within a year of his age`) : tile('Vs his age group', '–', 'Not enough minutes')}
  </div>
  <div class="grid g2">
    <div class="panel"><div class="ph"><h3>Key stats for a ${esc((POSNAME[p.pos] || p.pos).toLowerCase())}</h3><span class="note">League percentile · 50 = average</span></div>${lowMin(p)}
      ${hbars(keys.map(k => ({label: esc(D.metrics[k]), v: m[k].pct ?? 0, txt: m[k].pct == null ? '–' : ord(m[k].pct), c: pcolor(m[k].pct), tip: `${esc(D.metrics[k])}: ${fm(k, m[k].v)} · league ${p.pos} avg ${fm(k, m[k].lg)}`})), 100, {mark: 50})}
      <div class="sw" style="margin-top:16px"><div><h4 class="good">Strengths</h4><ul>${sw.top.length ? sw.top.map(li).join('') : '<li><span>Nothing above league average yet</span></li>'}</ul></div><div><h4 class="bad">Areas to improve</h4><ul>${sw.low.length ? sw.low.map(li).join('') : '<li><span>Nothing below league average</span></li>'}</ul></div></div>
    </div>
    <div class="panel"><div class="ph"><h3>Percentile radar</h3><span class="note">vs league ${p.pos}s</span></div>${radar([{name: p.name, c: '#3b9bff', vals: RADAR.map(k => m[k].pct)}], RADAR.map(k => SHORT[k]))}</div>
  </div>
  ${fd ? `<div class="panel" style="margin-top:14px"><div class="ph"><h3>Snapshot vs Quakes first-team ${p.pos}s</h3><button class="btn" data-goto="firstteam">Full comparison</button></div>
    <div class="tw"><table><thead><tr><th>Stat</th><th>${esc(p.name)}</th><th>First-team ${p.pos} avg</th><th>Gap</th></tr></thead><tbody>
    ${keys.map(k => { const v = m[k].v, a = fd.ft.avg[k], d = v != null && a != null ? v - a : null; return `<tr><td>${esc(D.metrics[k])}</td><td><b>${f2(v)}</b></td><td>${f2(a)}</td><td class="${d == null ? '' : d >= 0 ? 'good' : 'bad'}">${d == null ? '–' : sgm(k, d)}</td></tr>`; }).join('')}
    </tbody></table></div><p class="note">First-team regulars: ${fd.ft.players.map(f => esc(f.name)).join(', ')} (MLS, 2026). Closest statistical match: <b style="color:var(--amber)">${esc(fd.near.name)}</b>.</p></div>` : ''}
  <details class="more panel" style="margin-top:14px"><summary>Show all stats</summary>
    ${GROUPS.map(([g, ks]) => `<div class="note" style="margin:10px 0 6px;text-transform:uppercase;letter-spacing:.5px">${g}</div><div class="attrs">${ks.map(k => `<div class="attr" data-tip="${esc(D.metrics[k])}: ${fm(k, m[k].v)} · league ${p.pos} avg ${fm(k, m[k].lg)}"><span>${esc(D.metrics[k])}</span><b class="${pcls(m[k].pct)}">${m[k].pct ?? '–'}</b></div>`).join('')}</div>`).join('')}
  </details>`;
}

function firstteam(p, el) {
  const fd = ftData(p);
  if (!fd) { el.innerHTML = `<div class="panel empty">The Quakes first team has no regular ${esc(p.pos)} with 450+ MLS minutes in ${D.meta.season}.</div>`; return; }
  const {ft, near} = fd, m = p.metrics;
  const allKeys = Object.keys(D.metrics);
  const bar = (k) => {
    const vals = [m[k].v, ft.avg[k], ...ft.players.map(f => f.m[k])].filter(v => v != null);
    if (m[k].v == null) return '';
    const lo = Math.min(0, ...vals), hi = Math.max(0, ...vals) || 1, X = v => (v - lo) / (hi - lo) * 100, z = X(0);
    const seg = (v, c) => `<div class="trk" style="height:9px"><i style="left:${Math.min(z, X(v))}%;width:${Math.max(Math.abs(X(v) - z), .8)}%;background:${c}"></i>${lo < 0 ? `<span class="mk" style="left:${z}%;border-left-style:solid;border-color:#3a4a5e"></span>` : ''}</div>`;
    const d = m[k].v - ft.avg[k];
    return `<div class="cmpbar" data-tip="${esc(D.metrics[k])}<br>${esc(p.name)}: ${fm(k, m[k].v)}<br>First-team avg: ${fm(k, ft.avg[k])}<br>${ft.players.map(f => esc(f.name) + ': ' + fm(k, f.m[k])).join('<br>')}">
      <div class="n" style="font-weight:600">${esc(D.metrics[k])}</div>
      <div class="b2">${seg(m[k].v, '#3b9bff')}${seg(ft.avg[k], '#f2b134')}</div>
      <div class="num"><b>${fm(k, m[k].v)}</b> vs ${fm(k, ft.avg[k])} <span class="${d >= 0 ? 'good' : 'bad'}">${sgm(k, d)}</span></div></div>`;
  };
  el.innerHTML = `
  <div class="panel"><div class="ph"><h3>Quakes first-team ${esc((POSNAME[p.pos] || p.pos).toLowerCase())}s, ${D.meta.season}</h3><span class="note">Regulars: 900+ MLS minutes at ${p.pos}</span></div>
    <div class="ftcards">${ft.players.map(f => `<div class="ftcard ${f === near ? 'near' : ''}">${avatar(f, 42)}<div><div class="nm">${esc(f.name)}</div><div class="sub">${f.age ? Math.floor(f.age) + ' yrs · ' : ''}${f.min.toLocaleString()} min${f.games ? ' · ' + f.games + ' apps' : ''} · ${f.goals}G ${f.ast}A</div>${f === near ? '<div class="sub" style="color:var(--amber)">Closest statistical match</div>' : ''}</div></div>`).join('')}</div>
    <p class="note" style="margin:0">Closest match is found by comparing the key ${p.pos} stats, each scaled so no single stat dominates. ${esc(p.name)}'s profile looks most like <b style="color:var(--amber)">${esc(near.name)}</b>.</p></div>
  <div class="grid g2" style="margin-top:14px">
    <div class="panel"><div class="ph"><h3>Key ${p.pos} stats</h3><div class="legend"><span style="--c:#3b9bff">${esc(p.name)}</span><span style="--c:#f2b134">First-team ${p.pos} avg</span></div></div>
      ${fd.keys.map(bar).join('')}
      <p class="note">Hover a row to see each first-team player. Per 90 unless noted.</p></div>
    <div class="panel"><div class="ph"><h3>Every stat</h3></div><div class="tw"><table><thead><tr><th>Stat</th><th>${esc(p.name.split(' ').slice(-1)[0])}</th>${ft.players.map(f => `<th>${esc(f.name.split(' ').slice(-1)[0])}</th>`).join('')}<th>FT avg</th></tr></thead><tbody>
      ${allKeys.map(k => `<tr><td>${esc(D.metrics[k])}</td><td><b class="${m[k].v == null || ft.avg[k] == null ? '' : m[k].v >= ft.avg[k] ? 'good' : 'bad'}">${fm(k, m[k].v)}</b></td>${ft.players.map(f => `<td>${fm(k, f.m[k])}</td>`).join('')}<td>${fm(k, ft.avg[k])}</td></tr>`).join('')}
    </tbody></table></div></div>
  </div>
  <p class="note" style="margin-top:10px">Read this carefully: MLS is a harder league than NEXT Pro, so the same number means more in MLS. Players who moved up in 2026 lost about 0.04 goals added per 90 on average. A Quakes II player matching or beating the first-team average is a strong sign; being close is still encouraging.</p>`;
}

function report(p, el) {
  const m = p.metrics, keys = keysFor(p.pos), sw = strengthsWeak(p), fd = ftData(p), h = p.hold;
  const pn = (POSNAME[p.pos] || p.pos).toLowerCase(), last = p.name.split(' ').slice(-1)[0];
  const levers = h ? h.levers.filter(l => l.dp > 0.0005).slice(0, 3) : [];
  const lmax = Math.max(.001, ...levers.map(l => l.dp));
  const gxg = p.goals - p.xg, axa = p.ast - p.xa, pc = m.pcoe.v;
  const verdict = (d, thr, up, down, even) => d == null ? '–' : d > thr ? up : d < -thr ? down : even;
  const ms = p.matches.filter(x => x.season === D.meta.season).slice(-5), mmin = ms.reduce((a, x) => a + x.min, 0), mgp = ms.reduce((a, x) => a + (x.gp || 0), 0);
  const ftGaps = fd ? keys.map(k => ({k, d: m[k].v != null && fd.ft.avg[k] != null ? m[k].v - fd.ft.avg[k] : null})).filter(x => x.d != null).sort((a, b) => a.d - b.d) : [];
  const weakKeys = keys.filter(k => m[k].pct != null && m[k].pct < 40).sort((a, b) => m[a].pct - m[b].pct);
  const prio = [];
  levers.forEach(l => prio.push(`<b>${esc(l.label)}</b>: move from ${fmtLever(l.key, l.v)} toward ${fmtLever(l.key, l.bench)}, the average for ${h.grp}s who went on to play MLS minutes.`));
  weakKeys.slice(0, 2).forEach(k => prio.push(`<b>${esc(D.metrics[k])}</b>: currently ${ord(m[k].pct)} percentile among league ${p.pos}s, a core stat for the position.`));
  if (ftGaps.length && ftGaps[0].d < 0 && prio.length < 4) prio.push(`<b>Closing the first-team gap in ${esc(D.metrics[ftGaps[0].k])}</b>: ${fm(ftGaps[0].k, m[ftGaps[0].k].v)} vs ${fm(ftGaps[0].k, fd.ft.avg[ftGaps[0].k])} for the Quakes first-team ${p.pos}s.`);
  if (!p.enough) prio.unshift('<b>Minutes</b>: he needs more NEXT Pro minutes (450+) before the numbers can be trusted.');
  const summary = [
    p.rank ? `${esc(p.name)} ranks <b>#${p.rank.pos_rank} of ${p.rank.pos_n}</b> ${pn}s in MLS NEXT Pro on the position score (${rankLbl(p.rank).toLowerCase()}).` : `${esc(p.name)} has ${p.min.toLocaleString()} NEXT Pro minutes this season, below the 450 needed for a league ranking.`,
    sw.top.length ? `His best areas are ${sw.top.slice(0, 2).map(k => `${esc(D.metrics[k].replace(/^Goals added$/, 'total goals added'))} (${ord(m[k].pct)} percentile)`).join(' and ')}.` : '',
    p.ready && p.enough && p.pos !== 'GK' ? `The readiness model gives him a <b>${pctTxt(p.ready.p)}</b> chance of 500+ MLS minutes next season, against a league base rate of 8.8%.` : '',
    levers.length ? `The biggest thing holding him back, according to the model, is <b>${esc(levers[0].label.toLowerCase())}</b>.` : (h ? 'The model does not find a single stat that is holding him back; his statistical profile already matches or beats the typical player who broke through.' : ''),
    fd ? `His statistical profile is closest to first-team ${p.pos} <b>${esc(fd.near.name)}</b>.` : ''
  ].filter(Boolean).join(' ');
  el.innerHTML = `<div class="rtools"><button class="btn" id="printBtn">Print or save as PDF</button></div>
  <article class="report">
    <div class="rh"><div><h1>${esc(p.name)}</h1><div class="meta">${esc(POSNAME[p.pos] || p.pos)} · Age ${p.age ? Math.floor(p.age) : '–'} · ${esc(p.nat || '')} · San Jose Earthquakes II · ${D.meta.season} season<br>${p.games} apps · ${p.min.toLocaleString()} minutes · ${p.goals} goals · ${p.ast} assist${p.ast === 1 ? '' : 's'}</div></div><img src="assets/logo.png" alt="" onerror="this.remove()"></div>
    <h2>Summary</h2><p>${summary}</p>
    <div class="rt">
      <div><b>${p.rank ? '#' + p.rank.pos_rank + ' / ' + p.rank.pos_n : '–'}</b><span>League rank among ${p.pos}s</span></div>
      <div><b>${p.rank ? Math.round(p.rank.score) : '–'}</b><span>Position score out of 100</span></div>
      <div><b>${p.ready && p.enough && p.pos !== 'GK' ? pctTxt(p.ready.p) : 'N/A'}</b><span>Readiness (500+ MLS min in 2027)</span></div>
      <div><b>${h ? pctTxt(h.base) : '–'}</b><span>Stats-only score (ignores MLS minutes)</span></div>
    </div>
    <h2>Strengths and weaknesses</h2>
    <table><thead><tr><th>Strengths</th><th>Percentile</th><th style="text-align:left;padding-left:24px">Weaknesses</th><th>Percentile</th></tr></thead><tbody>
      ${[0, 1, 2].map(i => `<tr><td>${sw.top[i] ? esc(D.metrics[sw.top[i]]) : ''}</td><td class="good">${sw.top[i] ? ord(m[sw.top[i]].pct) : ''}</td><td style="text-align:left;padding-left:24px">${sw.low[i] ? esc(D.metrics[sw.low[i]]) : ''}</td><td class="bad">${sw.low[i] ? ord(m[sw.low[i]].pct) : ''}</td></tr>`).join('')}
    </tbody></table>
    <p class="fine">Percentiles compare him with every NEXT Pro ${p.pos} who played 450+ minutes in ${D.meta.season}.</p>
    <h2>What is holding him back</h2>
    ${h ? `<p>Method: the stats-only readiness model (logistic regression on ${'1,933'} NEXT Pro player-seasons) is re-run with one of his stats raised to the average of the ${h.bench_n} ${h.grp}s who went on to earn 500+ MLS minutes. The increase in his score shows how much that gap is costing him. His current stats-only score is <b>${pctTxt(h.base)}</b>; closing every gap at once would lift it to <b>${pctTxt(h.all)}</b>.</p>
      ${levers.length ? levers.map(l => `<div style="display:grid;grid-template-columns:minmax(0,1.3fr) minmax(0,1fr) 5em;gap:12px;align-items:center;padding:6px 0;border-bottom:1px solid #e6ebf2"><div><b>${esc(l.label)}</b><div class="fine">He is at ${fmtLever(l.key, l.v)}; breakthrough ${h.grp}s averaged ${fmtLever(l.key, l.bench)}</div></div><div class="bar"><i style="width:${l.dp / lmax * 100}%"></i></div><div style="text-align:right;font-weight:700">+${(l.dp * 100).toFixed(1)} pts</div></div>`).join('') : '<p>No stat gap moves his score by more than 0.05 points. His numbers already meet the breakthrough benchmark, so the main lever is opportunity: minutes and MLS exposure.</p>'}` : '<p>Not modeled (goalkeepers and players without enough minutes are left out of the readiness model).</p>'}
    <h2>Performance vs expected</h2>
    <table><thead><tr><th>Measure</th><th>Actual</th><th>Expected</th><th>Difference</th><th style="text-align:left;padding-left:16px">Reading</th></tr></thead><tbody>
      <tr><td>Finishing (goals vs xG)</td><td>${p.goals}</td><td>${f2(p.xg)}</td><td class="${gxg >= 0 ? 'good' : 'bad'}">${sgn(gxg)}</td><td style="text-align:left;padding-left:16px;white-space:normal">${verdict(gxg, 1, 'Scoring more than his chances suggest', 'Underperforming: scoring fewer goals than his chances are worth', 'In line with his chances')}</td></tr>
      <tr><td>Creating (assists vs xA)</td><td>${p.ast}</td><td>${f2(p.xa)}</td><td class="${axa >= 0 ? 'good' : 'bad'}">${sgn(axa)}</td><td style="text-align:left;padding-left:16px;white-space:normal">${verdict(axa, 1, 'Teammates finishing his chances well', 'Underperforming: his passes create more than the assists show', 'In line with chances created')}</td></tr>
      <tr><td>Passing (completed vs expected, per 100)</td><td colspan="2"></td><td class="${(pc ?? 0) >= 0 ? 'good' : 'bad'}">${sgn(pc)}</td><td style="text-align:left;padding-left:16px;white-space:normal">${verdict(pc, 1.5, 'Completes more passes than expected for their difficulty', 'Underperforming: completes fewer passes than expected', 'About as accurate as expected')}</td></tr>
    </tbody></table>
    ${fd ? `<h2>Gap to the first team</h2><p>Compared with the Quakes first-team ${p.pos}s (${fd.ft.players.map(f => esc(f.name)).join(', ')}), MLS ${D.meta.season}:</p>
      <table><thead><tr><th>Stat</th><th>${esc(last)}</th><th>First-team avg</th><th>Gap</th></tr></thead><tbody>${keys.map(k => { const d = m[k].v != null && fd.ft.avg[k] != null ? m[k].v - fd.ft.avg[k] : null; return `<tr><td>${esc(D.metrics[k])}</td><td>${fm(k, m[k].v)}</td><td>${fm(k, fd.ft.avg[k])}</td><td class="${d == null ? '' : d >= 0 ? 'good' : 'bad'}">${d == null ? '–' : sgm(k, d)}</td></tr>`; }).join('')}</tbody></table>
      <p class="fine">MLS is a harder league, so a NEXT Pro number equal to the first-team average is a strong sign.</p>` : ''}
    <h2>Recent form (last ${ms.length})</h2>
    <p>${ms.length ? `${ms.reduce((a, x) => a + x.goals, 0)} goals and ${ms.reduce((a, x) => a + x.ast, 0)} assists in ${mmin.toLocaleString()} minutes, xG ${f2(ms.reduce((a, x) => a + x.xg, 0))}, goals added per 90 of ${mmin ? sgn(mgp / mmin * 90) : '–'} (season ${sgn(m.g_total.v)}). Results: ${ms.map(x => x.res).join(' ')}.` : 'No 2026 matches.'}</p>
    <h2>Development priorities</h2>
    ${prio.length ? `<ol>${prio.slice(0, 4).map(x => `<li>${x}</li>`).join('')}</ol>` : '<p>Keep doing what he is doing and earn MLS minutes.</p>'}
    <p class="fine" style="margin-top:22px">Data: American Soccer Analysis public API (MLS NEXT Pro and MLS, ${D.meta.season}). Built ${esc(D.meta.built)}. Models: logistic regression readiness model (AUC ${D.model.auc} on unseen seasons). Public stats cannot see tactics, coaching instructions, injuries or attitude, so treat this as a starting point for a conversation with coaches.</p>
  </article>`;
  $('printBtn').onclick = () => print();
}

function compare(p, el) {
  const m = p.metrics;
  const others = players.filter(x => x.id !== p.id && x.pos !== 'GK').sort((a, b) => a.name.localeCompare(b.name));
  const o = byId[cmpWith];
  const keys = Object.keys(D.metrics);
  el.innerHTML = `<div class="grid g2">
    <div class="panel"><div class="ph"><h3>Player vs Quakes II and league ${p.pos}s</h3></div>${lowMin(p)}
      <div class="legend" style="margin-bottom:8px"><span style="--c:#3b9bff">${esc(p.name)}</span><span style="--c:#f2b134">Quakes II ${p.pos} avg</span><span style="--c:#8a99ab">League ${p.pos} avg</span></div>
      <div class="tw"><table><thead><tr><th>Metric</th><th>Player</th><th>Quakes II ${p.pos}</th><th>League ${p.pos}</th><th>vs league</th></tr></thead><tbody>
      ${keys.map(k => { const d = m[k].v != null && m[k].lg != null ? m[k].v - m[k].lg : null; return `<tr><td>${esc(D.metrics[k])}</td><td><b>${f2(m[k].v)}</b></td><td>${f2(m[k].tm)}</td><td>${f2(m[k].lg)}</td><td class="${d == null ? '' : d >= 0 ? 'good' : 'bad'}">${d == null ? '–' : sgn(d)}</td></tr>`; }).join('')}
      </tbody></table></div><p class="note">Per 90 minutes except pass %, passing over expected (per 100 passes) and touch share. Averages use players with 450+ minutes.</p></div>
    <div class="panel"><div class="ph"><h3>Head to head</h3><select id="cmpSel"><option value="">Choose a teammate</option>${others.map(x => `<option value="${esc(x.id)}" ${x.id === cmpWith ? 'selected' : ''}>${esc(x.name)} (${x.pos})</option>`).join('')}</select></div>
      ${radar([{name: p.name, c: '#3b9bff', vals: RADAR.map(k => m[k].pct)}].concat(o ? [{name: o.name, c: '#f2b134', vals: RADAR.map(k => o.metrics[k].pct)}] : []), RADAR.map(k => SHORT[k]))}
      ${o ? `<div class="legend" style="justify-content:center;margin-top:8px"><span style="--c:#3b9bff">${esc(p.name)} (vs ${p.pos}s)</span><span style="--c:#f2b134">${esc(o.name)} (vs ${o.pos}s)</span></div>` : '<p class="note" style="text-align:center">Pick a teammate to overlay his profile.</p>'}</div>
  </div>`;
  $('cmpSel').onchange = e => { cmpWith = e.target.value; compare(p, el); };
}

function form(p, el) {
  const all = p.matches.filter(x => x.season === D.meta.season);
  const ms = formN === 'all' ? all : all.slice(-formN);
  const sum = k => ms.reduce((a, x) => a + (x[k] || 0), 0);
  const mins = sum('min');
  const gpv = ms.map(x => x.gp ?? 0), ext = Math.max(.05, ...gpv.map(Math.abs));
  el.innerHTML = `<div class="panel"><div class="ph"><h3>Recent form</h3><div class="seg" id="formSeg">${[5, 20, 'all'].map(n => `<button data-n="${n}" class="${formN == n ? 'on' : ''}">${n === 'all' ? 'Season' : 'Last ' + n}</button>`).join('')}</div></div>
    ${ms.length ? `<div class="kpis" style="margin-bottom:14px">
      <div class="kpi"><div class="l">Matches</div><div class="v">${ms.length}</div><div class="s">${mins.toLocaleString()} minutes</div></div>
      <div class="kpi"><div class="l">Goals + assists</div><div class="v">${sum('goals')} + ${sum('ast')}</div><div class="s">xG ${f2(sum('xg'))} · xA ${f2(sum('xa'))}</div></div>
      <div class="kpi"><div class="l">Goals added per 90</div><div class="v ${sum('gp') >= 0 ? 'good' : 'bad'}">${mins ? sgn(sum('gp') / mins * 90) : '–'}</div><div class="s">Season ${sgn(p.metrics.g_total.v)}</div></div>
      <div class="kpi"><div class="l">Shots</div><div class="v">${sum('shots')}</div><div class="s">${sum('sot')} on target · ${sum('kp')} key passes</div></div></div>
    <div id="formBars"></div>
    <div class="tw" style="margin-top:12px"><table><thead><tr><th>Date</th><th style="text-align:left">Opponent</th><th>Result</th><th>Min</th><th>G</th><th>A</th><th>xG</th><th>xA</th><th>Shots</th><th>Pass %</th><th>g+</th></tr></thead><tbody>
      ${ms.slice().reverse().map(x => `<tr><td>${esc(x.date)}</td><td style="text-align:left">${x.home ? 'vs' : '@'} ${esc(x.opp)}</td><td><span class="res ${x.res}" style="width:22px;height:22px;font-size:12px">${x.res}</span> ${esc(x.score)}</td><td>${x.min}</td><td>${x.goals}</td><td>${x.ast}</td><td>${f2(x.xg)}</td><td>${f2(x.xa)}</td><td>${x.shots}</td><td>${x.passpct == null ? '–' : x.passpct}</td><td class="${(x.gp ?? 0) >= 0 ? 'good' : 'bad'}">${sgn(x.gp)}</td></tr>`).join('')}
    </tbody></table></div>` : '<div class="empty">No 2026 matches for Quakes II.</div>'}</div>`;
  document.querySelectorAll('#formSeg button').forEach(b => b.onclick = () => { formN = b.dataset.n === 'all' ? 'all' : +b.dataset.n; form(p, el); });
  const fb = $('formBars'); if (!fb) return;
  const draw = () => {
    const W = fb.clientWidth || 600, H = 200, mid = 96, bw = Math.min(46, (W - 20) / ms.length - 6);
    let g = `<line x1="0" x2="${W}" y1="${mid}" y2="${mid}" stroke="#3a4a5e"/>`;
    ms.forEach((x, i) => {
      const v = x.gp ?? 0, h = Math.abs(v) / ext * 80, cx = 10 + (i + .5) * (W - 20) / ms.length;
      g += `<rect x="${cx - bw / 2}" y="${v >= 0 ? mid - h : mid}" width="${bw}" height="${Math.max(h, 1.5)}" rx="3" fill="${v >= 0 ? '#2fbf71' : '#e0323c'}" data-tip="${esc(x.date)} ${x.home ? 'vs' : '@'} ${esc(x.opp)} (${esc(x.score)})<br>${x.min} min · g+ ${sgn(x.gp)} · ${x.goals}G ${x.ast}A · xG ${f2(x.xg)}"/>`;
      if (ms.length <= 20) g += `<text x="${cx}" y="${H - 4}" text-anchor="middle" style="font-size:11px">${esc((x.opp || '').slice(0, 3).toUpperCase())}</text>`;
    });
    fb.innerHTML = `<div class="note" style="margin-bottom:4px">Goals added per match (green above zero, red below). Hover a bar for details.</div><svg width="${W}" height="${H}">${g}</svg>`;
  };
  draw(); new ResizeObserver(draw).observe(fb);
}

function progress(p, el) {
  const ms = p.matches.filter(x => x.min >= 15);
  el.innerHTML = `<div class="panel"><div class="ph"><h3>Progress over time</h3><span class="note">Rolling 5-match average per 90, Quakes II matches 2025–26</span></div>
    <div class="legend" style="margin-bottom:8px"><span style="--c:#3b9bff">Goals added /90</span><span style="--c:#f2b134">xG + xA /90</span></div><div id="prog"></div>
    <p class="note">Each point averages the player's last five appearances of 15+ minutes. Rising lines mean his output is improving. The dashed line marks the start of the 2026 season.</p></div>
    <div class="panel" style="margin-top:14px"><div class="ph"><h3>Season by season</h3></div><div id="seasonBars"></div></div>`;
  const roll = (k, n = 5) => ms.map((_, i) => { if (i < n - 1) return null; const w = ms.slice(i - n + 1, i + 1), mn = w.reduce((a, x) => a + x.min, 0); return w.reduce((a, x) => a + (typeof k === 'function' ? k(x) : (x[k] || 0)), 0) / mn * 90; });
  const brk = ms.findIndex(x => x.season === 2026);
  lineChart($('prog'), [{name: 'g+ /90', c: '#3b9bff', vals: roll('gp')}, {name: 'xG+xA /90', c: '#f2b134', vals: roll(x => x.xg + x.xa)}], ms.map(x => x.date), {breaks: brk > 0 ? [{i: brk, label: '2026'}] : []});
  const np = p.career.filter(c => c.league === 'MLS NEXT Pro' && c.gp != null && c.min >= 200);
  const mx = Math.max(.05, ...np.map(c => Math.abs(c.gp / c.min * 90)));
  $('seasonBars').innerHTML = np.length ? divbars(np.map(c => ({label: `${c.season} · ${esc(c.team)}<small style="display:block;color:var(--mut);font-weight:400">${c.min.toLocaleString()} min</small>`, v: c.gp / c.min * 90, tip: `${c.season}: g+ ${sgn(c.gp)} total`})), mx) + '<p class="note">MLS NEXT Pro goals added per 90 by season.</p>' : '<div class="empty">No NEXT Pro seasons with 200+ minutes.</div>';
}

function shots(p, el) {
  const s = p.metrics, conv = p.shots ? p.goals / p.shots : 0, xgps = p.shots ? p.xg / p.shots : 0;
  const steps = [['Shots', p.shots, '#2a4f7c'], ['On target', p.sot, '#3b9bff'], ['Goals', p.goals, '#2fbf71']];
  const ms = p.matches.filter(x => x.season === D.meta.season && x.shots > 0);
  el.innerHTML = `<div class="grid g2">
    <div class="panel"><div class="ph"><h3>Shot funnel, ${D.meta.season}</h3></div>
      ${steps.map(([l, v, c]) => `<div class="row"><div class="n">${l}</div><div class="trk"><i style="width:${p.shots ? v / p.shots * 100 : 0}%;background:${c}"></i></div><div class="num">${v}</div></div>`).join('')}
      <div class="kpis" style="margin-top:14px">
        <div class="kpi"><div class="l">Goals vs xG</div><div class="v ${p.goals - p.xg >= 0 ? 'good' : 'bad'}">${sgn(p.goals - p.xg)}</div><div class="s">${p.goals} goals from ${f2(p.xg)} xG</div></div>
        <div class="kpi"><div class="l">xG per shot</div><div class="v">${xgps.toFixed(2)}</div><div class="s">Shot quality</div></div>
        <div class="kpi"><div class="l">Conversion</div><div class="v">${(conv * 100).toFixed(0)}%</div><div class="s">Goals per shot</div></div>
        <div class="kpi"><div class="l">Shots per 90</div><div class="v">${f2(s.shots.v)}</div><div class="s"><span class="${pcls(s.shots.pct)}">${s.shots.pct ?? '–'}th</span> pct among ${p.pos}s</div></div></div></div>
    <div class="panel"><div class="ph"><h3>Shots by match</h3></div>
      ${ms.length ? ms.map(x => `<div class="row"><div class="n">${esc(x.date.slice(5))} ${x.home ? 'vs' : '@'} ${esc(x.opp)}</div><div class="trk" data-tip="${x.shots} shots · ${x.sot} on target · xG ${f2(x.xg)} · ${x.goals} goals"><i style="width:${x.shots / Math.max(...ms.map(y => y.shots)) * 100}%;background:#2a4f7c"></i><i style="width:${x.sot / Math.max(...ms.map(y => y.shots)) * 100}%;background:#3b9bff"></i></div><div class="num">${x.goals ? x.goals + ' G' : f2(x.xg)}</div></div>`).join('') : '<div class="empty">No shots this season.</div>'}
      <p class="note">Dark bar = shots, bright = on target, right column = goals or xG. Shot locations aren't in the public data. With club event data, this panel becomes a pitch shot map.</p></div>
  </div>`;
}

function career(p, el) {
  const rows = p.career.slice().reverse();
  const tot = k => p.career.reduce((a, c) => a + (c[k] || 0), 0);
  el.innerHTML = `<div class="panel"><div class="ph"><h3>Career stats</h3><span class="note">MLS NEXT Pro and MLS, 2022–2026</span></div><div class="tw"><table><thead><tr><th>Season</th><th style="text-align:left">League</th><th style="text-align:left">Team</th><th>Min</th><th>G</th><th>A</th><th>xG</th><th>xA</th><th>g+</th></tr></thead><tbody>
    ${rows.map(c => `<tr><td>${c.season}</td><td style="text-align:left">${esc(c.league)}</td><td style="text-align:left">${esc(c.team)}</td><td>${c.min.toLocaleString()}</td><td>${c.goals}</td><td>${c.assists}</td><td>${f2(c.xg)}</td><td>${f2(c.xa)}</td><td class="${c.gp == null ? '' : c.gp >= 0 ? 'good' : 'bad'}">${c.gp == null ? '–' : sgn(c.gp)}</td></tr>`).join('')}
    <tr class="me"><td>Total</td><td></td><td></td><td>${tot('min').toLocaleString()}</td><td>${tot('goals')}</td><td>${tot('assists')}</td><td>${f2(tot('xg'))}</td><td>${f2(tot('xa'))}</td><td></td></tr>
    </tbody></table></div><p class="note">g+ shown for NEXT Pro seasons only.</p></div>`;
}

// ---------- boot
renderTeam();
current = (location.hash.match(/^#player-(.+)$/) || [])[1] || players[0].id;
renderList(); renderProfile();
if (location.hash.startsWith('#player-') || location.hash === '#roster') show('roster');
}

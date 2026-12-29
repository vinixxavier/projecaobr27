// Projeção | Brasileirão 2027 do Galo — servidor
// Node + Express. Tudo fica num JSON em DATA_DIR (use um Volume no Railway).
// O site é aberto (sem senha). Só as configurações pedem a senha de admin (variável ADMIN_PASSWORD).
// As projeções ficam no navegador de cada PC; o servidor guarda o que é igual para todos.
const DEFAULT_INTRO = `# Como usar o site
Bem-vindos! Leiam antes de começar a live.

## Projeção
- Cada linha é um adversário: à esquerda o jogo do 1º turno, à direita o do 2º turno.
- Clique no botão do jogo para alternar entre **V**, **E**, **D** e **–** (sem projeção). No teclado: V, E, D ou 1, 2, 3; 0 apaga; setas mudam de jogo.
- Os botões em cima trocam entre a projeção **Oficial do canal** e a de cada apresentador.
- Em cinza, entre os jogos, aparecem Sula, Copa do Brasil, Mineiro, Data FIFA e a pausa da Copa Feminina.

## Embaixo da câmera
- Clique em um jogo (ou use as setas ‹ ›) para ver como estaria o Galo depois daquela rodada.
- O gráfico mostra a posição em cada Brasileirão desde 2020; os números de baixo contam desde 2006.

## Acompanhamento
- Durante o ano, compara a projeção com o resultado real, em blocos de jogos.
- Os blocos podem ser de 3, 4 ou 5 jogos, por mês, por turno ou personalizados (tesoura entre os jogos).

## Sua projeção fica neste PC
- Cada PC tem as suas projeções (Oficial e de cada apresentador). O que você muda aqui não muda no PC dos outros.
- Fica salvo no navegador, sem senha. Se limpar os dados do navegador, trocar de navegador ou de PC, a projeção não vai junto.
- Por isso, de vez em quando, clique na engrenagem e em **Baixar minha projeção**. Em outro PC, use **Carregar de arquivo**.
- Resultados, datas e escudos são iguais para todos e só o admin muda.`;
const express = require('express');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const multer = require('multer');

const PORT = process.env.PORT || 3000;
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, 'data-store');
const STATE_FILE = path.join(DATA_DIR, 'state.json');
const UPLOAD_DIR = path.join(DATA_DIR, 'uploads');
const find = (...names) => names.map((n) => path.join(__dirname, ...n)).find((f) => fs.existsSync(f));
const SEED_FILE = find(['seed', 'state.json'], ['state.json']);
const HISTORY_FILE = find(['seed', 'history.json'], ['history.json']);

const PASSWORD = process.env.ADMIN_PASSWORD || process.env.SITE_PASSWORD || '';
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.createHash('sha256').update('galo-projecao:' + PASSWORD).digest('hex');
if (!PASSWORD) console.warn('\n⚠️  ADMIN_PASSWORD não definida. O site abre normalmente, mas ninguém consegue entrar nas configurações.\n');

fs.mkdirSync(UPLOAD_DIR, { recursive: true });
if (!fs.existsSync(STATE_FILE)) {
  if (!SEED_FILE) {
    console.error('\n❌ Não encontrei o state.json. Suba ele na raiz do repositório (junto do server.js) ou em seed/state.json.\n');
    process.exit(1);
  }
  fs.copyFileSync(SEED_FILE, STATE_FILE);
  console.log('Estado inicial criado a partir do seed.');
}
if (!HISTORY_FILE) console.error('\n❌ Não encontrei o history.json (Brasileirões anteriores). Suba ele junto do server.js.\n');

let state = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'));
state.version = state.version || 1;
state.projections = state.projections || {};
state.projections.oficial = state.projections.oficial || {};
if (!state.settings.intro) state.settings.intro = { auto: true, text: DEFAULT_INTRO };
if (!state.settings.demo) state.settings.demo = { on: false, upto: 15 };
(state.settings.presenters || []).forEach((p) => { state.projections[p] = state.projections[p] || {}; });

function save() {
  state.version += 1;
  state.updatedAt = new Date().toISOString();
  const tmp = STATE_FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(state, null, 1));
  fs.renameSync(tmp, STATE_FILE);
  broadcast();
}

// ---------- SSE: todas as telas abertas se atualizam sozinhas ----------
const clients = new Set();
function broadcast() {
  const msg = `event: update\ndata: ${JSON.stringify({ version: state.version })}\n\n`;
  for (const res of clients) res.write(msg);
}
setInterval(() => { for (const res of clients) res.write(': ping\n\n'); }, 25000);

// ---------- Senha única ----------
const sign = (v) => crypto.createHmac('sha256', SESSION_SECRET).update(v).digest('hex');
function makeToken() {
  const payload = `ok.${Date.now() + 1000 * 60 * 60 * 24 * 60}`; // 60 dias
  return `${payload}.${sign(payload)}`;
}
function parseCookies(req) {
  const out = {};
  (req.headers.cookie || '').split(';').forEach((p) => {
    const i = p.indexOf('=');
    if (i > -1) out[p.slice(0, i).trim()] = decodeURIComponent(p.slice(i + 1).trim());
  });
  return out;
}
function authed(req) {
  if (!PASSWORD) return false;
  const t = parseCookies(req).gp_auth;
  if (!t) return false;
  const parts = t.split('.');
  if (parts.length !== 3) return false;
  const good = sign(`${parts[0]}.${parts[1]}`);
  if (good.length !== parts[2].length || !crypto.timingSafeEqual(Buffer.from(good), Buffer.from(parts[2]))) return false;
  return Number(parts[1]) > Date.now();
}
const requireAuth = (req, res, next) => (authed(req) ? next() : res.status(401).json({ error: 'Entre como admin na engrenagem para mudar isso.' }));
const attempts = new Map();
function tooMany(ip) {
  const now = Date.now();
  const list = (attempts.get(ip) || []).filter((t) => now - t < 60000);
  attempts.set(ip, list);
  return list.length >= 6;
}

// ---------- App ----------
const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '5mb' }));
app.use('/vendor/outfit', express.static(path.join(__dirname, 'node_modules/@fontsource/outfit'), { maxAge: '30d' }));
app.use('/vendor/barlow', express.static(path.join(__dirname, 'node_modules/@fontsource/barlow-condensed'), { maxAge: '30d' }));
app.use('/uploads', express.static(UPLOAD_DIR, { maxAge: '7d' }));

// Arquivos do site: pasta public/ ou soltos na raiz do repositório
const PUBLIC_DIR = fs.existsSync(path.join(__dirname, 'public', 'index.html')) ? path.join(__dirname, 'public') : __dirname;
const PUBLIC_FILES = ['index.html', 'app.js', 'styles.css', 'calc.js'];
const missing = PUBLIC_FILES.filter((f) => !fs.existsSync(path.join(PUBLIC_DIR, f)));
if (missing.length) console.error('\n❌ Faltam arquivos do site: ' + missing.join(', ') + '.\n');
app.get('/', (req, res) => res.sendFile(path.join(PUBLIC_DIR, 'index.html')));
app.get('/:file', (req, res, next) => (PUBLIC_FILES.includes(req.params.file) ? res.sendFile(path.join(PUBLIC_DIR, req.params.file)) : next()));

app.get('/api/me', (req, res) => res.json({ admin: authed(req), configured: !!PASSWORD }));
app.post('/api/login', (req, res) => {
  if (!PASSWORD) return res.status(503).json({ error: 'Configure a variável ADMIN_PASSWORD no servidor.' });
  if (tooMany(req.ip)) return res.status(429).json({ error: 'Muitas tentativas. Espere 1 minuto.' });
  const a = crypto.createHash('sha256').update(String((req.body && req.body.password) || '')).digest();
  const b = crypto.createHash('sha256').update(PASSWORD).digest();
  if (!crypto.timingSafeEqual(a, b)) { attempts.get(req.ip).push(Date.now()); return res.status(401).json({ error: 'Senha incorreta.' }); }
  res.cookie('gp_auth', makeToken(), { httpOnly: true, sameSite: 'lax', secure: req.secure, maxAge: 1000 * 60 * 60 * 24 * 60 });
  res.json({ ok: true });
});
app.post('/api/logout', (req, res) => { res.clearCookie('gp_auth'); res.json({ ok: true }); });

app.get('/api/state', (req, res) => { res.set('Cache-Control', 'no-store'); res.json(state); });
app.get('/api/history', (req, res) => {
  if (!HISTORY_FILE) return res.status(404).json({ error: 'history.json não encontrado' });
  res.set('Cache-Control', 'private, max-age=3600');
  res.sendFile(HISTORY_FILE);
});
app.get('/api/events', (req, res) => {
  res.set({ 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
  res.flushHeaders();
  res.write(`event: hello\ndata: ${JSON.stringify({ version: state.version })}\n\n`);
  clients.add(res);
  req.on('close', () => clients.delete(res));
});

const str = (v, max = 80) => (v === undefined || v === null ? '' : String(v).trim().slice(0, max));
const VALS = ['V', 'E', 'D'];
const roundOf = (n) => state.rounds.find((r) => r.n === Number(n));

// Um clique no botão V/E/D/– de um jogo (salva só aquele jogo, sem atropelar os outros)
app.put('/api/projections/:who/:round', requireAuth, (req, res) => {
  const who = req.params.who;
  if (!state.projections[who]) return res.status(404).json({ error: 'Projeção não encontrada' });
  if (!roundOf(req.params.round)) return res.status(404).json({ error: 'Rodada não encontrada' });
  const v = req.body && req.body.value;
  if (VALS.includes(v)) state.projections[who][req.params.round] = v;
  else delete state.projections[who][req.params.round];
  save();
  res.json({ ok: true, version: state.version });
});
// Copiar uma projeção inteira para outra (ex.: começar a individual a partir da oficial) ou limpar
app.post('/api/projections/:who/copy', requireAuth, (req, res) => {
  const who = req.params.who, from = req.body && req.body.from;
  if (!state.projections[who]) return res.status(404).json({ error: 'Projeção não encontrada' });
  state.projections[who] = from && state.projections[from] ? { ...state.projections[from] } : {};
  save();
  res.json({ ok: true });
});

// Rodadas: data, mando, adversário, resultado real
app.put('/api/rounds/:n', requireAuth, (req, res) => {
  const r = roundOf(req.params.n);
  if (!r) return res.status(404).json({ error: 'Rodada não encontrada' });
  const b = req.body || {};
  if (b.opp !== undefined && state.teams.some((t) => t.id === b.opp)) r.opp = b.opp;
  if (b.home !== undefined) r.home = !!b.home;
  if (Array.isArray(b.dates)) r.dates = b.dates.filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)).slice(0, 4).sort();
  if (b.time !== undefined) r.time = str(b.time, 5);
  if (b.venue !== undefined) r.venue = str(b.venue, 80);
  if (b.real !== undefined) {
    const g = b.real && Number.isInteger(+b.real.gf) && Number.isInteger(+b.real.ga) && b.real.gf !== '' && b.real.ga !== '';
    r.real = g ? { gf: Math.max(0, Math.min(30, +b.real.gf)), ga: Math.max(0, Math.min(30, +b.real.ga)) } : null;
  }
  if (r.dates.length) {
    const days = r.dates.map((d) => new Date(d + 'T12:00:00Z').getUTCDay());
    r.week = days.some((x) => x === 0 || x === 6) ? 'fds' : 'meio';
  }
  save();
  res.json({ ok: true });
});

// Datas de outras competições (Mineiro, Copa do Brasil, Sula, Data Fifa, pausas...)
const KINDS = ['MIN', 'CDB', 'SUL', 'FIFA', 'PAUSA', 'OUTRO'];
const cleanEvent = (e, id) => ({
  id, kind: KINDS.includes(e.kind) ? e.kind : 'OUTRO', label: str(e.label, 80) || 'Evento',
  start: /^\d{4}-\d{2}-\d{2}$/.test(e.start) ? e.start : '2027-01-01',
  end: /^\d{4}-\d{2}-\d{2}$/.test(e.end || '') ? e.end : null,
});
app.post('/api/events-cal', requireAuth, (req, res) => {
  const e = cleanEvent(req.body || {}, 'e' + crypto.randomBytes(4).toString('hex'));
  state.events.push(e); save(); res.json({ ok: true, id: e.id });
});
app.put('/api/events-cal/:id', requireAuth, (req, res) => {
  const i = state.events.findIndex((e) => e.id === req.params.id);
  if (i < 0) return res.status(404).json({ error: 'Evento não encontrado' });
  state.events[i] = cleanEvent({ ...state.events[i], ...(req.body || {}) }, state.events[i].id); save(); res.json({ ok: true });
});
app.delete('/api/events-cal/:id', requireAuth, (req, res) => {
  state.events = state.events.filter((e) => e.id !== req.params.id); save(); res.json({ ok: true });
});

// Times e escudos
app.put('/api/teams/:id', requireAuth, (req, res) => {
  const t = state.teams.find((x) => x.id === req.params.id);
  if (!t) return res.status(404).json({ error: 'Time não encontrado' });
  const b = req.body || {};
  if (b.name !== undefined) t.name = str(b.name, 40) || t.name;
  if (b.short !== undefined) t.short = str(b.short, 4).toUpperCase() || t.short;
  if (/^#[0-9a-f]{6}$/i.test(b.color || '')) t.color = b.color;
  save(); res.json({ ok: true });
});
const upload = multer({
  storage: multer.diskStorage({
    destination: UPLOAD_DIR,
    filename: (req, file, cb) => cb(null, `${req.params.id}-${Date.now()}${{ 'image/svg+xml': '.svg', 'image/webp': '.webp', 'image/jpeg': '.jpg' }[file.mimetype] || '.png'}`),
  }),
  limits: { fileSize: 3 * 1024 * 1024 },
  fileFilter: (req, file, cb) => cb(null, /image\/(png|webp|svg\+xml|jpeg)/.test(file.mimetype)),
});
app.post('/api/teams/:id/crest', requireAuth, upload.single('crest'), (req, res) => {
  const t = state.teams.find((x) => x.id === req.params.id);
  if (!t || !req.file) return res.status(400).json({ error: 'Envie uma imagem PNG.' });
  if (t.crest && t.crest.startsWith('/uploads/')) fs.rm(path.join(UPLOAD_DIR, path.basename(t.crest)), () => {});
  t.crest = `/uploads/${req.file.filename}`;
  save(); res.json({ ok: true, crest: t.crest });
});
// Escudo arrastado de outro site: o servidor baixa a imagem do endereço
app.post('/api/teams/:id/crest-url', requireAuth, async (req, res) => {
  const t = state.teams.find((x) => x.id === req.params.id);
  const url = String((req.body && req.body.url) || '');
  if (!t || !/^https?:\/\//i.test(url)) return res.status(400).json({ error: 'Endereço de imagem inválido.' });
  try {
    const ctl = new AbortController(); const timer = setTimeout(() => ctl.abort(), 10000);
    const r = await fetch(url, { signal: ctl.signal, headers: { 'User-Agent': 'Mozilla/5.0' } });
    clearTimeout(timer);
    const type = r.headers.get('content-type') || '';
    if (!r.ok || !/image\/(png|webp|svg\+xml|jpeg|gif)/.test(type)) return res.status(400).json({ error: 'Esse endereço não é uma imagem (PNG, WEBP, SVG ou JPG).' });
    const buf = Buffer.from(await r.arrayBuffer());
    if (buf.length > 3 * 1024 * 1024) return res.status(400).json({ error: 'Imagem grande demais (máx. 3 MB).' });
    const ext = type.includes('svg') ? 'svg' : type.includes('webp') ? 'webp' : type.includes('jpeg') ? 'jpg' : type.includes('gif') ? 'gif' : 'png';
    const name = `${t.id}-${Date.now()}.${ext}`;
    fs.writeFileSync(path.join(UPLOAD_DIR, name), buf);
    if (t.crest && t.crest.startsWith('/uploads/')) fs.rm(path.join(UPLOAD_DIR, path.basename(t.crest)), () => {});
    t.crest = `/uploads/${name}`;
    save(); res.json({ ok: true, crest: t.crest });
  } catch (e) { res.status(400).json({ error: 'Não consegui baixar essa imagem. Salve no computador e arraste o arquivo.' }); }
});
app.delete('/api/teams/:id/crest', requireAuth, (req, res) => {
  const t = state.teams.find((x) => x.id === req.params.id);
  if (!t) return res.status(404).json({ error: 'Time não encontrado' });
  if (t.crest && t.crest.startsWith('/uploads/')) fs.rm(path.join(UPLOAD_DIR, path.basename(t.crest)), () => {});
  t.crest = null; save(); res.json({ ok: true });
});

// Configurações: apresentadores, blocos, anos de comparação, título, tipos de data no calendário
app.put('/api/settings', requireAuth, (req, res) => {
  const b = req.body || {}, s = state.settings;
  if (b.title !== undefined) s.title = str(b.title, 80) || s.title;
  if (Array.isArray(b.presenters)) {
    const list = [...new Set(b.presenters.map((p) => str(p, 24)).filter((p) => p && p !== 'oficial'))].slice(0, 12);
    // renomear: { renames: {antigo: novo} } mantém a projeção de quem mudou de nome
    const ren = b.renames || {};
    for (const [from, to] of Object.entries(ren)) {
      if (state.projections[from] && to && !state.projections[to]) { state.projections[to] = state.projections[from]; delete state.projections[from]; }
    }
    list.forEach((p) => { state.projections[p] = state.projections[p] || {}; });
    // quem saiu da lista tem a projeção guardada (não apaga), só some da tela
    s.presenters = list;
  }
  if (b.blocks) {
    const mode = ['size', 'custom', 'month', 'turno'].includes(b.blocks.mode) ? b.blocks.mode : 'size';
    const size = Math.max(2, Math.min(19, parseInt(b.blocks.size, 10) || 5));
    const custom = (Array.isArray(b.blocks.custom) ? b.blocks.custom : [])
      .map((x) => ({ from: Math.max(1, Math.min(38, +x.from || 1)), to: Math.max(1, Math.min(38, +x.to || 1)), label: str(x.label, 40) }))
      .filter((x) => x.to >= x.from).slice(0, 38);
    s.blocks = { mode, size, custom };
  }
  if (b.history) {
    const from = Math.max(2006, Math.min(2026, +b.history.from || 2006)), to = Math.max(from, Math.min(2026, +b.history.to || 2026));
    s.history = { from, to };
  }
  if (b.intro) {
    s.intro = { text: typeof b.intro.text === 'string' ? b.intro.text.slice(0, 8000) : (s.intro || {}).text || '', auto: !!b.intro.auto };
  }
  if (b.demo) s.demo = { on: !!b.demo.on, upto: Math.max(1, Math.min(38, parseInt(b.demo.upto, 10) || 15)) };
  if (b.eventKinds) KINDS.forEach((k) => { if (typeof b.eventKinds[k] === 'boolean') s.eventKinds[k] = b.eventKinds[k]; });
  save(); res.json({ ok: true });
});

app.get('/api/export', requireAuth, (req, res) => {
  res.set('Content-Disposition', `attachment; filename="projecao-galo-${new Date().toISOString().slice(0, 10)}.json"`);
  res.json(state);
});
app.post('/api/import', requireAuth, (req, res) => {
  const b = req.body;
  if (!b || !Array.isArray(b.rounds) || !Array.isArray(b.teams) || !b.settings) return res.status(400).json({ error: 'Arquivo inválido.' });
  const version = state.version;
  state = b; state.version = version; state.projections = state.projections || { oficial: {} };
  save(); res.json({ ok: true });
});

app.listen(PORT, () => console.log(`Projeção do Galo rodando em http://localhost:${PORT}`));

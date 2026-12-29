# Projeção | Brasileirão 2027 do Galo

Site para a live do canal: projetar V/E/D nas 38 rodadas, comparar com Brasileirões anteriores e acompanhar a realidade ao longo do ano.

## Como subir (GitHub + Railway)

1. Crie um repositório novo no GitHub e suba **todos os arquivos do zip soltos na raiz** (sem pastas).
2. No Railway: New Project → Deploy from GitHub → escolha o repositório.
3. Em **Variables**, crie:
   - `ADMIN_PASSWORD` = senha de admin (só para a engrenagem: resultados, datas, escudos). O site em si abre sem senha. Se você já tinha `SITE_PASSWORD`, ela continua valendo como senha de admin.
   - `DATA_DIR` = `/data`
4. Em **Settings → Volumes**, crie um volume montado em `/data` (é onde ficam as projeções, resultados e escudos).
5. Em **Settings → Networking**, gere um domínio.

## Arquivos

- `server.js` — servidor (Node 18+)
- `state.json` — dados iniciais: 38 rodadas do Galo, times, datas de Mineiro, Copa do Brasil, Sula, Datas Fifa e pausa da Copa Feminina
- `history.json` — Brasileirões de 2006 a 2026, tabela rodada a rodada (para as curiosidades)
- `index.html`, `app.js`, `calc.js`, `styles.css` — o site

## Atalhos na tela de projeção

- Clique no botão do jogo: alterna V → E → D → –
- Clique na linha do jogo: mostra as curiosidades daquela rodada embaixo da câmera
- Teclado: setas mudam a rodada; `V`, `E`, `D` (ou `1`, `2`, `3`) marcam e passam para a próxima; `0` ou `Backspace` limpa

## Projeções por PC
As projeções (Oficial e de cada apresentador) e os blocos do Acompanhamento ficam no navegador de cada PC.
Na engrenagem, "Baixar minha projeção" gera um arquivo; em outro PC (ou depois de limpar o navegador), "Carregar de arquivo" traz de volta.
Na primeira vez que um PC abre o site, ele começa com as projeções que estavam salvas no servidor antes dessa mudança.

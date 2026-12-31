import { analisar, chanceDeSair, estadoEm, fileirasDe, nomeDosLugares, regioesDisputadas, serieDeVagas, trechos, vendidoEm } from './analise.js';
import { criarAvisos, criarVigilia, liberarSom } from './avisos.js';
import { criarBanco } from './banco.js';
import * as ingresso from './ingresso.js';
import { criarVigia } from './vigia.js';

const MIN = 60_000, $ = s => document.querySelector(s), app = $('#app');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const hora = t => new Date(t).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
const dia = t => new Date(t).toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit' });
const quando = t => `${new Date(t).toDateString() === new Date().toDateString() ? 'hoje' : dia(t)} às ${hora(t)}`;
const { posterSeguro } = ingresso;

let h = null;                 // histórico aberto
let T = null;                 // instante revisto; null = agora
let camada = 'vagas', partes = [], tocando = null;

let bloqueado = false;        // o monitor já está aberto em outra aba

const avisos = criarAvisos(texto => { $('#aviso span').textContent = texto; $('#aviso').hidden = false; });
const banco = criarBanco(localStorage);
const vigia = criarVigia({ banco, site: ingresso, avisar: avisos.avisar, manterAcordado: criarVigilia(), aoMudar: atualizar });
const abrirHistorico = id => { const m = banco.historico(id); return m && { ...m, ativo: vigia.ativo(id), falha: vigia.falha(id) }; };
const iniciar = link => { if (bloqueado) throw new Error('O monitor já está aberto em outra aba. Use aquela.'); return vigia.iniciar(link); };
const fim = () => h.sessao.inicio;
const agora = () => Date.now() >= fim() ? fim() : h.leituras.at(-1);
const instante = () => T ?? agora();
const analise = (t = instante(), alvo = true) => analisar(h, { t, fim: fim(), grupo: h.config.grupo, area: alvo ? h.config.area : null });

/** Veste a página com o cartaz do filme. Só troca as cores depois que a imagem carrega; se ela falhar, fica a paleta padrão. */
let cartaz = null;
/** Desenha no .tom a cor média do cartaz, reduzindo pela metade até um pixel. Sobre cinza, fica só o tom, sem a claridade. */
function tingir(imagem) {
  const tom = $('.tom'), rascunho = document.createElement('canvas'), r = rascunho.getContext('2d');
  rascunho.width = rascunho.height = 256;
  r.imageSmoothingQuality = 'high'; r.globalCompositeOperation = 'copy';
  r.drawImage(imagem, 0, 0, 256, 256);
  for (let n = 256; n > 1; n /= 2) r.drawImage(rascunho, 0, 0, n, n, 0, 0, n / 2, n / 2);
  tom.width = tom.height = 1;
  const p = tom.getContext('2d');
  p.fillStyle = '#808080'; p.fillRect(0, 0, 1, 1);
  p.globalCompositeOperation = 'color'; p.drawImage(rascunho, 0, 0, 1, 1, 0, 0, 1, 1);
}
function vestir(url) {
  if (url === cartaz) return;
  cartaz = url;
  document.body.classList.remove('com-cartaz'); document.body.style.removeProperty('--poster');
  if (!url) return;
  const imagem = new Image();
  imagem.onload = () => { if (cartaz === url) { tingir(imagem); document.body.style.setProperty('--poster', `url("${url}")`); document.body.classList.add('com-cartaz'); } };
  imagem.src = url;
}

/* ---------- início ---------- */
/** Três fileiras vistas de trás, maiores e mais escuras perto de quem olha; a luz da tela pega só no topo dos encostos. */
function poltronas() {
  const fileira = (y, l, alt, cor, brilho, desvio) => {
    const vao = l * .13, n = Math.ceil(1700 / (l + vao)) + 1, r = l * .3; let s = '';
    for (let i = 0; i < n; i++) {
      const x = 800 + (i - n / 2 + desvio) * (l + vao), topo = `M${x} ${y + alt}V${y + r}Q${x} ${y} ${x + r} ${y}H${x + l - r}Q${x + l} ${y} ${x + l} ${y + r}V${y + alt}`;
      s += `<path d="${topo}Z" fill="${cor}"/><path d="${topo}" fill="none" stroke="url(#luz-tela)" stroke-width="2.5" opacity="${brilho}"/><rect x="${x + l}" y="${y + alt * .5}" width="${vao}" height="${alt}" rx="3" fill="#16070b"/>`;
    }
    return s;
  };
  return `<svg class="poltronas" viewBox="0 0 1600 200" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><defs><radialGradient id="luz-tela" gradientUnits="userSpaceOnUse" cx="800" cy="0" r="760"><stop stop-color="#ffdcaa"/><stop offset=".55" stop-color="#d9694f" stop-opacity=".7"/><stop offset="1" stop-color="#7a1a2a" stop-opacity=".15"/></radialGradient><linearGradient id="chao" x2="0" y2="1"><stop stop-color="#0e0709" stop-opacity="0"/><stop offset="1" stop-color="#0e0709"/></linearGradient></defs>${fileira(8, 54, 80, '#741729', .9, 0)}${fileira(56, 74, 90, '#531020', .6, .5)}${fileira(112, 100, 100, '#330a14', .38, 0)}<rect y="120" width="1600" height="80" fill="url(#chao)"/></svg>`;
}

const INGRESSO = '<a href="https://www.ingresso.com/" target="_blank" rel="noopener">ingresso.com</a>';
let estreia = true; // as cortinas só abrem na primeira vez
function telaInicial() {
  const lista = banco.listar();
  vestir(null);
  document.body.classList.add('entrada');
  document.title = 'Monitor de sessões';
  app.innerHTML = `<div class="inicio"><div class="palco ${estreia ? 'abrindo' : ''} ${lista.length ? '' : 'vazio'}">
    <section class="telao"><h1>Qual sessão?</h1><p>Cole o link da página de assentos do ${INGRESSO}.</p>
     <form><input name="link" aria-label="Link da sessão" placeholder="https://checkout.ingresso.com/assentos?sessionId=…" autocomplete="off" required ${matchMedia('(pointer:coarse)').matches ? '' : 'autofocus'}><button class="botao cheio">Monitorar</button></form><p class="erro" role="alert"></p>
     <details class="ajuda" ${lista.length ? '' : 'open'}><summary>Como conseguir o link</summary><ol>
      <li>Abra o ${INGRESSO} e escolha o filme.</li><li>Escolha o dia e clique no horário, no cinema que você quer.</li><li>Quando aparecer o mapa de assentos, copie o endereço do navegador e cole aqui.</li></ol>
      <p>Não precisa entrar na sua conta nem escolher assento.</p></details></section>
    <div class="cortina"></div><div class="cortina direita"></div><div class="sanefa"></div>${poltronas()}</div>
   ${lista.length ? `<section class="ingressos"><h2>Suas sessões</h2><ul class="lista">${lista.map(m => `<li>${posterSeguro(m.sessao.poster) ? `<img src="${esc(m.sessao.poster)}" alt="">` : '<span></span>'}<a href="#${esc(m.id)}"><b>${esc(m.sessao.filme)}</b><span class="suave menor">${esc(m.sessao.cinema)}, ${esc(m.sessao.sala)}<br>${quando(m.sessao.inicio)}</span></a><div class="canhoto"><span class="${vigia.ativo(m.id) ? 'ativo' : ''}">${vigia.ativo(m.id) ? 'Monitorando' : 'Parado'}</span><button class="texto" data-apagar="${esc(m.id)}">Apagar</button></div></li>`).join('')}</ul></section>` : ''}</div>`;
  estreia = false;
  $('form').onsubmit = async e => {
    e.preventDefault();
    const b = $('form button'); b.disabled = true; b.textContent = 'Abrindo…'; $('.erro').textContent = '';
    try { location.hash = await iniciar(e.target.link.value); }
    catch (x) { $('.erro').textContent = x.message; if (x.link) $('.ajuda').open = true; b.disabled = false; b.textContent = 'Monitorar'; }
  };
}

/* ---------- sessão ---------- */
const icone = c => `<svg viewBox="-12 -12 24 24" aria-hidden="true">${c}</svg>`;
const iVaga = f => icone(`<rect x="-9" y="-9" width="18" height="18" rx="5" fill="${f}"/>`), iOcupado = f => icone(`<circle r="6" fill="${f}"/>`);
function legenda() {
  const v = { vagas: `<span>${iVaga('var(--vaga)')}Vaga</span><span>${iOcupado('var(--ocupado)')}Ocupado</span>`,
    disputa: `<span>${iVaga('var(--h0)')}Pouca procura</span><span>${iVaga('var(--h2)')}</span><span>${iVaga('var(--h3)')}Muita procura</span><span>${iOcupado('var(--suave)')}Ocupado</span>`,
    chance: `<span>${iVaga('var(--h1)')}Baixa</span><span>${iVaga('var(--h2)')}Média</span><span>${iVaga('var(--h3)')}Alta</span><span>${iOcupado('var(--ocupado)')}Ocupado</span>` }[camada];
  return `${v}<span>${icone('<path d="M-8 0a8 8 0 0 1 16 0z" fill="var(--suave)"/><circle r="8" fill="none" stroke="var(--suave)" stroke-width="2"/>')}Reservado</span><span>${icone('<rect x="-8" y="-8" width="16" height="16" rx="5" fill="none" stroke="var(--suave)" stroke-width="2"/>')}Especial</span><span>${icone('<rect x="-9" y="-9" width="18" height="18" rx="6" fill="none" stroke="var(--tinta)" stroke-width="2.6"/>')}Melhor opção</span>`;
}
function mensagem(a) {
  if (T !== null) return [`Às ${hora(T)}`, `${a.vagas} vagas${a.temRitmo ? `, saindo ${a.porHora} por hora` : ''}.`];
  if (!h.ativo && Date.now() < fim()) return ['Monitoramento parado', `${h.motivo ?? 'Ele está em outra aba.'} A última leitura foi às ${hora(h.leituras.at(-1))}, com ${a.vagas} vagas.`];
  const ultima = h.leituras.at(-1);
  if (Date.now() >= fim() && fim() - ultima > 5 * MIN) return [a.orientacao.titulo, `A última leitura foi às ${hora(ultima)}, com ${a.vagas} vagas. Depois disso a aba foi fechada, o computador dormiu ou o site parou de responder.`];
  return [a.orientacao.titulo, a.orientacao.motivo];
}
const faixa = p => !p ? 'sem dados' : !p.max ? 'lotada' : p.min === p.max ? `${p.min}` : `${p.min} a ${p.max}`;

const campos = {
  titulo: a => esc(mensagem(a)[0]), motivo: a => esc(mensagem(a)[1]),
  vagas: a => a.vagas, total: a => `vagas ${T === null && h.ativo ? 'agora' : `às ${hora(instante())}`}${h.config.area ? ' na sua área' : ''}, de ${a.total}`,
  ritmo: a => a.temRitmo ? `${a.porHora} por hora` : 'sem dados', previsao: a => T === null && !h.ativo ? 'sem previsão' : faixa(a.previsao),
  confianca: a => `vagas previstas no início${a.previsao && (h.ativo || T !== null) ? `, confiança ${a.previsao.confianca}` : ''}`,
  especiais: a => `${a.especiaisLivres} assentos especiais livres, contados à parte.`,
  grupo: () => h.config.grupo === 1 ? '1 lugar' : `${h.config.grupo} juntos`,
  opcoes: a => a.opcoes.quantas ? `<b>${a.opcoes.quantas} ${a.opcoes.quantas === 1 ? 'opção' : 'opções'}</b>, a mais central é ${esc(nomeDosLugares(a.opcoes.melhores[0]))}` : '<b>Nenhuma opção</b>',
  area: () => h.config.area ? `Área marcada: ${h.config.area.length} assentos. <button class="texto" data-sala-inteira>Usar a sala inteira</button>` : 'Arraste sobre os assentos para marcar sua área.',
  legenda, relogio: () => hora(instante()),
  leitura: () => h.ativo ? `Última leitura às ${hora(h.leituras.at(-1))}.` : h.encerrado ? `Encerrado às ${hora(h.encerrado)}. ${esc(h.motivo)}` : '',
  notificacao: () => ({ granted: '<button class="botao" data-testar>Testar aviso</button>', default: '<button class="botao cheio" data-notificar>Ativar notificações</button>' })[avisos.permissao()] ?? '<span class="menor suave">As notificações estão bloqueadas neste navegador. Os avisos tocam um som e aparecem no topo da página.</span> <button class="botao" data-testar>Testar aviso</button>',
};

function telaSessao() {
  const s = h.sessao;
  document.body.classList.remove('entrada'); estreia = false;
  vestir(posterSeguro(s.poster));
  app.innerHTML = `<header class="topo"><div><h2>${esc(s.filme)}</h2><div class="menor suave">${[s.cinema, s.sala, quando(s.inicio), s.tipo].filter(Boolean).map(esc).join(', ')}</div></div>
    <nav><a class="botao" style="color:inherit;text-decoration:none" href="#">Outras sessões</a>${h.ativo ? '<button class="botao" data-parar>Parar monitoramento</button>' : Date.now() < s.inicio ? '<button class="botao cheio" data-retomar>Retomar</button>' : ''}</nav></header>
   <div class="sala"><div class="tela" aria-live="polite"><div><h1 data-f="titulo"></h1><p data-f="motivo"></p></div></div><div class="feixe"></div><div class="nome-tela">Tela</div>
    <div class="mapa"></div><div class="fundo-sala">Fundo da sala</div>
    <div class="replay"><button class="botao" data-rever>Rever as vendas</button><input type="range" aria-label="Horário mostrado"><b data-f="relogio"></b><button class="texto" data-agora>Voltar para agora</button></div>
    <div class="controles"><div class="camadas" role="group" aria-label="Camada do mapa">${[['vagas', 'Vagas'], ['disputa', 'Regiões disputadas'], ['chance', 'Chance de sair']].map(([k, n]) => `<button data-camada="${k}">${n}</button>`).join('')}</div>
     <div class="passos"><button data-grupo="-1" aria-label="Diminuir grupo">−</button><b data-f="grupo"></b><button data-grupo="1" aria-label="Aumentar grupo">+</button></div><span data-f="opcoes"></span></div>
    <div class="legenda" data-f="legenda"></div><div class="area menor suave" data-f="area"></div></div>
   <div class="pe"><div><div><div class="numeros"><div><strong data-f="vagas"></strong><span class="suave" data-f="total"></span></div><div><strong data-f="ritmo"></strong><span class="suave">ritmo de venda</span></div><div><strong data-f="previsao"></strong><span class="suave" data-f="confianca"></span></div></div><span class="menor suave" data-f="especiais"></span></div>
    <div><h2>Vagas ao longo do tempo</h2><div class="grafico"></div><div class="avisos"><label>Avisar quando restarem <input class="campo" type="number" min="0" max="2000" value="${esc(h.config.limite)}" data-limite> vagas ou menos na sala</label><span class="menor suave">Também aviso se o ritmo disparar, se sobrarem poucas opções para o grupo ou se o monitoramento falhar. <span data-f="leitura"></span></span><div class="notificacao" data-f="notificacao"></div><span class="menor suave">Para não perder leituras, deixe esta aba aberta e a tampa do notebook levantada.</span></div></div></div></div>`;
  partes = [montarMapa($('.mapa')), montarGrafico($('.grafico')), montarReplay()];
  desenhar();
}

function desenhar() {
  if (!h) return;
  const a = analise();
  for (const e of document.querySelectorAll('[data-f]')) { const v = String(campos[e.dataset.f](a)); if (e.dataset.v !== v) { e.innerHTML = v; e.dataset.v = v; } }
  for (const b of document.querySelectorAll('[data-camada]')) b.setAttribute('aria-pressed', b.dataset.camada === camada);
  partes.forEach(f => f(a));
  document.title = `${mensagem(a)[0]}, ${a.vagas} vagas`;
  const f = $('#falha'); if (h.falha) f.textContent = `${h.falha} Vou continuar tentando.`; f.hidden = !h.falha;
}

const rampa = v => v < .5 ? `color-mix(in oklab,var(--h2) ${v * 200}%,var(--h0))` : `color-mix(in oklab,var(--h3) ${(v - .5) * 200}%,var(--h2))`;

function montarMapa(el) {
  const P = 34, A = h.assentos, faixaDe = c => { const v = A.map(a => a[c]); return [Math.min(...v), Math.max(...v)]; };
  const [c0, c1] = faixaDe('coluna'), [l0, l1] = faixaDe('linha'), meio = (c0 + c1) / 2, metade = Math.max(1, (c1 - c0) / 2), linhas = Math.max(1, l1 - l0);
  // Vista de quem está sentado: tela em cima, fileiras curvas e mais largas ao fundo.
  const xy = ({ linha, coluna }) => { const r = l1 - linha, d = meio - coluna; return [d * P * (.82 + .18 * r / linhas), r * P * .98 - (d / metade) ** 2 * P * 1.7]; };
  const pos = A.map(xy);
  const letras = fileirasDe(A).flatMap(({ nome: k, linha, assentos }) => { const c = assentos.map(a => a.coluna); return [Math.min(...c) - 1.15, Math.max(...c) + 1.15].map(coluna => [k, ...xy({ linha, coluna })]); });
  const xs = letras.map(l => l[1]), ys = [...letras.map(l => l[2]), ...pos.map(p => p[1])], x0 = Math.min(...xs) - 20, y0 = Math.min(...ys) - 22;
  el.innerHTML = `<svg viewBox="${x0} ${y0} ${Math.max(...xs) + 20 - x0} ${Math.max(...ys) + 24 - y0}" role="img" aria-label="Mapa da sala">${letras.map(([k, x, y]) => `<text x="${x}" y="${y + 4}">${esc(k)}</text>`).join('')}
   ${A.map((a, i) => `<g class="a" data-i="${i}" transform="translate(${pos[i].map(n => n.toFixed(1)).join(' ')})"><rect x="-16" y="-16" width="32" height="32" fill="transparent"/><circle class="pulso" r="13"/>${a.tipo === 'comum' ? '<rect class="v" x="-12" y="-12" width="24" height="24" rx="7"/>' : '<rect class="v especial" x="-10.5" y="-10.5" width="21" height="21" rx="6"/>'}<circle class="o" r="6.5"/><g class="r"><circle r="8" fill="none" stroke="var(--suave)" stroke-width="1.6"/><path d="M-8 0a8 8 0 0 1 16 0z" fill="var(--suave)"/></g><path class="x" d="M-6-6 6 6M6-6-6 6" stroke="var(--suave)" stroke-width="2"/><rect class="anel" x="-15" y="-15" width="30" height="30" rx="9"/></g>`).join('')}<rect class="laco" visibility="hidden"/></svg>`;
  const svg = el.firstChild, laco = svg.querySelector('.laco'), gs = [...svg.querySelectorAll('.a')].map(g => ({ g, ...Object.fromEntries(['v', 'o', 'r', 'x', 'anel'].map(k => [k, g.querySelector(`.${k}`)])) }));

  let origem = null;
  const ponto = e => { const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse()); return [p.x, p.y]; };
  svg.onpointerdown = e => { if (e.pointerType !== 'touch' && !e.button) { origem = ponto(e); svg.setPointerCapture(e.pointerId); } };
  svg.onpointercancel = () => { origem = null; laco.setAttribute('visibility', 'hidden'); };
  svg.onpointerleave = () => dica();
  svg.onpointermove = e => {
    if (origem) {
      const b = ponto(e), q = { x: Math.min(origem[0], b[0]), y: Math.min(origem[1], b[1]), width: Math.abs(origem[0] - b[0]), height: Math.abs(origem[1] - b[1]), visibility: 'visible' };
      for (const k in q) laco.setAttribute(k, q[k]);
      return dica();
    }
    const alvo = e.target.closest('.a'); if (!alvo) return dica();
    const t = instante(), a = A[alvo.dataset.i], estado = estadoEm(h, t).get(a.id), venda = vendidoEm(h, t).get(a.id);
    const tipo = a.tipo === 'comum' ? '' : `<br>Assento especial: ${esc(a.tipo)}`;
    const texto = { livre: a.tipo === 'comum' ? 'Vaga' : 'Livre', reservado: 'Reservado, pode voltar a ficar livre', bloqueado: 'Bloqueado', ocupado: venda ? `Ocupado às ${hora(venda)}` : 'Já ocupado no início do monitoramento' }[estado];
    dica(e, `<b>${esc(nomeDosLugares([a]))}</b><br>${texto}${tipo}${estado === 'livre' && !tipo ? `<br>Chance de sair: ${['', 'baixa', 'média', 'alta'][chanceDeSair(h, t).get(a.id)]}` : ''}`);
  };
  svg.onpointerup = e => {
    laco.setAttribute('visibility', 'hidden');
    if (!origem) return;
    const [ax, ay] = origem, [bx, by] = ponto(e); origem = null;
    if (Math.hypot(ax - bx, ay - by) < 20) return;
    const dentro = A.filter((a, i) => { const [x, y] = pos[i]; return a.tipo === 'comum' && (x - ax) * (x - bx) <= 0 && (y - ay) * (y - by) <= 0; });
    configurar({ area: dentro.length ? dentro.map(a => a.id) : null });
  };
  return a => {
    const t = instante(), estado = estadoEm(h, t), vendas = vendidoEm(h, t), area = h.config.area && new Set(h.config.area);
    const calor = camada === 'disputa' ? regioesDisputadas(h, t) : null, chance = camada === 'chance' ? chanceDeSair(h, t) : null;
    const melhor = new Set((a.opcoes.melhores[0] ?? []).map(x => x.id));
    gs.forEach((p, i) => {
      const { id, tipo } = A[i], e = estado.get(id), comum = tipo === 'comum';
      p.v.style.opacity = +(e === 'livre'); p.o.style.opacity = +(e === 'ocupado'); p.r.style.opacity = +(e === 'reservado'); p.x.style.opacity = +(e === 'bloqueado');
      if (comum) p.v.style.fill = calor ? rampa(calor.get(id)) : chance?.has(id) ? `var(--h${chance.get(id)})` : 'var(--vaga)';
      p.o.style.fill = calor && comum ? rampa(calor.get(id)) : 'var(--ocupado)';
      p.anel.style.opacity = +melhor.has(id);
      p.g.classList.toggle('novo', e === 'ocupado' && vendas.get(id) > t - 5 * MIN);
      p.g.classList.toggle('fora', !!area && !area.has(id));
    });
  };
}

function montarGrafico(el) {
  return () => {
    const w = el.clientWidth, H = 230, L = 34, R = w < 500 ? 12 : 96, topo = 20, B = H - 26, fimT = fim(), t = instante(), ultima = agora();
    const inicio = Math.min(h.leituras[0], ultima - 20 * MIN), serie = serieDeVagas(h, h.config.area), a = analise(ultima);
    const passoY = [5, 10, 25, 50, 100, 200, 500].find(p => a.total / p <= 3) ?? 1000, maxY = Math.max(1, a.total);
    const X = x => L + (x - inicio) / (fimT - inicio) * (w - L - R), Y = v => B - v / maxY * (B - topo);
    const passoX = [10, 30, 60, 120, 240, 720, 1440, 2880, 10080].find(p => (fimT - inicio) / MIN / p <= (w < 600 ? 5 : 9)) ?? 43200;
    const marcas = []; for (let x = fimT; x >= inicio; x -= passoX * MIN) marcas.push(x);
    const partes = trechos(serie), valor = x => serie.findLast(p => p.t <= x)?.vagas ?? serie[0].vagas;
    const linhas = partes.map((p, i) => {
      const d = p.map((q, j) => `${j ? 'L' : 'M'}${X(q.t).toFixed(1)} ${Y(q.vagas).toFixed(1)}`).join('') + (p.length === 1 ? 'h.1' : ''), prox = partes[i + 1];
      const vao = prox && X(prox[0].t) - X(p.at(-1).t) > 66 ? `<text x="${(X(prox[0].t) + X(p.at(-1).t)) / 2}" y="${B - 8}" text-anchor="middle">sem leitura</text>` : '';
      return `<path d="${d}L${X(p.at(-1).t)} ${B}L${X(p[0].t)} ${B}Z" fill="var(--destaque)" opacity=".1"/><path d="${d}" fill="none" stroke="var(--destaque)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>${vao}`;
    }).join('');
    const p = h.ativo && a.previsao, y = p && (Y(p.min) + Y(p.max)) / 2;
    const cone = p ? `<path d="M${X(ultima)} ${Y(a.vagas)}L${X(fimT)} ${Y(p.max)}V${Y(p.min)}Z" fill="var(--destaque)" opacity=".28"/>${R > 50 ? `<text class="forte" x="${X(fimT) + 8}" y="${y}">${faixa(p)}</text><text x="${X(fimT) + 8}" y="${y + 16}">no início</text>` : ''}` : '';
    const ticks = []; for (let v = 0; v <= maxY; v += passoY) ticks.push(v);
    el.innerHTML = `<svg height="${H}" role="img" aria-label="${a.vagas} vagas às ${hora(ultima)}, de ${a.total}">${ticks.map(v => `<line x1="${L}" x2="${w - R}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--linha)"/><text x="${L - 8}" y="${Y(v) + 4}" text-anchor="end">${v}</text>`).join('')}${marcas.map(x => `<text x="${X(x)}" y="${H - 6}" text-anchor="middle">${passoX >= 1440 ? dia(x).split(', ').at(-1) : hora(x)}</text>`).join('')}${linhas}${cone}<line x1="${X(t)}" x2="${X(t)}" y1="${topo}" y2="${B}" stroke="var(--tinta)"/><circle cx="${X(t)}" cy="${Y(valor(t))}" r="6" fill="var(--destaque)" stroke="var(--painel)" stroke-width="2"/><text class="forte" x="${X(t)}" y="${topo - 7}" text-anchor="middle">${T !== null || !h.ativo ? hora(t) : 'agora'}</text></svg>`;
    el.onpointerleave = () => dica();
    el.onpointermove = e => {
      const x = Math.max(inicio, Math.min(fimT, inicio + (e.clientX - el.getBoundingClientRect().left - L) / (w - L - R) * (fimT - inicio)));
      const k = p ? (x - ultima) / (fimT - ultima) : 0, em = v => Math.round(a.vagas + (v - a.vagas) * k);
      const lida = partes.some(q => x >= q[0].t && x <= q.at(-1).t);
      dica(e, `<b>${hora(x)}</b><br>${x > ultima ? p ? `Previsão: ${faixa({ min: em(p.min), max: em(p.max) })} vagas` : 'Sem previsão' : lida ? `${valor(x)} vagas` : 'Sem leitura'}`);
    };
  };
}

function montarReplay() {
  const r = $('.replay input');
  r.oninput = () => { parar(); T = Number(r.value) >= h.leituras.at(-1) ? null : Number(r.value); desenhar(); };
  return () => {
    $('.replay').hidden = h.leituras.length < 2; $('.replay').style.display = h.leituras.length < 2 ? 'none' : '';
    r.min = h.leituras[0]; r.max = h.leituras.at(-1); r.step = 1000; r.value = T ?? h.leituras.at(-1);
    $('[data-agora]').style.visibility = T === null ? 'hidden' : 'visible';
    $('[data-rever]').textContent = tocando ? 'Pausar' : 'Rever as vendas';
  };
}
function parar() { clearInterval(tocando); tocando = null; }
function rever() {
  if (tocando) { parar(); return desenhar(); }
  const a = h.leituras[0], b = h.leituras.at(-1);
  T ??= a;
  tocando = setInterval(() => { T += (b - a) / 100; if (T >= b) { T = null; parar(); } desenhar(); }, 100);
  desenhar();
}

function dica(e, html) {
  const d = $('#dica');
  if (!e) { d.style.opacity = 0; return; }
  d.innerHTML = html; d.style.opacity = 1;
  d.style.left = `${Math.min(e.clientX + 14, innerWidth - d.offsetWidth - 8)}px`; d.style.top = `${Math.max(8, e.clientY - d.offsetHeight - 12)}px`;
}

/* ---------- ações ---------- */
function configurar(mudanca) {
  vigia.configurar(h.id, mudanca);
}
function erro(e) { const f = $('#falha'); f.textContent = e.message; f.hidden = false; }

document.addEventListener('click', async e => {
  liberarSom();
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  try {
    if (d.camada) { camada = d.camada; desenhar(); }
    else if (d.grupo) configurar({ grupo: Math.max(1, Math.min(10, h.config.grupo + Number(d.grupo))) });
    else if ('salaInteira' in d) configurar({ area: null });
    else if ('rever' in d) rever();
    else if ('agora' in d) { parar(); T = null; desenhar(); }
    else if ('parar' in d) vigia.parar(h.id);
    else if ('retomar' in d) { b.disabled = true; await iniciar(h.id); }
    else if ('notificar' in d) { await avisos.pedir(); desenhar(); if (avisos.permissao() === 'granted') avisos.avisar('Monitor de sessões', 'Notificações ativadas.'); }
    else if ('testar' in d) avisos.avisar('Monitor de sessões', 'Este é um aviso de teste.');
    else if ('fecharAviso' in d) $('#aviso').hidden = true;
    else if (d.apagar && confirm('Apagar este monitoramento e o histórico dele? Não dá para desfazer.')) { vigia.apagar(d.apagar); telaInicial(); }
  } catch (x) { b.disabled = false; erro(x); }
});
document.addEventListener('change', e => {
  if (!('limite' in e.target.dataset)) return;
  const v = e.target.value.trim(); try { configurar({ limite: v === '' ? null : Math.max(0, Math.round(Number(v))) }); } catch (x) { erro(x); }
});

function abrir() {
  const id = location.hash.slice(1); parar(); T = null; dica(); $('#falha').hidden = true;
  h = id ? abrirHistorico(id) : null;
  h ? telaSessao() : telaInicial();
}
function atualizar(id) {
  if (h?.id !== id) return;
  const novo = abrirHistorico(id);
  if (!novo) return;
  const mudou = novo.ativo !== h.ativo; h = novo;
  mudou ? telaSessao() : desenhar();
}
addEventListener('hashchange', abrir);
addEventListener('resize', desenhar);

/** Duas abas lendo a mesma sessão dobrariam os pedidos ao site: só a primeira monitora. */
function comecar(trava) {
  if (trava === null) { bloqueado = true; abrir(); erro(new Error('O monitor já está aberto em outra aba. Esta aqui só mostra o histórico.')); return; }
  vigia.retomarAbertos(); abrir();
  return new Promise(() => {}); // segura a trava enquanto a aba existir
}
navigator.locks ? navigator.locks.request('monitor-ingresso', { ifAvailable: true }, comecar).catch(() => comecar()) : comecar();

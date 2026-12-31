// Regras do monitor. Usadas pelos avisos, pela tela e pelo replay.
const MIN = 60_000;
const JANELA = 45 * MIN;          // período usado para medir o ritmo
const MINIMO = 15 * MIN;          // leituras necessárias antes de orientar
const BURACO = 5 * MIN;           // intervalo a partir do qual faltou leitura
const POUCAS_OPCOES = 3;

export function estadoEm(hist, t) {
  const estado = new Map();
  for (const [quando, id, valor] of hist.mudancas) {
    if (quando > t) break;
    estado.set(id, valor);
  }
  return estado;
}

/** Quando cada assento hoje ocupado foi vendido; 0 = antes do monitoramento. */
export function vendidoEm(hist, t) {
  const inicio = hist.leituras[0], vendas = new Map();
  for (const [quando, id, valor] of hist.mudancas) {
    if (quando > t) break;
    if (valor === 'ocupado') vendas.set(id, quando === inicio ? 0 : quando);
    else vendas.delete(id);
  }
  return vendas;
}

const contar = (assentos, estado, valor) => assentos.reduce((n, a) => n + (estado.get(a.id) === valor), 0);

function selecionar(hist, area) {
  const marcada = area?.length ? new Set(area) : null;
  return hist.assentos.filter(a => a.tipo === 'comum' && (!marcada || marcada.has(a.id)));
}

function vendasEntre(hist, assentos, de, ate) {
  return Math.max(0, contar(assentos, estadoEm(hist, ate), 'ocupado') - contar(assentos, estadoEm(hist, de), 'ocupado'));
}

/** Centralidade de 0 a 1: meio da fileira e um pouco atrás do meio da sala. */
function centralidade(hist) {
  const comuns = hist.assentos.filter(a => a.tipo === 'comum');
  const limites = campo => { const v = comuns.map(a => a[campo]); return [Math.min(...v), Math.max(...v)]; };
  const [c0, c1] = limites('coluna'), [l0, l1] = limites('linha');
  // No ingresso.com a tela fica depois da última linha, então linha menor = mais ao fundo.
  const meioC = (c0 + c1) / 2, meioL = l0 + (l1 - l0) * .38;
  const largura = Math.max(1, (c1 - c0) * .3), altura = Math.max(1, (l1 - l0) * .28);
  return a => 1 / (1 + ((a.coluna - meioC) / largura) ** 2 + ((a.linha - meioL) / altura) ** 2);
}

function opcoesPara(hist, vagas, grupo) {
  const nota = centralidade(hist), fileiras = new Map(), todas = [];
  for (const a of vagas) fileiras.set(a.linha, [...(fileiras.get(a.linha) ?? []), a]);
  for (const fileira of fileiras.values()) {
    fileira.sort((a, b) => a.coluna - b.coluna);
    for (let i = 0; i + grupo <= fileira.length; i++) {
      const lugares = fileira.slice(i, i + grupo);
      if (lugares.at(-1).coluna - lugares[0].coluna === grupo - 1)
        todas.push({ lugares, nota: lugares.reduce((n, a) => n + nota(a), 0) });
    }
  }
  todas.sort((a, b) => b.nota - a.nota);
  const melhores = [], usados = new Set();
  for (const { lugares } of todas) {
    if (melhores.length === 3) break;
    if (lugares.some(a => usados.has(a.id))) continue;
    lugares.forEach(a => usados.add(a.id));
    melhores.push(lugares);
  }
  return { quantas: todas.length, melhores };
}

const hora = t => new Date(t).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;

function orientar({ t, fim, vagas, total, previsao, acaba, opcoes, grupo, area, decorrido }) {
  const onde = area?.length ? ' na sua área' : '';
  if (t >= fim) return { titulo: 'A sessão começou', motivo: `O monitoramento terminou com ${plural(vagas, 'vaga', 'vagas')}${onde}.`, nivel: 'fim' };
  if (!opcoes.quantas) return { titulo: grupo > 1 ? 'Sem lugares juntos' : 'Sem vagas', motivo: grupo > 1 ? `Não há ${grupo} vagas vizinhas${onde}.` : `Não há nenhuma vaga${onde}.`, nivel: 'urgente' };
  if (opcoes.quantas <= POUCAS_OPCOES) return { titulo: 'Compre logo', motivo: `${opcoes.quantas === 1 ? 'Resta só 1 opção' : `Restam só ${opcoes.quantas} opções`} para ${plural(grupo, 'pessoa', 'pessoas')}${onde}.`, nivel: 'urgente' };
  if (!previsao) return { titulo: 'Ainda sem dados', motivo: `Monitorando há ${Math.floor(decorrido / MIN)} min. A orientação aparece depois de 15 min de leituras.`, nivel: 'espera' };
  if (previsao.min <= total * .1) {
    const motivo = !acaba ? `No ritmo atual, devem restar só ${previsao.min} a ${previsao.max} vagas${onde}.`
      : acaba.ate <= fim ? `No ritmo atual, as vagas${onde} acabam entre ${hora(acaba.de)} e ${hora(acaba.ate)}.`
        : `No ritmo atual, as vagas${onde} podem acabar a partir das ${hora(acaba.de)}.`;
    return { titulo: 'Compre logo', motivo, nivel: 'urgente' };
  }
  const faixa = previsao.min === previsao.max ? previsao.min : `${previsao.min} a ${previsao.max}`;
  return { titulo: 'Pode esperar', motivo: `No ritmo atual, a sessão deve começar com ${faixa} vagas${onde}.`, nivel: 'calmo' };
}

/** Tudo o que a tela e os avisos precisam saber sobre o instante t. */
export function analisar(hist, { t, fim, grupo = 1, area = null }) {
  const estado = estadoEm(hist, t);
  const assentos = selecionar(hist, area).filter(a => estado.get(a.id) !== 'bloqueado');
  const livres = assentos.filter(a => estado.get(a.id) === 'livre');
  const vagas = livres.length, total = assentos.length;

  const lidas = hist.leituras.filter(x => x <= t);
  const primeira = lidas[0] ?? t, decorrido = t - primeira;
  const de = Math.max(primeira, t - JANELA), minutos = (t - de) / MIN;
  const vendas = vendasEntre(hist, assentos, de, t);
  const ritmo = minutos ? vendas / minutos : 0;

  let previsao = null, acaba = null;
  if (decorrido >= MINIMO && lidas.length >= 5 && t < fim) {
    // Poucas vendas = faixa larga. O teto é maior porque a procura costuma subir perto do início.
    const folga = 1.3 * Math.sqrt(vendas), restante = (fim - t) / MIN;
    const lento = Math.max(0, vendas - folga) / minutos, rapido = (vendas + folga + 1) / minutos * 1.5;
    const sobra = r => Math.max(0, Math.round(vagas - r * restante));
    previsao = { min: sobra(rapido), max: sobra(lento), confianca: vendas >= 15 && minutos >= 40 ? 'alta' : vendas >= 5 ? 'média' : 'baixa' };
    const zera = r => r ? t + vagas / r * MIN : Infinity;
    if (zera(rapido) < fim) acaba = { de: zera(rapido), ate: zera(lento) };
  }

  const corte = t - 15 * MIN, recentes = vendasEntre(hist, assentos, Math.max(primeira, corte), t);
  const antesDe = Math.max(primeira, corte - JANELA), antes = corte > antesDe ? vendasEntre(hist, assentos, antesDe, corte) / (corte - antesDe) : 0;
  const disparou = decorrido >= 30 * MIN && recentes >= 5 && recentes / (15 * MIN) >= 2 * antes;

  const opcoes = opcoesPara(hist, livres, grupo);
  return {
    vagas, total, porHora: Math.round(ritmo * 60), previsao, acaba, opcoes, disparou,
    temRitmo: decorrido >= MINIMO,
    especiaisLivres: contar(hist.assentos.filter(a => a.tipo !== 'comum'), estado, 'livre'),
    orientacao: orientar({ t, fim, vagas, total, previsao, acaba, opcoes, grupo, area, decorrido }),
  };
}

/** De 0 a 1: onde há mais ocupação, com peso maior para o vendido na última hora. */
export function regioesDisputadas(hist, t) {
  const vendas = vendidoEm(hist, t), comuns = selecionar(hist), bruto = new Map();
  for (const a of comuns) {
    let peso = 0, soma = 0;
    for (const b of comuns) {
      const p = Math.exp(-((b.coluna - a.coluna) ** 2 + 1.4 * (b.linha - a.linha) ** 2) / 4);
      peso += p;
      if (vendas.has(b.id)) soma += p * (vendas.get(b.id) > t - 60 * MIN ? 1.6 : 1);
    }
    bruto.set(a.id, soma / peso);
  }
  const min = Math.min(...bruto.values()), max = Math.max(...bruto.values());
  for (const [id, v] of bruto) bruto.set(id, max > min ? (v - min) / (max - min) : 0);
  return bruto;
}

/** Só para vagas: 1 baixa, 2 média, 3 alta. É relativo à própria sala, não uma probabilidade. */
export function chanceDeSair(hist, t) {
  const estado = estadoEm(hist, t), calor = regioesDisputadas(hist, t), nota = centralidade(hist);
  const ordem = selecionar(hist).filter(a => estado.get(a.id) === 'livre')
    .map(a => [a.id, nota(a) * .55 + calor.get(a.id) * .45]).sort((a, b) => b[1] - a[1]);
  return new Map(ordem.map(([id], i) => [id, i < ordem.length * .2 ? 3 : i < ordem.length * .5 ? 2 : 1]));
}

export function serieDeVagas(hist, area = null) {
  const ids = new Set(selecionar(hist, area).map(a => a.id)), livres = new Set();
  let i = 0;
  return hist.leituras.map(t => {
    for (; i < hist.mudancas.length && hist.mudancas[i][0] <= t; i++) {
      const [, id, valor] = hist.mudancas[i];
      if (ids.has(id)) valor === 'livre' ? livres.add(id) : livres.delete(id);
    }
    return { t, vagas: livres.size };
  });
}

export function trechos(serie) {
  const partes = [];
  serie.forEach((p, i) => i && p.t - serie[i - 1].t <= BURACO ? partes.at(-1).push(p) : partes.push([p]));
  return partes;
}

/** Cada cinema escreve de um jeito: "B 13" ou "B13". */
function partesDoRotulo(rotulo) {
  const [, fileira, numero] = /^(.*?)\s*(\d*)$/.exec(rotulo.trim());
  return { fileira, numero };
}

/** Assentos agrupados pela linha do mapa, com a letra da fileira. */
export function fileirasDe(assentos) {
  const linhas = new Map();
  for (const a of assentos) linhas.set(a.linha, [...(linhas.get(a.linha) ?? []), a]);
  return [...linhas].map(([linha, lista]) => ({ linha, nome: partesDoRotulo(lista[0].rotulo).fileira, assentos: lista }));
}

/** "F 5 a 7" */
export function nomeDosLugares(lugares) {
  const o = lugares.map(a => partesDoRotulo(a.rotulo)).sort((a, b) => a.numero - b.numero), numeros = o.map(p => p.numero);
  const faixa = numeros.length === 1 ? numeros[0] : `${numeros[0]} ${numeros.length === 2 ? 'e' : 'a'} ${numeros.at(-1)}`;
  return `${o[0].fileira} ${faixa}`.trim();
}

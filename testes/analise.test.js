import test from 'node:test';
import assert from 'node:assert/strict';
import { fileirasDe, nomeDosLugares, analisar, chanceDeSair, estadoEm, regioesDisputadas, serieDeVagas, trechos } from '../src/analise.js';
import { MIN, T0, historico, sala } from './apoio.js';

const em = m => T0 + m * MIN;
const vendas = (ids, de, ate) => ids.map((id, i) => [Math.round((de + (ate - de) * i / ids.length) / 2) * 2, id, 'ocupado']);

test('vaga é só assento comum livre', () => {
  const h = historico(sala('....c'), { inicial: { '0-0': 'ocupado', '0-1': 'reservado', '0-2': 'bloqueado' } });
  const a = analisar(h, { t: em(60), fim: em(120) });
  assert.equal(a.vagas, 1);
  assert.equal(a.total, 3, 'bloqueado e especial ficam fora do total');
  assert.equal(a.especiaisLivres, 1);
});

test('o estado volta no tempo', () => {
  const h = historico(sala('..'), { mudancas: [[10, '0-0', 'ocupado']] });
  assert.equal(estadoEm(h, em(8)).get('0-0'), 'livre');
  assert.equal(estadoEm(h, em(10)).get('0-0'), 'ocupado');
});

test('ritmo ignora o que já estava ocupado no início', () => {
  const inicial = Object.fromEntries([...Array(10).keys()].map(i => [`0-${i}`, 'ocupado']));
  const a = analisar(historico(sala('....................'), { inicial }), { t: em(60), fim: em(120) });
  assert.equal(a.porHora, 0);
});

test('ritmo usa os últimos 45 minutos', () => {
  const h = historico(sala('....................'), { mudancas: [[2, '0-0', 'ocupado'], [30, '0-1', 'ocupado'], [40, '0-2', 'ocupado'], [50, '0-3', 'ocupado']] });
  assert.equal(analisar(h, { t: em(60), fim: em(120) }).porHora, 4);
});

test('reserva que expira não conta como venda', () => {
  const h = historico(sala('....'), { mudancas: [[40, '0-0', 'reservado'], [50, '0-0', 'livre']] });
  assert.equal(analisar(h, { t: em(60), fim: em(120) }).porHora, 0);
});

test('sem 15 minutos de leituras não há previsão', () => {
  const a = analisar(historico(sala('..........'), { minutos: 10 }), { t: em(10), fim: em(120) });
  assert.equal(a.previsao, null);
  assert.equal(a.orientacao.titulo, 'Ainda sem dados');
});

test('sala vazia e parada: pode esperar', () => {
  const a = analisar(historico(sala('..........', '..........')), { t: em(60), fim: em(120) });
  assert.equal(a.orientacao.titulo, 'Pode esperar');
  assert.ok(a.previsao.min <= a.previsao.max && a.previsao.max <= 20);
});

test('ritmo que esgota a sala antes do filme: compre logo, com horários', () => {
  const s = sala('....................', '....................');
  const h = historico(s, { mudancas: vendas(s.slice(0, 30).map(a => a.id), 16, 60) });
  const a = analisar(h, { t: em(60), fim: em(180) });
  assert.equal(a.orientacao.titulo, 'Compre logo');
  assert.ok(a.acaba.de > em(60) && a.acaba.de < a.acaba.ate);
  assert.ok(a.acaba.de < em(180));
});

test('poucas opções para o grupo pesam mais que uma sala vazia', () => {
  const s = sala('.._._._._._._._._._._._._');
  const a = analisar(historico(s), { t: em(60), fim: em(120), grupo: 2 });
  assert.equal(a.opcoes.quantas, 1);
  assert.equal(a.orientacao.titulo, 'Compre logo');
});

test('grupo que não cabe recebe aviso próprio', () => {
  const a = analisar(historico(sala('._._._._._._._._.')), { t: em(60), fim: em(120), grupo: 2 });
  assert.equal(a.orientacao.titulo, 'Sem lugares juntos');
});

test('sentar junto não atravessa corredor nem assento especial', () => {
  const a = analisar(historico(sala('.._..c..')), { t: em(60), fim: em(120), grupo: 3 });
  assert.equal(a.opcoes.quantas, 0);
});

test('a área marcada limita vagas e opções', () => {
  const s = sala('..........', '..........');
  const area = s.filter(a => a.linha === 0 && a.coluna < 4).map(a => a.id);
  const a = analisar(historico(s), { t: em(60), fim: em(120), grupo: 2, area });
  assert.equal(a.vagas, 4);
  assert.equal(a.opcoes.quantas, 3);
});

test('depois do início do filme não há orientação de compra', () => {
  assert.equal(analisar(historico(sala('....')), { t: em(60), fim: em(60) }).orientacao.titulo, 'A sessão começou');
});

test('chance de sair só classifica vagas, em três níveis', () => {
  const h = historico(sala('.........', '.........', '.........'), { inicial: { '1-4': 'ocupado' } });
  const c = chanceDeSair(h, em(60));
  assert.equal(c.has('1-4'), false);
  assert.deepEqual([...new Set(c.values())].sort(), [1, 2, 3]);
  assert.equal(c.get('1-3'), 3);
  assert.equal(c.get('0-0'), 1);
});

test('regiões disputadas destacam onde houve venda, de 0 a 1', () => {
  const d = regioesDisputadas(historico(sala('....................'), { mudancas: [[50, '0-2', 'ocupado'], [50, '0-3', 'ocupado']] }), em(60));
  assert.equal(Math.max(...d.values()), 1);
  assert.ok(d.get('0-2') > d.get('0-15'));
});

test('sala sem nenhuma venda não tem região disputada', () => {
  assert.equal(Math.max(...regioesDisputadas(historico(sala('.....')), em(60)).values()), 0);
});

test('buraco nas leituras separa o gráfico em trechos', () => {
  const h = historico(sala('..'), { minutos: 10 });
  h.leituras.push(em(40), em(42));
  const partes = trechos(serieDeVagas(h));
  assert.deepEqual(partes.map(p => p.length), [6, 2]);
});

test('disparada compara os últimos 15 minutos com o período anterior', () => {
  const s = sala('..............................');
  const h = historico(s, { mudancas: [[10, '0-0', 'ocupado'], ...s.slice(1, 9).map(a => [54, a.id, 'ocupado'])] });
  assert.equal(analisar(h, { t: em(60), fim: em(120) }).disparou, true);
  assert.equal(analisar(h, { t: em(40), fim: em(120) }).disparou, false);
});
test('fileiras saem do mapa, com ou sem espaço no rótulo', () => {
  const a = (rotulo, linha, coluna) => ({ id: rotulo, rotulo, linha, coluna, tipo: 'comum' });
  for (const e of ['', ' ']) {
    const f = fileirasDe([a(`G${e}1`, 1, 1), a(`G${e}16`, 1, 16), a(`F${e}2`, 2, 2), a(`F${e}14`, 2, 16), a(`F${e}1`, 2, 1)]);
    assert.deepEqual(f.map(x => [x.nome, x.assentos.length]), [['G', 2], ['F', 3]]);
  }
  assert.deepEqual(fileirasDe([a('7', 1, 7), a('8', 1, 8)]).map(x => [x.nome, x.assentos.length]), [['', 2]]);
});
test('nome dos lugares, com ou sem espaço no rótulo', () => {
  const l = (...r) => r.map(rotulo => ({ rotulo }));
  assert.equal(nomeDosLugares(l('E10', 'E9')), 'E 9 e 10');
  assert.equal(nomeDosLugares(l('F 7', 'F 5', 'F 6')), 'F 5 a 7');
  assert.equal(nomeDosLugares(l('B13')), 'B 13');
  assert.equal(nomeDosLugares(l('8', '7')), '7 e 8');
});

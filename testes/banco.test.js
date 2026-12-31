import test from 'node:test';
import assert from 'node:assert/strict';
import { criarBanco } from '../src/banco.js';
import { memoria } from './apoio.js';

const sessao = { id: '88', secao: '1', filme: 'Duna', cinema: 'C', cidade: 'S', sala: '3', tipo: '', inicio: 1000, poster: null, aberta: true }, assentos = estado => [{ id: '1', rotulo: 'A 1', linha: 1, coluna: 1, tipo: 'comum', estado }];

test('o histórico sobrevive a fechar e reabrir a página', () => {
  const m = memoria(), b = criarBanco(m);
  b.iniciar(sessao, assentos('livre'), 10); b.gravarLeitura('88', 10, assentos('livre')); b.gravarLeitura('88', 20, assentos('ocupado'));
  const h = criarBanco(m).historico('88');
  assert.deepEqual(h.leituras, [10, 20]); assert.deepEqual(h.mudancas, [[10, '1', 'livre'], [20, '1', 'ocupado']]);
  assert.equal(h.assentos[0].estado, undefined);
});
test('ignora dados de outras páginas e registros corrompidos', () => {
  const m = memoria(); m.setItem('outro', 'x'); m.setItem('monitor:9', '{quebrado');
  assert.deepEqual(criarBanco(m).listar(), []); assert.equal(criarBanco(m).historico('9'), null);
});
test('sem espaço no navegador, explica o problema', () => {
  assert.throws(() => criarBanco(memoria(5)).iniciar(sessao, assentos('livre'), 1), /espaço|salvar/);
});

test('ignora registros incompletos ou adulterados sem derrubar os bons', () => {
  const m = memoria(), b = criarBanco(m);
  b.iniciar(sessao, assentos('livre'), 10); b.gravarLeitura('88', 10, assentos('livre'));
  const bom = b.historico('88'), xss = '"><img src=x onerror=alert(1)>';
  const ruins = [{}, [], null, 5, { ...bom, id: xss }, { ...bom, leituras: [] }, { ...bom, leituras: ['x'] }, { ...bom, mudancas: [[1, '1', 'invadido']] },
    { ...bom, sessao: { ...sessao, inicio: xss } }, { ...bom, sessao: { ...sessao, filme: {} } }, { ...bom, config: { ...bom.config, limite: xss } },
    { ...bom, config: { ...bom.config, grupo: xss } }, { ...bom, config: { ...bom.config, area: { length: xss } } },
    { ...bom, assentos: [{ ...bom.assentos[0], tipo: xss }] }, { ...bom, assentos: [{ ...bom.assentos[0], linha: xss }] }, { ...bom, assentos: [] }];
  ruins.forEach((r, i) => m.setItem(`monitor:${100 + i}`, JSON.stringify(r && typeof r === 'object' && !Array.isArray(r) && r.id === '88' ? { ...r, id: String(100 + i), sessao: { ...r.sessao, id: String(100 + i) } } : r)));
  m.setItem('monitor:' + xss, JSON.stringify({ ...bom, id: xss }));
  assert.deepEqual(b.listar().map(x => x.id), ['88']);
  ruins.forEach((_, i) => assert.equal(b.historico(String(100 + i)), null, `registro ${i}`));
});

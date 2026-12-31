import test from 'node:test';
import assert from 'node:assert/strict';
import { criarBanco } from '../src/banco.js';
import { criarVigia } from '../src/vigia.js';
import { MIN, T0, memoria } from './apoio.js';

const LINK = 'https://checkout.ingresso.com/assentos?sessionId=88';
function montar({ inicioEm = 240, n = 40 } = {}) {
  const c = { t: T0, estados: Array(n).fill('livre'), erro: null, avisos: [], agendado: null, acordado: [], leituras: 0 };
  const site = {
    buscarSessao: async id => ({ id, secao: '51', filme: 'Duna', cinema: 'C', cidade: 'S', sala: '3', tipo: '', inicio: T0 + inicioEm * MIN, poster: null, aberta: c.aberta ?? true }),
    buscarAssentos: async () => { c.leituras++; if (c.erro) throw c.erro; return c.estados.map((estado, i) => ({ id: `${i}`, rotulo: `A ${i + 1}`, linha: 1, coluna: i, tipo: 'comum', estado })); },
  };
  c.banco = criarBanco(memoria());
  c.novaVigia = () => criarVigia({ banco: c.banco, site, agora: () => c.t, avisar: (titulo, texto) => c.avisos.push(`${titulo}: ${texto}`), manterAcordado: v => c.acordado.push(v),
    agendar: (f, ms) => { c.agendado = { f, ms }; return () => { c.agendado = null; }; } });
  c.vigia = c.novaVigia();
  c.passar = async () => { const a = c.agendado; c.t += a.ms; c.agendado = null; await a.f(); };
  return c;
}
const falha = (status, esperar) => Object.assign(new Error('falhou'), { status, esperar });

test('iniciar faz a primeira leitura e agenda a próxima em 2 minutos', async () => {
  const c = montar(); assert.equal(await c.vigia.iniciar(LINK), '88');
  const h = c.banco.historico('88');
  assert.equal(h.leituras.length, 1); assert.equal(h.assentos.length, 40); assert.equal(c.agendado.ms, 2 * MIN);
});
test('na última hora lê a cada minuto', async () => {
  const c = montar({ inicioEm: 50 }); await c.vigia.iniciar(LINK); assert.equal(c.agendado.ms, MIN);
});
test('guarda só o que mudou', async () => {
  const c = montar(); await c.vigia.iniciar(LINK); c.estados[3] = 'ocupado'; await c.passar(); await c.passar();
  const h = c.banco.historico('88');
  assert.equal(h.leituras.length, 3); assert.deepEqual(h.mudancas.at(-1), [T0 + 2 * MIN, '3', 'ocupado']); assert.equal(h.mudancas.length, 41);
});
test('iniciar duas vezes não duplica as leituras', async () => {
  const c = montar(); await c.vigia.iniciar(LINK); await c.vigia.iniciar(LINK); assert.equal(c.leituras, 1);
});
test('parar encerra e retomar continua o mesmo histórico', async () => {
  const c = montar(); await c.vigia.iniciar(LINK); c.vigia.parar('88');
  assert.equal(c.agendado, null); assert.match(c.banco.historico('88').motivo, /você/i);
  c.t += 30 * MIN; await c.vigia.iniciar(LINK);
  const h = c.banco.historico('88'); assert.equal(h.leituras.length, 2); assert.equal(h.encerrado, null);
});
test('para sozinho no início do filme', async () => {
  const c = montar({ inicioEm: 1.5 }); await c.vigia.iniciar(LINK); await c.passar(); 
  assert.equal(c.agendado.ms, MIN / 2); await c.passar();
  assert.equal(c.agendado, null); assert.match(c.banco.historico('88').motivo, /começou/);
});
test('não inicia sessão que já começou', async () => {
  await assert.rejects(montar({ inicioEm: -5 }).vigia.iniciar(LINK), /já começou/);
});
test('falhas espaçam as leituras, avisam uma vez e se recuperam', async () => {
  const c = montar(); await c.vigia.iniciar(LINK); c.erro = falha(500);
  await c.passar(); assert.equal(c.agendado.ms, 4 * MIN);
  await c.passar(); assert.equal(c.agendado.ms, 8 * MIN);
  await c.passar(); assert.equal(c.agendado.ms, 15 * MIN); await c.passar();
  assert.equal(c.avisos.length, 1); assert.ok(c.vigia.falha('88'));
  c.erro = null; await c.passar(); assert.equal(c.vigia.falha('88'), null); assert.equal(c.agendado.ms, 2 * MIN);
});
test('respeita o tempo de espera pedido pelo site', async () => {
  const c = montar(); await c.vigia.iniciar(LINK); c.erro = falha(429, 20 * MIN); await c.passar(); assert.equal(c.agendado.ms, 20 * MIN);
});
test('encerra quando o site deixa de mostrar a sessão', async () => {
  const c = montar(); await c.vigia.iniciar(LINK); c.erro = falha(404); await c.passar(); assert.ok(c.agendado); await c.passar();
  assert.equal(c.agendado, null); assert.match(c.banco.historico('88').motivo, /site/);
});
test('avisa uma vez quando as vagas caem ao limite', async () => {
  const c = montar(); await c.vigia.iniciar(LINK); c.vigia.configurar('88', { limite: 38 });
  await c.passar(); assert.equal(c.avisos.length, 0);
  c.estados.fill('ocupado', 0, 2); await c.passar(); await c.passar();
  assert.equal(c.avisos.length, 1); assert.match(c.avisos[0], /38 vagas/);
});
test('avisa quando restam poucas opções para o grupo na área', async () => {
  const c = montar(); await c.vigia.iniciar(LINK);
  c.vigia.configurar('88', { grupo: 2, area: ['0', '1', '2', '3', '4', '5'], limite: null });
  await c.passar(); assert.equal(c.avisos.length, 0);
  c.estados[2] = 'ocupado'; await c.passar(); await c.passar(); assert.equal(c.avisos.length, 1);
});
test('configuração inválida é recusada', async () => {
  const c = montar(); await c.vigia.iniciar(LINK);
  for (const x of [{ grupo: 0 }, { grupo: 1.5 }, { limite: -1 }, { area: 'x' }]) assert.throws(() => c.vigia.configurar('88', x), /inválid/);
});
test('o PC só fica acordado enquanto houver monitoramento', async () => {
  const c = montar(); await c.vigia.iniciar(LINK); c.vigia.parar('88'); assert.deepEqual(c.acordado, [true, false]);
});
test('apagar remove o histórico e para as leituras', async () => {
  const c = montar(); await c.vigia.iniciar(LINK); c.vigia.apagar('88');
  assert.equal(c.banco.historico('88'), null); assert.equal(c.agendado, null); assert.equal(c.banco.listar().length, 0);
});
test('encerra quando o site fecha as vendas', async () => {
  const c = montar(); await c.vigia.iniciar(LINK); c.aberta = false;
  for (let i = 0; i < 6 && c.agendado; i++) await c.passar();
  assert.equal(c.agendado, null); assert.match(c.banco.historico('88').motivo, /vendas/);
});
test('parar durante uma leitura não reagenda nem grava', async () => {
  const c = montar(); await c.vigia.iniciar(LINK); const { f } = c.agendado; c.t += 2 * MIN;
  const lendo = f(); c.vigia.parar('88'); await lendo;
  assert.equal(c.banco.historico('88').leituras.length, 1); assert.equal(c.agendado, null);
});
test('reabrir a página retoma sozinho o que estava em andamento', async () => {
  const c = montar(); await c.vigia.iniciar(LINK); c.agendado = null; c.t += 20 * MIN;
  const outra = c.novaVigia(); outra.retomarAbertos();
  assert.equal(outra.ativo('88'), true); assert.equal(c.agendado.ms, 0); await c.passar();
  assert.equal(c.banco.historico('88').leituras.length, 2);
});
test('reabrir a página não retoma o que você parou nem o que já começou', async () => {
  const c = montar(); await c.vigia.iniciar(LINK); c.vigia.parar('88'); const a = c.novaVigia(); a.retomarAbertos(); assert.equal(a.ativo('88'), false);
  const d = montar(); await d.vigia.iniciar(LINK); d.t += 500 * MIN; const b = d.novaVigia(); b.retomarAbertos();
  assert.equal(b.ativo('88'), false); assert.match(d.banco.historico('88').motivo, /começou/); assert.equal(d.banco.historico('88').encerrado, T0 + 240 * MIN);
});
test('computador que dormiu até depois do filme registra o fim no horário do filme', async () => {
  const c = montar(); await c.vigia.iniciar(LINK); c.t += 500 * MIN; await c.agendado.f();
  assert.equal(c.banco.historico('88').encerrado, T0 + 240 * MIN);
});

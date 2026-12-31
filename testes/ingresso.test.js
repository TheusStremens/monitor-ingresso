import test from 'node:test';
import assert from 'node:assert/strict';
import { buscarAssentos, buscarSessao, idDoLink } from '../src/ingresso.js';

const responde = (status, corpo, headers) => async () => new Response(typeof corpo === 'string' ? corpo : JSON.stringify(corpo), { status, headers });
const sessao = { id: '88', hasSeatSelection: true, released: true, blockMessage: '', localDate: '2026-12-30T17:50:00-03:00',
  subtitles: { name: 'Legendado' }, typeDescription: ['2D'], location: { name: 'Sala 3' }, sections: [{ id: '51' }],
  event: { name: 'Duna' }, images: [{ type: 'horizontal', url: 'https://ingresso-a.akamaihd.net/h.webp' }, { type: 'vertical', url: 'https://ingresso-a.akamaihd.net/p.webp' }],
  theatre: { name: 'Cinemark', address: { city: 'Salvador' } } };
const assento = (type, status, id = '1') => ({ id, line: 2, column: 3, label: 'k 1', type, status });

test('aceita o link do checkout e o número puro', () => {
  assert.equal(idDoLink('https://checkout.ingresso.com/assentos?sessionId=88019399&partnership=home'), '88019399');
  assert.equal(idDoLink(' 88019399 '), '88019399');
});
test('recusa link de outro site ou sem sessão', () => {
  for (const l of ['', 'https://exemplo.com/?sessionId=88', 'https://www.ingresso.com/filme/duna', 'abc'])
    assert.throws(() => idDoLink(l), /link/i);
});
test('resume a sessão', async () => {
  const s = await buscarSessao('88', responde(200, sessao));
  assert.deepEqual(s, { id: '88', secao: '51', filme: 'Duna', cinema: 'Cinemark', cidade: 'Salvador', sala: 'Sala 3', tipo: '2D, Legendado', inicio: Date.parse('2026-12-30T17:50:00-03:00'), poster: 'https://ingresso-a.akamaihd.net/p.webp', aberta: true });
});
test('explica quando a sala não tem lugar marcado', async () => {
  await assert.rejects(buscarSessao('88', responde(200, { ...sessao, hasSeatSelection: false })), /lugar marcado/);
});
test('traduz tipos e estados; poltrona dupla é comum', async () => {
  const lines = [{ seats: [assento('Regular', 'Available', '1'), assento('Disability', 'Occupied', '2'), assento('PrivateDuoArmchair', 'Reserved', '3'), assento('Regular', 'PhysicalDistance', '4')] }];
  const r = await buscarAssentos('88', '51', responde(200, { lines }));
  assert.deepEqual(r.map(a => [a.tipo, a.estado]), [['comum', 'livre'], ['cadeirante', 'ocupado'], ['comum', 'reservado'], ['comum', 'bloqueado']]);
  assert.equal(r[0].rotulo, 'K 1');
});
test('erro do site traz o status e o tempo de espera pedido', async () => {
  await assert.rejects(buscarAssentos('88', '51', responde(429, '', { 'retry-after': '90' })), e => e.status === 429 && e.esperar === 90_000);
});
test('resposta em formato inesperado vira erro claro', async () => {
  await assert.rejects(buscarAssentos('88', '51', responde(200, { lines: [] })), /formato/);
  await assert.rejects(buscarAssentos('88', '51', responde(200, '<html>')), /formato/);
});
test('sala com a tela no alto do mapa é girada para o mesmo padrão', async () => {
  const lines = [{ seats: [{ ...assento('Regular', 'Available'), line: 5, column: 7 }] }];
  const r = await buscarAssentos('88', '51', responde(200, { lines, stage: { upperLeft: { line: 1 } } }));
  assert.deepEqual([r[0].linha, r[0].coluna], [-5, -7]);
});
test('sem resposta do site, explica em vez de mostrar erro técnico', async () => {
  await assert.rejects(buscarSessao('88', async () => { throw new TypeError('Failed to fetch'); }), /internet/);
});
test('usa só o endereço que aceita leitura por um arquivo aberto no navegador', async () => {
  const pedidos = []; const f = async u => { pedidos.push(new URL(u).host); return new Response(JSON.stringify(sessao)); };
  await buscarSessao('88', f); await buscarAssentos('88', '51', f).catch(() => {});
  assert.deepEqual([...new Set(pedidos)], ['api.ingresso.com']);
});
test('sessão bloqueada ou recolhida conta como vendas encerradas', async () => {
  assert.equal((await buscarSessao('88', responde(200, { ...sessao, released: false }))).aberta, false);
  assert.equal((await buscarSessao('88', responde(200, { ...sessao, blockMessage: 'Encerrada' }))).aberta, false);
});
test('sessão inexistente é explicada', async () => {
  await assert.rejects(buscarSessao('1', responde(404, '')), /não encontrou/);
});
test('o número da sessão é o que você pediu, nunca o que veio na resposta', async () => {
  assert.equal((await buscarSessao('88', responde(200, { ...sessao, id: '"><img src=x onerror=alert(1)>' }))).id, '88');
});
test('pôster só do servidor de imagens do ingresso.com', async () => {
  const com = async url => (await buscarSessao('88', responde(200, { ...sessao, images: [{ type: 'vertical', url }] }))).poster;
  assert.equal(await com('https://ingresso-a.akamaihd.net/p.webp'), 'https://ingresso-a.akamaihd.net/p.webp');
  for (const u of ['https://rastreador.exemplo/p.png', 'http://ingresso-a.akamaihd.net/p.webp', 'https://ingresso-a.akamaihd.net.mal.com/p', 'https://ingresso-a.akamaihd.net/p")x', 'javascript:alert(1)', 5]) assert.equal(await com(u), null, String(u));
});
test('assento sem posição numérica é formato inesperado', async () => {
  await assert.rejects(buscarAssentos('88', '51', responde(200, { lines: [{ seats: [{ ...assento('Regular', 'Available'), line: '"><b>' }] }] })), /formato/);
});
test('link errado: a mensagem diz o que fazer e pede para mostrar a ajuda', () => {
  assert.equal(idDoLink('https://checkout.ingresso.com/?sessionId=88082092&partnership=home'), '88082092', 'link copiado direto do horário');
  assert.throws(() => idDoLink('https://www.ingresso.com/filme/duna'), e => /não de uma sessão/.test(e.message) && /horário/.test(e.message) && e.link === true);
  assert.throws(() => idDoLink('abc'), e => /página de assentos/.test(e.message) && e.link === true);
});

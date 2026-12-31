import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

// A página é tingida com a cor do cartaz por CSS (mix-blend-mode: overlay). Aqui a mesma conta é refeita
// para todas as cores possíveis de cartaz, porque a leitura vale mais do que combinar.
const css = readFileSync(new URL('../src/estilo.css', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const bloco = seletor => css.split('}').find(b => b.trim().startsWith(`${seletor}{`)) ?? '';
const variaveis = seletor => Object.fromEntries([...bloco(seletor).matchAll(/--([\w]+):(#[0-9a-f]{6})\b/g)].map(([, k, v]) => [k, [1, 3, 5].map(i => parseInt(v.slice(i, i + 2), 16) / 255)]));
const padrao = variaveis(':root'), neutras = variaveis('body.com-cartaz');
const numero = (seletor, expressao) => Number(bloco(seletor).match(expressao)?.[1]);

const mistura = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
// "overlay" da especificação de blending do CSS
const tingir = (base, cor) => base.map((b, i) => b <= .5 ? 2 * b * cor[i] : 1 - 2 * (1 - b) * (1 - cor[i]));
const limita = v => Math.min(1, Math.max(0, v));
/** O que sobra do cartaz depois do cinza por baixo (tingir, em app.js) e dos filtros. */
function tom(cor, reforco, teto) {
  const l = 128 / 255, luma = .3 * cor[0] + .59 * cor[1] + .11 * cor[2], c = cor.map(v => v + l - luma), min = Math.min(...c), max = Math.max(...c);
  const puro = c.map(v => min < 0 ? l + (v - l) * l / (l - min) : v).map(v => max > 1 ? l + (v - l) * (1 - l) / (max - l) : v);
  const cinza = .213 * puro[0] + .715 * puro[1] + .072 * puro[2];
  return puro.map(v => (limita(cinza + (v - cinza) * reforco) - .5) * teto + .5);
}
const linear = v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4;
const luz = c => .2126 * linear(c[0]) + .7152 * linear(c[1]) + .0722 * linear(c[2]);
const contraste = (a, b) => { const [x, y] = [luz(a), luz(b)].sort((p, q) => q - p); return (x + .05) / (y + .05); };

const passos = [0, .2, .4, .6, .8, 1], cartazes = passos.flatMap(r => passos.flatMap(g => passos.map(b => [r, g, b])));
for (const base of [.1, .3, .6]) for (const d of [.02, .06]) for (const i of [0, 1, 2]) for (const s of [1, -1]) cartazes.push([0, 1, 2].map(j => base + (i === j ? s * d : 0))); // quase cinza, como a média da maioria
const BRANCO = [1, 1, 1];

/** Menor contraste entre duas cores da página, para qualquer cartaz. */
function pior(frente, fundo) {
  const [, reforco, teto] = bloco('.tom').match(/filter:saturate\(([\d.]+)\) contrast\(([\d.]+)\)\s*$/).map(Number);
  return Math.min(...cartazes.map(cor => { const s = tom(cor, reforco, teto); return contraste(tingir(frente, s), tingir(fundo, s)); }));
}
const exige = (nome, frente, fundo, minimo) => { const v = pior(frente, fundo); assert.ok(v >= minimo, `${nome}: ${v.toFixed(2)} < ${minimo}`); };

test('a paleta com cartaz define as mesmas cores da paleta padrão, todas neutras', () => {
  assert.deepEqual(Object.keys(neutras).sort(), Object.keys(padrao).sort());
  for (const [k, c] of Object.entries(neutras)) assert.ok(c[0] === c[1] && c[1] === c[2], `${k} deveria ser cinza: a cor vem do cartaz`);
});
test('textos legíveis com qualquer cor de cartaz', () => {
  const { tinta, suave, fundo, painel, destaque, sobre } = neutras;
  exige('texto', tinta, fundo, 7); exige('texto no painel', tinta, painel, 7);
  exige('texto suave', suave, fundo, 4.5); exige('texto suave no painel', suave, painel, 4.5);
  exige('botão cheio', sobre, destaque, 4.5);
});
test('textos legíveis sobre o fundo do cartaz, mesmo se ele for todo branco', () => {
  const brilho = numero('.ambiente', /brightness\(([\d.]+)\)/), opacidade = numero('.ambiente', /opacity:([\d.]+)/);
  const claro = mistura(neutras.fundo, BRANCO.map(v => v * brilho), opacidade);
  exige('texto', neutras.tinta, claro, 7); exige('texto suave', neutras.suave, claro, 4.5); exige('vaga', neutras.vaga, claro, 4.5);
});
test('mapa distinguível com qualquer cor de cartaz', () => {
  const { vaga, ocupado, fundo, destaque, painel, h1, h2, h3 } = neutras;
  exige('vaga', vaga, fundo, 7); exige('vaga e ocupado', vaga, ocupado, 4);
  exige('ocupado', ocupado, fundo, 1.6); // discreto de propósito: a forma e o tamanho também mudam
  exige('linha do gráfico', destaque, painel, 4.5);
  exige('chance baixa e média', h2, h1, 1.6); exige('chance média e alta', h3, h2, 1.6); exige('chance baixa', h1, fundo, 1.6);
});
test('paleta padrão também é legível', () => {
  const { tinta, suave, fundo, painel, destaque, sobre } = padrao;
  for (const [a, b] of [[tinta, fundo], [suave, fundo], [suave, painel], [sobre, destaque]]) assert.ok(contraste(a, b) >= 4.5);
});
test('página inicial legível: na tela acesa, no botão e nos ingressos', () => {
  const { luz: tela, sombra, letra, letrasuave, veludo, erro, tinta, suave, fundo, ingresso, ouro } = variaveis('body.entrada');
  for (const [nome, a, b, min] of [['título', letra, tela, 7], ['título na borda da tela', letra, sombra, 7], ['texto', letrasuave, sombra, 4.5], ['botão', tela, veludo, 4.5], ['erro', erro, sombra, 4.5], ['link na tela', veludo, sombra, 4.5],
    ['ingresso', tinta, ingresso, 7], ['detalhe do ingresso', suave, ingresso, 4.5], ['monitorando', ouro, ingresso, 4.5], ['título da lista', tinta, fundo, 7], ['aviso legal', suave, fundo, 4.5]])
    assert.ok(contraste(a, b) >= min, `${nome}: ${contraste(a, b).toFixed(2)} < ${min}`);
});

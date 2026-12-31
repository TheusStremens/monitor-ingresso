import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { montar } from '../montar.js';

const pagina = () => montar();
test('a página é um arquivo só: sem módulos nem arquivos locais externos', () => {
  const p = pagina();
  assert.doesNotMatch(p, /^\s*(import|export) /m);
  assert.doesNotMatch(p, /(src|href)="(?!https:|data:|#)[^"$]/);
});
test('o código da página é válido', () => {
  const js = pagina().match(/<script type="module">([\s\S]*)<\/script>/)[1];
  assert.doesNotThrow(() => new Function(js));
});
test('index.html está atualizado com o código-fonte', () => {
  assert.equal(readFileSync(new URL('../index.html', import.meta.url), 'utf8'), pagina(), 'rode: npm run montar');
});
test('os módulos se ligam sem conflito de nomes ao serem juntados', () => {
  const js = pagina().match(/<script type="module">([\s\S]*)<\/script>/)[1];
  // Fora do navegador, só pode falhar quando o app procurar a página.
  assert.throws(() => new Function(`'use strict';${js}`)(), /document is not defined/);
});
test('a política de segurança só libera o próprio código e os endereços do ingresso.com', () => {
  const p = pagina(), js = p.match(/<script type="module">([\s\S]*)<\/script>/)[1];
  const csp = p.match(/http-equiv="Content-Security-Policy" content="([^"]+)"/)?.[1] ?? '';
  assert.ok(p.indexOf('Content-Security-Policy') < p.indexOf('<style>'), 'precisa vir antes do conteúdo');
  assert.ok(csp.includes(`script-src 'sha256-${createHash('sha256').update(js).digest('base64')}'`));
  assert.match(csp, /default-src 'none'/); assert.match(csp, /connect-src https:\/\/api\.ingresso\.com;/);
  assert.doesNotMatch(csp.replace(/style-src [^;]+/, ''), /unsafe|\*/);
});
test('nenhum serviço de terceiros nem código em atributos', () => {
  const p = pagina(); assert.doesNotMatch(p, /googleapis|gstatic/); assert.doesNotMatch(p, /<[^>]+\son\w+="/);
});
test('o aviso legal aparece em todas as telas, com a licença e o código', () => {
  const p = pagina(), rodape = p.match(/<footer[^>]*>([\s\S]*?)<\/footer>/)?.[1] ?? '';
  assert.ok(p.indexOf('<footer') > p.indexOf('</main>'), 'fora do main, que muda a cada tela');
  for (const trecho of [/sem fins comerciais/, /não tem vínculo/, /ingresso\.com/, /não se responsabiliza/, /sem garantias/]) assert.match(rodape, trecho);
  const links = rodape.match(/<a [^>]+>/g) ?? [];
  assert.equal(links.length, 2);
  for (const a of links) assert.match(a, /target="_blank" rel="noopener"/, 'sair da aba interromperia o monitoramento');
});
test('o GitHub Pages serve os arquivos como estão, e a licença é livre', () => {
  assert.ok(existsSync(new URL('../.nojekyll', import.meta.url)));
  assert.match(readFileSync(new URL('../LICENSE', import.meta.url), 'utf8'), /^MIT License/);
});
test('a entrada ensina a conseguir o link e leva ao ingresso.com em outra aba', () => {
  const ajuda = pagina().match(/<details class="ajuda"[\s\S]*?<\/details>/)?.[0] ?? '';
  assert.equal(ajuda.match(/<li>/g)?.length, 3);
  assert.match(pagina(), /href="https:\/\/www\.ingresso\.com\/" target="_blank" rel="noopener"/);
});

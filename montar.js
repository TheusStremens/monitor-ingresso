// Junta src/ em um único index.html, que o GitHub Pages publica e que também abre com dois cliques. Uso: npm run montar
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const ler = nome => readFileSync(new URL(`./src/${nome}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const MODULOS = ['analise', 'ingresso', 'banco', 'vigia', 'avisos', 'app']; // cada um só usa os anteriores

function modulo(nome) {
  const nomes = [];
  const codigo = ler(`${nome}.js`)
    .replace(/^import (\{.*?\}) from '\.\/(\w+)\.js';$/gm, 'const $1 = $$$2;')
    .replace(/^import \* as (\w+) from '\.\/(\w+)\.js';$/gm, 'const $1 = $$$2;')
    .replace(/^export ((?:async )?function|const) (\w+)/gm, (_, tipo, n) => { nomes.push(n); return `${tipo} ${n}`; });
  return `const $${nome} = (() => {\n${codigo}\nreturn { ${nomes.join(', ')} };\n})();`;
}

export function montar() {
  const js = MODULOS.map(modulo).join('\n\n').replace(/<\/script/gi, '<\\/script');
  const codigo = `\n${js}\n`;
  // O navegador só roda exatamente este código e só fala com o ingresso.com.
  const politica = ["default-src 'none'", `script-src 'sha256-${createHash('sha256').update(codigo).digest('base64')}'`, "style-src 'unsafe-inline'",
    'img-src data: https://ingresso-a.akamaihd.net', 'connect-src https://api.ingresso.com', "base-uri 'none'", "form-action 'none'"].join('; ');
  return ler('pagina.html').replace('/*POLITICA*/', () => politica).replace('/*ESTILO*/', () => ler('estilo.css')).replace('\n/*CODIGO*/\n', () => codigo);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  writeFileSync(new URL('./index.html', import.meta.url), montar());
  console.log('index.html atualizado');
}

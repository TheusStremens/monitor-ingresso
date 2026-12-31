// Guarda cada monitoramento no próprio navegador (localStorage).
export const PADRAO = { grupo: 2, area: null, limite: 30 };
const PREFIXO = 'monitor:';

const TIPOS = ['comum', 'cadeirante', 'acompanhante', 'obeso', 'mobilidade reduzida'];
const ESTADOS = ['livre', 'reservado', 'ocupado', 'bloqueado'];
const texto = x => typeof x === 'string', numero = Number.isFinite, nulo = x => x === null;
const lista = (x, f) => Array.isArray(x) && x.every(f);

/** Outros arquivos HTML do computador podem escrever no mesmo armazenamento, então nada lido dele é confiável. */
function valido(m, id) {
  const s = m?.sessao, c = m?.config;
  return /^\d{1,15}$/.test(id) && m?.id === id && s?.id === id && numero(s.inicio)
    && ['secao', 'filme', 'cinema', 'cidade', 'sala', 'tipo'].every(k => texto(s[k])) && (nulo(s.poster) || texto(s.poster))
    && numero(m.iniciado) && (nulo(m.encerrado) || numero(m.encerrado)) && (nulo(m.motivo) || texto(m.motivo))
    && Number.isInteger(c?.grupo) && (nulo(c.limite) || Number.isInteger(c.limite)) && (nulo(c.area) || lista(c.area, texto))
    && lista(m.assentos, a => texto(a?.id) && texto(a.rotulo) && numero(a.linha) && numero(a.coluna) && TIPOS.includes(a.tipo)) && m.assentos.length > 0
    && lista(m.leituras, numero) && lista(m.mudancas, x => Array.isArray(x) && numero(x[0]) && texto(x[1]) && ESTADOS.includes(x[2]));
}

export function criarBanco(armazem) {
  const ler = id => { try { const m = JSON.parse(armazem.getItem(PREFIXO + id)); return valido(m, id) ? m : null; } catch { return null; } };
  const completo = id => { const m = ler(id); return m?.leituras.length ? m : null; };
  const gravar = m => {
    try { armazem.setItem(PREFIXO + m.id, JSON.stringify(m)); }
    catch { throw new Error('O navegador não deixou salvar o histórico. Pode ser falta de espaço: apague monitoramentos antigos.'); }
  };
  const alterar = (id, f) => { const m = ler(id); if (m) { f(m); gravar(m); } };

  return {
    iniciar(sessao, assentos, t) {
      const antes = ler(sessao.id);
      gravar({
        config: PADRAO, iniciado: t, leituras: [], mudancas: [], ...antes, id: sessao.id, sessao,
        assentos: assentos.map(({ estado, ...planta }) => planta), encerrado: null, motivo: null,
      });
    },
    gravarLeitura: (id, t, assentos) => alterar(id, m => {
      const ultimos = new Map(m.mudancas.map(([, assento, estado]) => [assento, estado]));
      m.leituras.push(t);
      for (const a of assentos) if (ultimos.get(a.id) !== a.estado) m.mudancas.push([t, a.id, a.estado]);
    }),
    encerrar: (id, t, motivo) => alterar(id, m => { if (m.encerrado === null) Object.assign(m, { encerrado: t, motivo }); }),
    configurar: (id, config) => alterar(id, m => { m.config = config; }),
    apagar: id => armazem.removeItem(PREFIXO + id),
    listar() {
      const chaves = Array.from({ length: armazem.length }, (_, i) => armazem.key(i)).filter(k => k.startsWith(PREFIXO));
      return chaves.map(k => completo(k.slice(PREFIXO.length))).filter(Boolean).sort((a, b) => b.iniciado - a.iniciado);
    },
    historico: completo,
  };
}

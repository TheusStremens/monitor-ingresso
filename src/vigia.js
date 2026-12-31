import { analisar } from './analise.js';
import { idDoLink } from './ingresso.js';

const MIN = 60_000;
const ESPERA_MAXIMA = 15 * MIN;
const FALHAS_PARA_AVISAR = 3;
const CONFERIR_VENDAS_A_CADA = 5;

const agendarPadrao = (f, ms) => { const x = setTimeout(f, ms); return () => clearTimeout(x); };

/** Mantém o ciclo de leituras de cada sessão monitorada. */
export function criarVigia({ banco, site, avisar, manterAcordado, agora = Date.now, agendar = agendarPadrao, aoMudar = () => {} }) {
  const ativos = new Map();

  const intervalo = (sessao, falhas, esperar) => {
    const falta = sessao.inicio - agora(), base = falta <= 60 * MIN ? MIN : 2 * MIN;
    const ms = falhas ? Math.max(Math.min(base * 2 ** falhas, ESPERA_MAXIMA), esperar ?? 0) : base;
    return Math.max(0, Math.min(ms, falta));
  };
  const proxima = (id, esperar) => {
    const m = ativos.get(id);
    m.cancelar = agendar(() => ler(id, m), intervalo(m.sessao, m.falhas, esperar));
  };

  function ativar(id, sessao) {
    const m = { sessao, falhas: 0, sumiu: 0, leituras: 0, erro: null, avisados: new Set() };
    if (!ativos.size) manterAcordado(true);
    ativos.set(id, m);
    conferirAvisos(id, m, true); // o que já é verdade agora está na tela
    return m;
  }

  function encerrar(id, motivo) {
    const m = ativos.get(id);
    if (!m) return;
    m.cancelar?.();
    ativos.delete(id);
    banco.encerrar(id, Math.min(agora(), m.sessao.inicio), motivo);
    if (!ativos.size) manterAcordado(false);
    aoMudar(id);
  }

  /** Condições de aviso verdadeiras agora: chave -> texto. */
  function condicoes(id) {
    const h = banco.historico(id), { grupo, area, limite } = h.config, t = h.leituras.at(-1), fim = h.sessao.inicio;
    const sala = analisar(h, { t, fim }), alvo = analisar(h, { t, fim, grupo, area }), c = new Map();
    if (limite !== null && sala.vagas <= limite) c.set('limite', `Restam ${sala.vagas} vagas na sala.`);
    if (alvo.opcoes.quantas <= 3) c.set('opcoes', alvo.orientacao.motivo);
    if (sala.disparou) c.set('disparou', `O ritmo de venda disparou. Restam ${sala.vagas} vagas.`);
    return c;
  }
  function conferirAvisos(id, m, silencioso = false) {
    const c = condicoes(id);
    for (const [chave, texto] of c) if (!m.avisados.has(chave) && !silencioso) avisar(m.sessao.filme, texto);
    m.avisados = new Set(c.keys());
  }

  async function ler(id, m) {
    if (agora() >= m.sessao.inicio) return encerrar(id, 'A sessão começou.');
    let esperar;
    try {
      if (++m.leituras % CONFERIR_VENDAS_A_CADA === 0 && !(await site.buscarSessao(id)).aberta) {
        if (ativos.get(id) === m) encerrar(id, 'O site encerrou as vendas.');
        return;
      }
      const assentos = await site.buscarAssentos(id, m.sessao.secao);
      if (ativos.get(id) !== m) return;
      banco.gravarLeitura(id, agora(), assentos);
      m.falhas = 0; m.sumiu = 0; m.erro = null;
      conferirAvisos(id, m);
    } catch (e) {
      if (ativos.get(id) !== m) return;
      m.falhas++; m.erro = e.message; esperar = e.esperar;
      m.sumiu = e.status === 404 ? m.sumiu + 1 : 0;
      if (m.sumiu >= 2) return encerrar(id, 'O site deixou de mostrar essa sessão.');
      if (m.falhas === FALHAS_PARA_AVISAR) avisar(m.sessao.filme, 'O monitoramento está falhando. Vou continuar tentando, com mais intervalo.');
    }
    proxima(id, esperar);
    aoMudar(id);
  }

  return {
    async iniciar(link) {
      const id = idDoLink(link);
      if (ativos.has(id)) return id;
      const sessao = await site.buscarSessao(id);
      if (sessao.inicio <= agora()) throw new Error('Essa sessão já começou.');
      if (sessao.aberta === false) throw new Error('O site já encerrou as vendas dessa sessão.');
      const assentos = await site.buscarAssentos(id, sessao.secao);
      if (ativos.has(id)) return id;
      banco.iniciar(sessao, assentos, agora());
      banco.gravarLeitura(id, agora(), assentos);
      ativar(id, sessao);
      proxima(id);
      aoMudar(id);
      return id;
    },
    parar: id => encerrar(id, 'Você parou o monitoramento.'),
    configurar(id, mudancas) {
      const h = banco.historico(id);
      if (!h) throw new Error('Monitoramento não encontrado.');
      const { grupo, area, limite } = { ...h.config, ...mudancas };
      const inteiro = (n, min, max) => Number.isInteger(n) && n >= min && n <= max;
      const ids = new Set(h.assentos.map(a => a.id));
      if (!inteiro(grupo, 1, 10) || !(limite === null || inteiro(limite, 0, 2000)) || !(area === null || (Array.isArray(area) && area.every(x => ids.has(x)))))
        throw new Error('Configuração inválida.');
      banco.configurar(id, { grupo, area: area?.length ? area : null, limite });
      const m = ativos.get(id);
      if (m) conferirAvisos(id, m, true);
      aoMudar(id);
    },
    apagar(id) { encerrar(id, 'Apagado.'); banco.apagar(id); aoMudar(id); },
    ativo: id => ativos.has(id),
    falha: id => ativos.get(id)?.erro ?? null,
    /** Ao reabrir a página, continua o que estava em andamento. */
    retomarAbertos() {
      for (const { id, sessao, encerrado } of banco.listar()) {
        if (encerrado !== null || ativos.has(id)) continue;
        if (sessao.inicio <= agora()) { banco.encerrar(id, sessao.inicio, 'A sessão começou.'); continue; }
        const m = ativar(id, sessao);
        m.cancelar = agendar(() => ler(id, m), 0);
      }
    },
  };
}

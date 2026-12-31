// Leitura do ingresso.com. A API não é documentada: se o site mudar, o conserto é aqui.
// Só este endereço aceita leitura por uma página aberta como arquivo.
const API = 'https://api.ingresso.com/v1';
const ESPECIAIS = { Disability: 'cadeirante', Companion: 'acompanhante', Obese: 'obeso', ReducedMobility: 'mobilidade reduzida' };
const ESTADOS = { Available: 'livre', Reserved: 'reservado', Occupied: 'ocupado' };

/** Pôster só do servidor de imagens do ingresso.com; qualquer outro endereço é descartado. */
export const posterSeguro = u => typeof u === 'string' && /^https:\/\/ingresso-a\.akamaihd\.net\/[\w./%-]+$/.test(u) ? u : null;

export function idDoLink(texto) {
  const t = String(texto ?? '').trim();
  if (/^\d{1,15}$/.test(t)) return t;
  let mensagem = 'Isso não parece um link do ingresso.com. Copie o endereço da página de assentos e cole aqui.';
  try {
    const url = new URL(t), id = url.searchParams.get('sessionId');
    if (/(^|\.)ingresso\.com$/.test(url.hostname)) {
      if (/^\d{1,15}$/.test(id)) return id;
      mensagem = 'Esse link é do ingresso.com, mas não de uma sessão. Clique no horário do filme e copie o endereço da página de assentos.';
    }
  } catch { /* não é um link */ }
  throw Object.assign(new Error(mensagem), { link: true });
}

async function pedir(url, fetch) {
  let r;
  try { r = await fetch(url, { signal: AbortSignal.timeout(15_000), headers: { accept: 'application/json' } }); }
  catch { throw new Error('Não consegui falar com o ingresso.com. Confira a internet; se ela estiver boa, a sessão pode ter saído do ar.'); }
  if (!r.ok) {
    const segundos = Number(r.headers.get('retry-after'));
    throw Object.assign(new Error(`O ingresso.com respondeu com erro ${r.status}.`), { status: r.status, esperar: segundos > 0 ? segundos * 1000 : undefined });
  }
  try { return JSON.parse(await r.text()); } catch { throw formato(); }
}
const formato = () => new Error('O ingresso.com respondeu em um formato inesperado. O site pode ter mudado.');

export async function buscarSessao(id, fetch = globalThis.fetch) {
  let s;
  try { s = await pedir(`${API}/sessions/${id}`, fetch); }
  catch (e) { if (e.status === 404) e.message = 'O ingresso.com não encontrou essa sessão. Ela pode já ter saído do ar.'; throw e; }
  if (s?.hasSeatSelection === false) throw new Error('Essa sessão não tem lugar marcado, então não há mapa para acompanhar.');
  const inicio = Date.parse(s?.localDate), secao = s?.sections?.[0]?.id, imagens = s?.images ?? [];
  if (!inicio || !secao) throw formato();
  return {
    id, secao: String(secao), filme: s.event?.name ?? 'Sessão', cinema: s.theatre?.name ?? '', cidade: s.theatre?.address?.city ?? '',
    sala: s.location?.name ?? '', tipo: [...(s.typeDescription ?? []), s.subtitles?.name].filter(Boolean).join(', '), inicio,
    poster: posterSeguro((imagens.find(x => x.type === 'vertical') ?? imagens[0])?.url), aberta: s.released !== false && !s.blockMessage,
  };
}

export async function buscarAssentos(id, secao, fetch = globalThis.fetch) {
  const r = await pedir(`${API}/sessions/${id}/sections/${secao}/seats`, fetch);
  const assentos = (r?.lines ?? []).flatMap(l => l.seats ?? []);
  if (!assentos.length || assentos.some(a => !a.id || !a.status || !Number.isFinite(a.line) || !Number.isFinite(a.column))) throw formato();
  // O resto do app supõe a tela depois da última linha; quando ela vem antes, gira a sala.
  const lado = r.stage?.upperLeft?.line < Math.min(...assentos.map(a => a.line)) ? -1 : 1;
  return assentos.map(a => ({
    id: String(a.id), rotulo: String(a.label).toUpperCase(), linha: a.line * lado, coluna: a.column * lado,
    tipo: ESPECIAIS[a.type] ?? 'comum', estado: ESTADOS[a.status] ?? 'bloqueado',
  }));
}

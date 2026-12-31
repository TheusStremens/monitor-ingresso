export const MIN = 60_000;
export const T0 = Date.parse('2026-12-30T14:00:00-03:00');

// Uma sala pequena: cada texto é uma fileira. "." comum, "_" corredor, "c" cadeirante.
export function sala(...fileiras) {
  return fileiras.flatMap((texto, i) => [...texto].flatMap((ch, col) => ch === '_' ? [] : [{
    id: `${i}-${col}`, rotulo: `${String.fromCharCode(65 + i)} ${col + 1}`,
    linha: i, coluna: col, tipo: ch === 'c' ? 'cadeirante' : 'comum',
  }]));
}

export function historico(assentos, { minutos = 60, passo = 2, mudancas = [], inicial = {} } = {}) {
  const leituras = [];
  for (let m = 0; m <= minutos; m += passo) leituras.push(T0 + m * MIN);
  return {
    assentos, leituras,
    mudancas: [
      ...assentos.map(a => [T0, a.id, inicial[a.id] ?? 'livre']),
      ...mudancas.map(([m, id, estado]) => [T0 + m * MIN, id, estado]),
    ],
  };
}

/** Imita o localStorage. */
export function memoria(limite = Infinity) {
  const m = new Map();
  return {
    get length() { return m.size; }, key: i => [...m.keys()][i] ?? null, getItem: k => m.get(k) ?? null, removeItem: k => m.delete(k),
    setItem(k, v) { if (v.length > limite) throw new Error('QuotaExceededError'); m.set(k, String(v)); },
  };
}

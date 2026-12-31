// Avisos do navegador: notificação, som e faixa na página.
const permissao = () => globalThis.Notification?.permission ?? 'denied';
let audio = null;

/** O navegador só libera som depois de um clique; chamar em qualquer clique. */
export function liberarSom() {
  try { audio ??= new AudioContext(); if (audio.state === 'suspended') audio.resume(); } catch { audio = null; }
}

function tocar() {
  if (audio?.state !== 'running') return;
  [660, 880].forEach((frequencia, i) => {
    const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + i * .18;
    o.frequency.value = frequencia; o.connect(g).connect(audio.destination);
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.2, t + .02); g.gain.exponentialRampToValueAtTime(.0001, t + .4);
    o.start(t); o.stop(t + .45);
  });
}

export function criarAvisos(mostrarNaPagina) {
  return {
    permissao,
    pedir: async () => { try { await Notification.requestPermission(); } catch { /* navegador sem notificações */ } return permissao(); },
    avisar(titulo, texto) {
      mostrarNaPagina(`${titulo}: ${texto}`);
      tocar();
      if (permissao() !== 'granted') return;
      try { const n = new Notification(titulo, { body: texto }); n.onclick = () => { window.focus(); n.close(); }; } catch { /* celular exige outro formato */ }
    },
  };
}

/** Enquanto houver monitoramento e a aba estiver à vista, o computador não dorme por inatividade. */
export function criarVigilia() {
  let querer = false, trava = null;
  const pedir = async () => {
    if (!querer || document.visibilityState !== 'visible' || (trava && !trava.released)) return;
    try { trava = await navigator.wakeLock.request('screen'); if (!querer) trava.release(); } catch { trava = null; }
  };
  document.addEventListener('visibilitychange', pedir);
  return ligar => { querer = ligar; if (ligar) pedir(); else { trava?.release(); trava = null; } };
}

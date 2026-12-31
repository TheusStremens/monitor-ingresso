# Monitor de sessões

Acompanha as vagas de uma sessão do ingresso.com e ajuda a decidir se dá para esperar ou se é melhor comprar logo.

## Usar

1. Abra `monitor.html` com dois cliques. Não há nada para instalar.
2. Cole o link da página de assentos.
3. Deixe a aba aberta. Para encerrar, feche a aba.

## Bom saber

- As leituras param se a aba for fechada, se o computador dormir ou se a tampa do notebook for fechada. Ao reabrir, o que estava em andamento continua, e o gráfico mostra o período sem leitura.
- O app só lê o mapa de assentos. Não reserva nem compra nada, e não usa sua conta.
- As leituras são a cada 2 min, e a cada 1 min na última hora. Se o site falhar ou limitar, o app espaça as tentativas.
- O histórico fica no navegador em que você abriu o arquivo. Limpar os dados do navegador apaga o histórico.
- A API do ingresso.com não é documentada. Se o site mudar, o conserto é em `src/ingresso.js`.
- A orientação projeta o ritmo recente. Não é garantia.

## Desenvolver

O código fica em `src/` e vira um arquivo só com `npm run montar` (Node.js). `npm test` monta e roda os testes. Os termos do projeto estão em `CONTEXT.md`, e o protótipo da tela em `docs/`.

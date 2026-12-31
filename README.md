# Monitor de sessões

**Compro o ingresso agora ou dá para esperar?** Esta página acompanha os assentos de uma sessão do [ingresso.com](https://www.ingresso.com) e mostra com que rapidez eles estão saindo, quantos devem sobrar e quais são os mais disputados.

### [Abrir o Monitor de sessões](https://theusstremens.github.io/monitor-ingresso/)

Funciona direto no navegador, de graça, sem instalar nada e sem criar conta.

![Tela principal: a orientação "Pode esperar", o mapa da sala, os números e o gráfico de vagas](docs/imagens/visao-geral.png)

<sub>Os prints usam um filme, um cinema e vendas fictícios.</sub>

## Como usar

Use um computador com Edge, Chrome ou Firefox atualizado.

### 1. Abra o site

Entre em **[theusstremens.github.io/monitor-ingresso](https://theusstremens.github.io/monitor-ingresso/)**. Se quiser, salve nos favoritos: suas sessões ficam guardadas no navegador.

### 2. Copie o link da sessão

No [ingresso.com](https://www.ingresso.com), escolha o filme e o dia e clique no horário, no cinema que você quer. Quando aparecer o **mapa de assentos**, copie o endereço que aparece no navegador. Ele é parecido com este:

```
https://checkout.ingresso.com/assentos?sessionId=12345678
```

Não precisa escolher assento nem entrar na sua conta. O passo a passo também está na página inicial, em **Como conseguir o link**.

### 3. Cole o link e clique em Monitorar

Volte ao monitor e cole o link. As sessões que você já acompanhou ficam listadas embaixo.

![Página inicial em forma de sala de cinema: o campo para colar o link fica na tela, e as sessões salvas aparecem como ingressos](docs/imagens/inicio.png)

### 4. Deixe a aba aberta

Você pode usar outras abas e programas normalmente. A orientação aparece depois de **15 minutos** de leituras. Para receber avisos enquanto faz outra coisa, clique em **Ativar notificações**.

### 5. Pare quando quiser

Clique em **Parar monitoramento** ou feche a aba. O monitoramento também termina sozinho quando o filme começa.

Se você só fechar a aba, ele continua de onde parou quando a página for reaberta. Se clicar em parar, use **Retomar**.

## O que ele mostra

### A orientação

A frase grande na tela do cinema resume a situação:

| Orientação | O que significa |
|---|---|
| **Pode esperar** | No ritmo atual, ainda deve sobrar um bom número de vagas |
| **Compre logo** | A sala pode chegar perto de lotar, ou restam 3 opções ou menos para o seu grupo |
| **Sem lugares juntos** | Não há mais assentos vizinhos para o tamanho do seu grupo |
| **Ainda sem dados** | O monitoramento tem menos de 15 minutos |

É uma estimativa baseada nas vendas recentes, não uma garantia. A procura pode mudar de repente.

### Ritmo, previsão e gráfico

Veja quantas vagas restam, quantas saem por hora e quantas devem sobrar quando o filme começar. A previsão é uma faixa, e a parte sombreada do gráfico mostra essa faixa até o início da sessão.

![Números de vagas, ritmo e previsão ao lado do gráfico de vagas ao longo do tempo](docs/imagens/grafico.png)

### Regiões disputadas

Um mapa de calor da procura: quanto mais clara a cor, mais concorrida é aquela parte da sala.

![Mapa da sala com o centro e o fundo em cores claras, indicando muita procura](docs/imagens/regioes-disputadas.png)

### Chance de sair

Mostra quais vagas devem ser compradas antes das outras: chance baixa, média ou alta. É uma comparação entre os assentos da própria sala, não uma porcentagem.

![Mapa da sala com cada vaga pintada conforme a chance de sair](docs/imagens/chance-de-sair.png)

### Seu grupo e sua área

Vai com mais gente? Ajuste o número de pessoas em **−** e **+**. O app conta só assentos vizinhos, na mesma fileira e sem corredor no meio, e contorna a melhor opção.

Só aceita sentar em uma parte da sala? Arraste o mouse sobre os assentos para marcar sua área. A orientação passa a considerar só ela. No exemplo, a sala ainda tem muitas vagas, mas restam poucas opções para 3 pessoas na área marcada:

![Área marcada no centro da sala, com a orientação "Compre logo"](docs/imagens/area-e-grupo.png)

### Rever as vendas

Clique em **Rever as vendas** para assistir à sala enchendo desde o início do monitoramento, ou arraste a barra até um horário. **Voltar para agora** retorna ao momento atual.

![A sala como estava às 15:35, com a barra de tempo no meio](docs/imagens/replay.png)

### Avisos

Você escolhe com quantas vagas quer ser avisado. O app também avisa quando o ritmo dispara, quando sobram poucas opções para o seu grupo e quando o monitoramento falha.

O aviso aparece no topo da página, com som, e como notificação do computador se você tiver ativado. Use **Testar aviso** para conferir se está funcionando.

![Faixa clara no topo da página com o aviso "Restam 108 vagas na sala"](docs/imagens/aviso.png)

### As cores do filme

A página se veste com o tom do cartaz: alaranjada para Duna, esverdeada para Vingadores. Só o tom muda. O contraste é testado para qualquer cor de cartaz, para a leitura vir sempre primeiro. Se o cartaz não carregar, fica a paleta padrão.

## Entenda o mapa

| Símbolo | Significado |
|---|---|
| Quadrado claro | **Vaga:** assento comum à venda |
| Bolinha escura | **Ocupado:** já foi vendido |
| Círculo pela metade | **Reservado:** alguém está comprando; ainda pode voltar a ficar livre |
| Quadrado só com contorno | **Especial:** para cadeirante, acompanhante, pessoa obesa ou com mobilidade reduzida. É contado à parte |
| X | **Bloqueado:** o cinema retirou da venda |
| Contorno branco em volta da vaga | **Melhor opção** para o seu grupo |

Passe o mouse sobre um assento para ver os detalhes dele.

## Perguntas comuns

**Ele compra ou reserva o ingresso para mim?**
Não. Ele só lê o mapa de assentos. A compra continua sendo no ingresso.com.

**É seguro? Vocês veem meus dados?**
O app não pede senha, não usa sua conta e não envia seus dados a ninguém. O histórico fica só no seu navegador, e a página só se comunica com o ingresso.com e o servidor de pôsteres dele. O site é hospedado no GitHub Pages, e o GitHub pode registrar os acessos, como qualquer hospedagem.

**Posso fechar o notebook?**
Não. As leituras param se o computador dormir, se a tampa for fechada ou se a aba for fechada. Ao voltar, o monitoramento continua, e o gráfico mostra o período sem leitura.

**De quanto em quanto tempo ele atualiza?**
A cada 2 minutos, e a cada 1 minuto na última hora. Se o site falhar, ele espera mais antes de tentar de novo.

**Posso acompanhar mais de uma sessão?**
Sim. Clique em **Outras sessões** e cole outro link. Use uma aba só: ela cuida de todas.

**Meu histórico sumiu. Por quê?**
Ele não passa de um navegador para outro e é apagado se você limpar os dados do navegador.

**Posso usar sem o site?**
Sim. Baixe o [`index.html`](index.html) (botão **Download raw file**) e abra com dois cliques. É o mesmo app, mas o histórico do arquivo é separado do histórico do site. No Firefox, ele também muda se você trocar o arquivo de pasta ou de nome. No Edge, outros arquivos HTML abertos do seu computador conseguem ler esse histórico.

**Parou de funcionar. E agora?**
Confira a internet e se a sessão ainda abre no ingresso.com. Se abrir, o site pode ter mudado: o app usa um endereço dele que não é documentado e pode mudar sem aviso.

## Para quem desenvolve

O código fica em `src/`, sem dependências. O `index.html` é gerado, então não o edite direto: a política de segurança da página recusa código alterado.

```
npm run montar   # gera o index.html
npm test         # gera e roda os testes
```

| Arquivo | Papel |
|---|---|
| `src/analise.js` | Ritmo, previsão, orientação e mapas |
| `src/ingresso.js` | Leitura do ingresso.com. Se o site mudar, o conserto é aqui |
| `src/vigia.js` | Ciclo de leituras, falhas e avisos |
| `src/banco.js` | Histórico no navegador |
| `src/avisos.js` | Notificação, som e faixa |
| `src/app.js` | Tela |

O GitHub Pages publica a branch `main` a partir da raiz. Rode `npm test` antes de enviar, para o `index.html` ir atualizado.

Os termos do projeto estão em [CONTEXT.md](CONTEXT.md), e o protótipo da tela em [docs/prototipo-tela.html](docs/prototipo-tela.html).

## Aviso legal e licença

Projeto independente, gratuito e de código aberto, sem fins comerciais. Não tem vínculo, parceria, patrocínio ou endosso do ingresso.com, de redes de cinema, de distribuidoras ou de qualquer outra empresa. Nomes, marcas e cartazes pertencem aos seus respectivos titulares e são exibidos apenas para identificação.

As informações e previsões são estimativas, podem conter erros ou ficar indisponíveis e não garantem a disponibilidade de assentos. O projeto é oferecido no estado em que se encontra, sem garantias, e seu uso é de responsabilidade de quem o utiliza. Nos limites da lei, o autor não se responsabiliza por decisões, perdas ou danos decorrentes desse uso.

O código está sob a [licença MIT](LICENSE): use, copie, altere e distribua livremente, mantendo o aviso de copyright. A licença não abrange marcas, cartazes nem dados de terceiros.

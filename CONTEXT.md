# Monitor de Sessões

Acompanha, por um período escolhido pelo usuário, a ocupação de sessões de cinema vendidas no ingresso.com, para ajudar a decidir se vale comprar agora ou esperar.

## Language

### Sessão e acompanhamento

**Sessão**:
Uma exibição de um filme em uma sala, com data e horário definidos.
_Avoid_: Sala (é o espaço físico, que recebe várias sessões), horário

**Monitoramento**:
O período em que uma sessão é acompanhada, do momento em que o usuário o inicia até ele terminar. Várias sessões podem ser monitoradas ao mesmo tempo.
_Avoid_: Sessão (reservado para a exibição), rastreamento

**Leitura**:
O retrato do estado de todos os assentos de uma sessão em um instante.
_Avoid_: Snapshot, amostra, consulta

### Assentos

**Assento comum**:
Assento sem destinação especial, à venda para qualquer pessoa.
_Avoid_: Normal, regular

**Assento especial**:
Assento destinado a cadeirante, acompanhante, pessoa obesa ou com mobilidade reduzida. É contado separadamente dos comuns.

**Vaga**:
Assento comum disponível para compra. Assentos especiais e reservados não são vagas.
_Avoid_: Lugar livre, ingresso restante

**Reservado**:
Assento temporariamente retido, que ainda pode virar ocupado ou voltar a ser vaga. Não conta como venda.
_Avoid_: Ocupado, vendido

**Ocupado**:
Assento que já não pode ser comprado por ter sido vendido.
_Avoid_: Reservado, bloqueado

**Bloqueado**:
Assento retirado da venda pelo cinema, sem ter sido vendido.
_Avoid_: Ocupado

### Interesse e demanda

**Área de interesse**:
Conjunto de assentos que o usuário aceita, com o tamanho do grupo que precisa sentar junto. É opcional; sem ela, vale a sala inteira.
_Avoid_: Filtro, favoritos

**Opção para o grupo**:
Conjunto de vagas vizinhas na mesma fileira, sem corredor no meio, suficiente para o tamanho do grupo.
_Avoid_: Lugares juntos

**Ritmo**:
Quantidade de vagas que viram ocupadas por unidade de tempo em uma sessão.
_Avoid_: Taxa, velocidade

**Região disputada**:
Parte da sala com mais ocupação e ritmo maior que o restante, segundo o que já foi observado.
_Avoid_: Região quente

**Chance de sair**:
Estimativa relativa (baixa, média ou alta) de uma vaga ser ocupada antes das outras. Não é uma probabilidade.
_Avoid_: Probabilidade, porcentagem

**Orientação**:
A recomendação dada ao usuário a partir do ritmo e da previsão: pode esperar, compre logo ou ainda sem dados.
_Avoid_: Garantia, veredito

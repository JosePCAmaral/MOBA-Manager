# MOBA Manager: visão do jogo

O design completo da primeira versão está em [design-primeira-versao.md](design-primeira-versao.md).

Documento vivo com o que vamos resolvendo nas conversas. Última atualização: 31/12/2026.

- **Decidido**: pedido ou aprovado por você.
- **Proposta**: sugestão do Claude, ainda sem a sua aprovação.
- **Em aberto**: falta decidir.

## 1. Conceito

**Decidido**
- Jogo mobile de gerenciamento de times de MOBA, com modo carreira. Inspiração: World Soccer Champs.
- Ligas do mundo todo, em vários tiers, reconhecidas ou não como profissionais.
- O jogo vem com nomes fictícios. Data packs podem trazer outros nomes.
- Tudo é modificável por data pack: ligas, quantidade de times, times, jogadores, overs e campeões.

**Proposta**
- O jogo base é ele mesmo um data pack, no mesmo formato usado pelos mods.
- Formatos de competição também são dados: grupos, playoffs, MD3/MD5, acesso, rebaixamento e vagas internacionais.
- Campeões com visual e textos próprios, sem copiar arte, ícones ou descrições da Riot.

## 2. Dia de partida

A partida tem duas partes, **draft** e **jogo**. Cada uma pode ser simulada ou jogada, de forma independente.

| | Simulado | Jogado |
|---|---|---|
| **Draft** | O jogo decide com base nas preferências dos jogadores, na sinergia dos campeões e na qualidade da staff | Você escolhe e bane na sequência oficial, com opiniões dos jogadores no meio do draft |
| **Jogo** | Você escolhe o estilo agressivo, médio ou passivo | Você decide como o time joga em cada ponto de ação (lutar um barão, givar um dragão etc.) |

**Decidido**
- O jogo simulado tem dois tipos:
  - **Direto**: só simula e mostra o resultado.
  - **Assistido**: mostra o mapa com campeões, minions, torres, dragão e objetivos feitos.
- Direto, assistido e jogado usam o mesmo motor de simulação. Nenhum modo tem vantagem escondida.
- Uma partida jogada tem cerca de 6 a 10 decisões e dura por volta de 5 minutos.
- Você decide a jogada. Atributos, composição e ouro definem se ela dá certo.
- As opiniões dos jogadores podem estar erradas, e ignorá-las pode afetar a moral.
- No assistido dá para acelerar, pausar e trocar o estilo durante o jogo.
- As regras do draft vêm do data pack, incluindo o Fearless (campeões já usados na série ficam bloqueados).

## 3. Carreira: entre as partidas

**Decidido**: o menu da organização dá acesso a:

- **Elenco**: ver os jogadores.
- **Treino**: treino específico por jogador, com potencial e taxa de evolução.
- **Mercado**: venda e negociação de jogadores.
- **Base**:
  - acompanhar a evolução dos jogadores da base;
  - contratar jogadores da soloQ;
  - gerir os times academy e trainee e ver a competição que eles jogam;
  - criar esses times ou encerrá-los para cortar gastos.
- **Minha liga**: a competição que estamos disputando, com mais destaque, e estatísticas da liga e dos times.
- **Ligas do mundo**: todas as outras ligas, com as mesmas estatísticas.
- **Rankings**: de organizações e de ligas.
- **Finanças**: contabilidade da organização.

**Decidido**: tudo fica agrupado em cinco abas, para caber no celular:

| Aba | Conteúdo |
|---|---|
| Início | Próxima partida, calendário, mensagens e propostas |
| Time | Elenco, treino, staff |
| Mercado | Compra, venda, contratos, olheiros |
| Base | SoloQ, academy, trainee |
| Mundo | Minha liga (no topo), outras ligas, rankings |

Finanças abre pelo saldo, sempre visível no topo da tela.

**Decidido**: sistemas adicionais:

- **Staff**: contratar técnico, analista e olheiro. A qualidade deles já afeta o draft simulado.
- **Patches**: atualizações mudam a força dos campeões ao longo da temporada, o que muda o valor dos jogadores.
- **Potencial estimado**: você vê uma faixa (por exemplo, 78 a 88), e olheiros melhores a deixam mais precisa.
- **Contratos e janelas de transferência**: duração, salário, multa e risco de perder o jogador de graça.
- **Metas da diretoria**: cumprir gera verba e reputação; falhar pode levar à demissão.
- **Patrocínios**: contratos com metas, como fonte de receita.
- **Histórico**: títulos, recordes, prêmios e jogadores aposentados.

## 4. Continuidade entre temporadas

**Decidido**
- A motivação é evoluir o time e os jogadores, inclusive subindo talentos da própria base.
- Você pode aceitar propostas para gerir outro time ou escolher outro time para gerir.
- Você é um manager com reputação própria, separada da organização. Ela define quais times fazem propostas e quais aceitam a sua candidatura.

## 5. Data packs: celular e PC

**Decidido**
- Mudanças pequenas são feitas no celular, dentro do jogo. Mudanças grandes são feitas no PC.
- Os dois usam o mesmo formato de pack.

**Divisão** (definida pelo Claude, a seu pedido)

| | Celular | PC |
|---|---|---|
| **Jogadores** | Editar nome, foto, idade, posição, over, atributos e potencial; trocar de time; criar ou remover um jogador | Tudo, em massa |
| **Times** | Editar nome, sigla, cores, logo e orçamento | Criar, remover e mudar de liga |
| **Ligas** | Editar nome e logo | Criar, remover, quantidade de times, formato, calendário, acesso e rebaixamento, vagas internacionais |
| **Campeões** | Editar nome e imagem | Criar, remover, atributos e habilidades |
| **Regras** | - | Draft, Fearless, patches |

A regra: o celular **edita o que já existe**; o PC **muda a estrutura do mundo**. A exceção é criar ou remover um jogador avulso.

**Proposta**
- No PC, o pack é um zip com planilhas e imagens. Ao importar, o jogo confere tudo e aponta o arquivo e a linha de cada erro.
- As edições do celular ficam em uma camada separada, por cima do pack. O original não é alterado, e dá para desfazer ou compartilhar só as edições.
- Nomes e imagens podem mudar com a carreira em andamento. Overs, atributos e estrutura só valem para carreiras novas, para não quebrar o save.

## 6. Primeira versão

**Decidido**
- Entram todas as ligas de tier 1: equivalentes fictícios de LCK, LPL, LEC, LCS, CBLOL e LCP.
- Entram os torneios internacionais: equivalentes de First Stand, MSI e Worlds.
- O tier 2 vem depois, seguido dos demais tiers.

**Proposta**
- Enquanto não há tier 2, cada região tem uma liga academy simples, só simulada, para a aba Base funcionar desde o início.

## 7. Jogadores e campeões na simulação

**Decidido**: atributos, níveis de maestria e o improvisado em 75%. Os números ainda serão ajustados nos testes de balanceamento.

### Atributos (1 a 99)

| Atributo | O que afeta na partida |
|---|---|
| Rota | Vantagem de ouro e abates no início |
| Farm | Ouro ganho por minuto |
| Mecânica | Duelos e jogadas individuais |
| Teamfight | Lutas de equipe e posicionamento |
| Macro | Objetivos, rotações e visão |
| Comunicação | Coordenação e execução das decisões |
| Consistência | Quanto o desempenho varia de um jogo para outro |
| Pressão | Desempenho em playoffs, finais e jogos decisivos |

- O **over** é a média ponderada dos atributos, com pesos por posição. Exemplo: Macro pesa mais para o caçador, e Farm, para o atirador.
- Editar o over no celular ajusta os atributos juntos, mantendo o perfil do jogador.
- Além dos atributos, há três estados que mudam toda semana: **forma**, **moral** e **energia**.

### Pool de campeões

Cada jogador tem uma maestria de 0 a 100 por campeão:

| Nível | Maestria | Desempenho individual |
|---|---|---|
| Main | 90 a 100 | 100% |
| Confortável | 70 a 89 | 95% |
| Treinado | 40 a 69 | 88% |
| Improvisado | 0 a 39 | 75% |

- A maestria afeta Rota, Farm, Mecânica e Teamfight. Macro e Comunicação não mudam com o campeão.
- Por cima disso entra a força do campeão no patch atual, de cerca de -5% a +5%.
- Maestria sobe com treino e uso, e cai devagar sem uso. Treinar um campeão ocupa o espaço de treinar um atributo.

### Tamanho mínimo do elenco de campeões

No quinto jogo de uma série Fearless, 40 campeões já estão bloqueados. Somando 10 bans e 10 escolhas, são necessários pelo menos 60. Para sobrar opção em cada posição, a meta é cerca de 80.

## 8. Campeões

**Decidido**: o modelo abaixo. Campeões são descritos só por dados, sem habilidades programadas uma a uma, para que qualquer pessoa crie um novo pelo PC.

### Ficha do campeão

| Campo | Valores |
|---|---|
| Posição | Uma principal e, em alguns, uma secundária |
| Classe | Tanque, Lutador, Assassino, Mago, Atirador ou Suporte |
| Dano | Físico, mágico ou misto |
| Força por fase | Início, meio e fim, de 1 a 10 |
| Funções | Iniciação, Proteção, Explosão, Dano contínuo, Alcance, Resistência e Pressão lateral, de 0 a 10 |
| Dificuldade | 1 a 3. Quanto maior, mais devagar a maestria sobe |
| Traço | Um efeito especial, escolhido de uma lista pronta |

Exemplos de traço: **Bola de neve** (mais forte se abrir vantagem), **Escala** (cresce a cada minuto), **Caçador de monstros** (melhor em objetivos), **Presença global** (ajuda em lutas distantes).

### Planos de composição

A soma das funções dos cinco campeões define o plano do time. Cada plano leva vantagem sobre o seguinte:

| Plano | Vence | Por quê |
|---|---|---|
| Luta | Cerco | Alcança quem ataca de longe |
| Cerco | Proteção | Desgasta sem precisar lutar |
| Proteção | Captura | Salva o alvo isolado |
| Captura | Divisão | Pega quem está sozinho na rota |
| Divisão | Luta | Evita a luta de cinco e leva torres |

### O que o draft soma na simulação

- **Vantagem de plano** sobre o adversário.
- **Confronto de rota**, calculado pelas classes e pela força no início.
- **Sinergia**, calculada pelas funções (exemplo: Iniciação com Explosão), mais algumas duplas especiais definidas no pack.
- **Penalidades**: dano de um tipo só, ninguém resistente ou ninguém para iniciar.
- Somado, tudo isso vale no máximo cerca de 8% para mais ou para menos. A maestria e o patch entram à parte.

### Elenco inicial

80 campeões, com 16 por posição, e cerca de 25 deles jogáveis em uma segunda posição.

### Objetivos do mapa

Torres, minions e dragão são termos genéricos. Barão, Nexus e outros nomes ligados ao LoL ganham equivalentes próprios.

## 9. Nomes sem data pack

**Decidido**
- É um projeto pessoal, sem intenção de venda, para jogar no Android e no iPhone e compartilhar com alguns amigos.
- Sem data pack, times, ligas, jogadores e campeões têm nomes que remetem aos reais, como no World Soccer Champs.
- Cada item tem um ID fixo, então um data pack troca nomes e imagens sem mexer no resto.

**Proposta**
- Logos, imagens e textos são próprios, sem copiar arquivos da Riot ou dos times.
- Se um dia o jogo for publicado, mesmo de graça, os nomes de jogadores e campeões são revistos antes. A política da Riot também vale para projetos gratuitos e restringe as lojas de apps. Como os nomes são dados, a troca não exige mudar código.

## 10. Tecnologia

**Decidido**
- App web instalável: abre por link, vai para a tela de início e funciona offline no Android, no iPhone e no PC.
- Opções descartadas: app nativo com Flutter e motor Godot. Nos dois, distribuir para iPhone exige conta paga da Apple e build em Mac ou na nuvem.

**Definido pelo Claude**
- TypeScript com React. O motor da partida fica separado das telas, para ser testado e balanceado sozinho.
- Botão de exportar e importar carreira, porque o save fica no navegador.
- O editor completo de data packs é o mesmo site, aberto no PC.

## 11. Direção visual

**Decidido**
- Estilo **transmissão**: parece um campeonato ao vivo, com azul contra vermelho, cortes diagonais e placar forte.
- Jogadores aparecem como **figurinhas**.
- O jogo é usado com o celular **deitado**.

Telas aprovadas em [mockups/telas.html](mockups/telas.html):
- Menu das cinco abas na lateral esquerda.
- Na partida, mapa inteiro à esquerda e decisões à direita.
- No draft, um time de cada lado, com os campeões e as opiniões no centro.
- Se o celular estiver em pé, o jogo pede para virar. No iPhone, um app web não consegue travar a rotação sozinho.

## 12. Em aberto

- Nada pendente. O design foi aprovado em 31/12/2026; o próximo passo é o plano da etapa 1 (motor e dados).

## 13. Referências

- [Manual de data packs do World Soccer Champs](https://www.monkeyibrowstudios.com/worldsoccerchamps-dp-instructions/v88/instructions.html): CSVs e imagens em um zip, importado por link ao criar a carreira.
- [Política da Riot para projetos de fãs](https://www.riotgames.com/en/legal): proíbe o uso da propriedade intelectual dela em jogos e apps.
- [Teamfight Manager 2](https://store.steampowered.com/app/3009300/Teamfight_Manager_2/): o concorrente mais próximo, para PC.

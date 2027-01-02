# MOBA Manager: design da primeira versão

Status: **aprovado em 31/12/2026**.

Este documento descreve o que será construído. As conversas que levaram até aqui estão em [visao-do-jogo.md](visao-do-jogo.md), e as telas aprovadas, em [mockups/telas.html](mockups/telas.html).

O que está marcado com **[C]** foi decidido pelo Claude para completar o design. Pode ser mudado sem afetar o resto. Todos os números de balanceamento são pontos de partida.

## 1. Intenção

Um jogo de gerenciamento de times de MOBA para celular, com o espírito do World Soccer Champs: rápido de jogar, com carreira longa e um mundo que qualquer pessoa pode modificar. É um projeto pessoal, para jogar e compartilhar com amigos.

**Objetivos**
- Viver a carreira de um manager: evoluir jogadores, subir talentos da base, ganhar títulos e mudar de time.
- Draft e partida que podem ser jogados ou simulados, à escolha, a cada jogo.
- Todas as ligas de tier 1 e os três torneios internacionais.
- Mundo inteiramente editável por data packs.

**Fora da primeira versão**
- Tier 2 e abaixo, multiplayer, contas online, publicação em lojas, outros idiomas.

**O que seria um fracasso, mesmo funcionando**
- Partida jogada longa ou repetitiva.
- Um modo de jogo que dá mais resultado que os outros.
- Resultado que parece sorteio, sem o jogador entender por que ganhou ou perdeu.
- Conteúdo fixo no código, que um data pack não consegue mudar.
- Perder a carreira depois de uma atualização.

## 2. Abordagens consideradas

| Tema | Opções | Escolha |
|---|---|---|
| Tecnologia | App web instalável; Flutter; Godot | **App web.** Um código para Android, iPhone e PC. Nas outras, distribuir para iPhone exige conta paga da Apple e build em Mac ou na nuvem |
| Data packs | Só no celular; só no PC; os dois | **Os dois**, no mesmo formato. Celular edita o que existe; PC muda a estrutura |
| Nomes | Inventados; que remetem aos reais | **Que remetem aos reais** |
| Visual | Transmissão; álbum; quadro do técnico | **Transmissão**, com jogadores em figurinhas e celular deitado |
| Primeira versão | Um país; três regiões; todos os tier 1 | **Todos os tier 1** |
| Motor da partida **[C]** | Sortear só o resultado; simular por minuto com eventos; simular cada movimento | **Por minuto com eventos.** A primeira não dá o que mostrar no mapa; a terceira é lenta e difícil de balancear |

## 3. Mundo inicial

| Liga | Referência | Times |
|---|---|---|
| Liga Coreana | LCK | 10 |
| Liga Chinesa | LPL | 14 |
| Liga Europeia | LEC | 10 |
| Liga Norte-Americana | LCS | 8 |
| Liga Brasileira | CBLOL | 8 |
| Liga do Pacífico | LCP | 8 |

São **58 times**. Cada um tem 5 titulares, 2 reservas, 5 jogadores de academy e 5 trainees, ou seja, cerca de 990 jogadores. **[C]**

- Times, jogadores e campeões têm nomes que remetem aos reais. Logos, imagens e textos são próprios.
- Titulares seguem o cenário real no fim de 2026, de forma aproximada. Reservas e base são gerados.
- São 80 campeões, 16 por posição, com cerca de 25 jogáveis em uma segunda posição.
- As planilhas de times, jogadores e campeões passam pela sua revisão antes de serem dadas como prontas.

### Calendário do ano, em 48 semanas **[C]**

| Semanas | Fase |
|---|---|
| 1 a 8 | 1ª etapa: 5 de fase regular e 3 de playoffs |
| 9 a 10 | Copa de Abertura (First Stand) |
| 11 | Janela curta de transferências |
| 12 a 19 | 2ª etapa |
| 20 a 22 | Copa do Meio do Ano (MSI) |
| 23 a 24 | Janela de transferências |
| 25 a 32 | 3ª etapa |
| 33 a 34 | Preparação para o Mundial |
| 35 a 39 | Mundial (Worlds) |
| 40 a 48 | Pré-temporada: contratos, janela principal, novos talentos |

Na fase regular, um time joga no máximo duas séries por semana. Em playoffs e torneios, pode jogar mais.

### Formatos **[C]**

Os formatos são simplificações dos reais. **O jogador nunca escolhe formato, tamanho da série nem regras do draft: cada liga e cada torneio tem os seus, e só o data pack muda.** A lista abaixo é a do mundo base.

- **Fase regular:** todos contra todos em turno único, MD3. Na Liga Chinesa, dois grupos de 7.
- **Playoffs:** MD5 com dupla eliminação. Classificam 6 times; na Liga Chinesa, 8. Com 6 times, os quatro primeiros começam na chave superior, e o 5º e o 6º, na inferior.
- **Copa de Abertura, 8 times:** campeões da 1ª etapa, mais os vices da Coreia e da China. Dois grupos de 4 com dupla eliminação, semifinais e final, tudo MD5.
- **Copa do Meio do Ano, 11 times:** os dois finalistas da 2ª etapa de cada região; do Brasil, só o campeão. Os 6 campeões e um vice vão direto à chave de 8: o vice da região, entre as que têm duas vagas, mais bem colocada na Copa de Abertura. Os outros 4 vices disputam a última vaga em dupla eliminação. Tudo em MD5, e a chave também é de dupla eliminação.
- **Mundial, 19 times, com as regras da Riot em 2026:** 3 vagas para cada região e 2 para o Brasil. O campeão da Copa do Meio do Ano ganha uma vaga própria, desde que tenha ido aos playoffs da 3ª etapa, e a região do vice ganha mais uma.
  - **Entrada:** o último classificado de cada uma das 4 regiões mais fracas no ranking. Dupla eliminação em MD5, e só um passa. Em 2026 foram os últimos de Brasil, Pacífico, América do Norte e Europa.
  - **Fase suíça, 16 times:** 3 vitórias classificam, 3 derrotas eliminam. Séries que podem classificar ou eliminar são MD3; as outras, MD1. Na primeira rodada, times da mesma região não se enfrentam.
  - **Mata-mata, 8 times:** eliminação simples em MD5. Quem fez 3 a 0 enfrenta quem fez 3 a 2.
  - **Se o campeão da Copa do Meio do Ano não for aos playoffs [C]:** a vaga vai para o próximo da região dele em pontos. A Riot não publicou o que acontece nesse caso.
- **Classificação ao Mundial:** o campeão da 3ª etapa garante vaga. As demais saem da soma de pontos do ano, em que a 2ª etapa vale o dobro da 1ª, e a 3ª, o triplo. É uma simplificação: na realidade, cada região usa um método próprio.
- **Desempate:** confronto direto, saldo de jogos, tempo médio de vitória.
- **Academy e trainee:** cada região tem uma liga academy e uma copa trainee por etapa, em MD1 e sempre simuladas.
- **Tier 2:** uma liga com `tier` 2 ou mais pode existir sem competição. Os times dela servem para os treinos em equipe e para o amistoso, e não podem ser escolhidos na carreira. Tier 1 não tem rebaixamento nesta versão. O formato de dados já prevê acesso e rebaixamento.

## 4. Jogadores

### Atributos, de 1 a 99

Individuais: **Rota, Farm, Mecânica, Teamfight**. Coletivos: **Macro, Comunicação**. Mentais: **Consistência, Pressão**.

O over é a média ponderada, arredondada. Pesos em %: **[C]**

| | Rota | Farm | Mecânica | Teamfight | Macro | Comunicação | Consistência | Pressão |
|---|---|---|---|---|---|---|---|---|
| Topo | 20 | 14 | 16 | 14 | 12 | 8 | 8 | 8 |
| Caçador | 6 | 8 | 14 | 16 | 24 | 16 | 8 | 8 |
| Meio | 16 | 14 | 20 | 14 | 12 | 8 | 8 | 8 |
| Atirador | 14 | 20 | 18 | 20 | 6 | 6 | 8 | 8 |
| Suporte | 12 | 2 | 12 | 18 | 20 | 20 | 8 | 8 |

Editar o over soma o mesmo valor a todos os atributos, respeitando os limites, até chegar ao número pedido. O perfil do jogador é mantido.

### Maestria

| Nível | Maestria | Desempenho individual |
|---|---|---|
| Main | 90 a 100 | 100% |
| Confortável | 70 a 89 | 95% |
| Treinado | 40 a 69 | 88% |
| Improvisado | 0 a 39 | 75% |

Titulares começam com 5 a 12 campeões em Treinado ou acima. Jogar fora de posição reduz os atributos individuais em 15%. **[C]**

### Estados semanais **[C]**

- **Forma:** -3% a +3%, segue os últimos cinco jogos.
- **Moral:** -3% a +3%, muda com vitórias, tempo de jogo, contrato, promessas e opiniões ignoradas no draft.
- **Energia:** -6% a 0%, cai com jogos e treino intenso e sobe com descanso. Com duas séries por semana, o treino normal se paga, e o forte esgota em cerca de 8 semanas.

Forma e moral comparam o resultado com o esperado pelo over: vencer um time fraco vale pouco, e perder dele custa caro.

### Entrosamento

É do time, de 0 a 100, começa em 60 e muda o rendimento em campo de -1,5% a +1%. Sobe com treinos em equipe, mais contra times fortes. Cai um pouco toda semana e a cada titular diferente da última série oficial. Trocar um titular só compensa por alguém claramente melhor ou mais descansado.

### Evolução **[C]**

- Cada jogador tem um **potencial** verdadeiro, oculto. Você vê uma faixa, que olheiros melhores estreitam de ±10 até ±2. A faixa sempre contém o valor certo, mas ele pode estar em qualquer ponto dela.
- A evolução semanal depende da idade, da distância até o potencial, do foco de treino, do tempo de jogo e do técnico. Um jovem promissor bem treinado ganha de 3 a 6 pontos por ano, e quem tem de 21 a 24 anos, de 2 a 3. A subida só freia nos 3 últimos pontos antes do potencial. O treino forte rende 35% a mais que o normal. A ficha mostra quanto o over mudou na temporada.
- Crescimento forte até 20 anos, moderado até 24, estável até 26 e queda depois: cerca de 1 ponto por ano até 28, 2 até 30 e 3,5 em diante, até 12 pontos abaixo do potencial.
- Aposentadoria entre 28 e 36, com chance que cresce a cada ano e é maior para quem está sem time. Quem é mais novo e passa um ano inteiro sem time também pode deixar o jogo.
- Cada jogador tem um foco por semana: **um atributo, um campeão ou descanso**. A intensidade pode ser leve, normal ou forte.
- Maestria sobe com treino e jogos, conforme a dificuldade do campeão, e cai devagar após 8 semanas sem uso.

## 5. Campeões

Campeões são só dados: posição principal e secundária, classe, tipo de dano, força no início, meio e fim (1 a 10), sete funções (0 a 10), dificuldade (1 a 3) e um traço.

**Funções:** Iniciação, Proteção, Explosão, Dano contínuo, Alcance, Resistência, Pressão lateral.

**Traços iniciais [C]:**

| Traço | Efeito |
|---|---|
| Bola de neve | Mais forte com vantagem de ouro, mais fraco atrás |
| Escala | Ganha força a cada minuto após os 20 |
| Caçador de monstros | Melhor na disputa de objetivos |
| Presença global | Ajuda em lutas longe da própria rota |
| Demolidor | Derruba torres mais rápido |
| Sobrevivente | Morre menos em lutas perdidas |
| Executor | Converte melhor lutas vencidas em abates |
| Fortaleza | Reforça a defesa da base |
| Invasor | Mais forte em jogadas antes dos 10 minutos |
| Guardião | Protege o aliado com mais ouro |

### Planos de composição

Cada plano recebe uma nota a partir das funções somadas dos cinco campeões, e o plano do time é o de maior nota:

| Plano | Funções que contam | Vence |
|---|---|---|
| Luta | Iniciação, Explosão, Resistência | Cerco |
| Cerco | Alcance, Dano contínuo | Proteção |
| Proteção | Proteção, Dano contínuo | Captura |
| Captura | Explosão, Iniciação, Alcance | Divisão |
| Divisão | Pressão lateral, Resistência | Luta |

As notas são normalizadas pela média do elenco de campeões, para que nenhum plano seja favorecido.

### Efeito do draft

Vantagem de plano (até 3%), confrontos de rota (até 2%), sinergias (até 3%) e penalidades (até -4%) por dano de um tipo só, ninguém resistente ou ninguém para iniciar. A soma fica limitada a **±8%**. Patch e maestria entram à parte.

### Patches **[C]**

A cada 4 semanas, de 8 a 14 campeões mudam de 1% a 3%, sempre dentro de ±5% do valor original. Campeões muito escolhidos tendem a enfraquecer. O patch é anunciado uma semana antes e nunca muda no meio de um torneio.

## 6. Dia de partida

Antes de cada jogo, você escolhe **draft jogado ou simulado** e **partida jogada, assistida ou direta**. A escolha fica salva como padrão. Entre os jogos de uma série é possível trocar jogadores.

### Draft

- Três bans para cada lado, alternados; escolhas 1-2-2-1; dois bans para cada lado, começando pelo outro time; escolhas 1-2-1.
- A ordem de bans e escolhas, o Fearless e o tamanho da série vêm das regras da liga ou do torneio. O que segue é o padrão do mundo base.
- **Fearless** em MD3 e MD5: campeões escolhidos por qualquer time ficam bloqueados no resto da série.
- No primeiro jogo, o time de melhor campanha escolhe entre o lado do mapa ou a ordem de escolha. Nos seguintes, quem escolhe é o perdedor do jogo anterior. **[C]**
- Trocar campeões entre posições é permitido até o fim do draft.
- **Opiniões:** até duas por vez, de jogadores ou da staff. O jogador puxa para os campeões que domina ou de que gosta; o analista fala da composição e do rival. A chance de o conselho ser bom depende de Macro, no caso do jogador, e da qualidade, no caso da staff.
- Negar o pedido do mesmo jogador várias vezes seguidas reduz um pouco a moral, exceto se o time vencer.
- O tempo de 30 segundos é opcional e vem desligado. **[C]**
- **Simulado:** a IA pontua cada opção por força no patch, maestria, composição e bans contra a pool rival. A qualidade do técnico e do analista define quanto ela erra. Os times adversários usam a mesma IA.

### Motor da partida

O motor é uma função pura: recebe times, campeões, patch, regras, estilo e uma semente, e devolve os eventos e o resultado. A mesma entrada com as mesmas decisões gera sempre o mesmo jogo.

**A cada minuto [C]**
1. Cada jogador ganha ouro conforme Farm, confronto de rota e situação do mapa.
2. O motor sorteia eventos possíveis naquele momento: abate na rota, emboscada, torre, objetivo, luta.
3. Se surge um ponto de ação, cada time escolhe sua jogada.
4. O resultado atualiza ouro, abates, torres, objetivos e tempo de retorno dos mortos.

**Rendimento de um jogador**

```
individual = média dos atributos individuais relevantes na fase x maestria
coletivo   = média de Macro e Comunicação
rendimento = (0,5 x individual + 0,5 x coletivo)
             x força do campeão na fase x patch x (1 + forma + moral + energia)
```

- Força na fase: de 0,92 (nota 1) a 1,08 (nota 10).
- Consistência define o tamanho da variação sorteada para cada jogador no jogo. Pressão soma de -4% a +4% em playoffs, torneios e jogos decisivos.
- O time soma os rendimentos dos envolvidos na jogada, o efeito do draft e a vantagem de ouro, que tem retorno decrescente.
- Cada disputa é resolvida por probabilidade a partir da diferença entre os dois lados.

**Mapa:** três rotas, três torres por rota, base e **Núcleo**. Objetivos **[C]**: **Dragão** (a partir de 5 min; o quarto dá um bônus permanente), **Batedor** (dos 8 aos 18 min, ajuda a derrubar torres) e **Colosso** (a partir dos 20 min, fortalece o cerco). O jogo termina quando um Núcleo cai. Após os 40 minutos, as lutas decidem cada vez mais, para que nenhum jogo se arraste.

### Pontos de ação

De 5 a 7 por jogo, com no mínimo 2 minutos de jogo entre eles. Cada um tem de 2 a 4 opções, com risco e uma dica. Tipos iniciais:

- Plano dos primeiros minutos
- Emboscada: qual rota ajudar
- Dragão
- Batedor
- Mergulho sob a torre
- Colosso
- Pressão lateral
- Cerco à base
- Defesa da base
- Luta decisiva
- O que fazer depois de vencer uma luta

O **risco** mostrado vem da chance real, com um erro que diminui com a qualidade do analista. Alto fica abaixo de 45%, médio de 45% a 65%, e baixo acima disso.

Você escolhe a jogada; os jogadores executam. Comunicação baixa pode atrasar ou enfraquecer a execução, e o jogo diz quando isso acontece.

### Partida simulada

- O estilo agressivo, médio ou passivo muda quais opções a IA do seu time prefere. O agressivo varia mais; na média, os três têm chances parecidas.
- **Assistida:** mapa animado, com velocidades 1x, 2x e 4x, pausa e troca de estilo a qualquer momento. Em 1x, um jogo dura cerca de 3 minutos. **[C]**
- **Direta:** vai para o resultado.

**Depois do jogo**, em todos os modos: placar, gráfico de ouro, estatísticas por jogador, destaque da partida e **os três fatores que mais pesaram no resultado**.

### Metas de balanceamento

Medidas em testes automáticos, com milhares de jogos:

| Situação | Meta |
|---|---|
| Times iguais, cada lado | 50% ± 2 |
| Time com 5 de over a mais, um jogo | 65% a 75% |
| Time com 10 de over a mais, um jogo | 82% a 92% |
| Times iguais, um draft ótimo contra um ruim | 60% a 70% |
| Estilos, em times iguais | 48% a 52% cada |
| Cada plano de composição, no geral | 46% a 54% |
| Duração do jogo | Média de 28 a 34 min |
| Direto, assistido e jogado com as mesmas decisões | Resultado idêntico |
| Decisões humanas boas contra a IA média, em times iguais | Até cerca de 58% |
| Mesmo elenco, entrosamento 75 contra 60, um jogo | Até 53% |

Em uma carreira de 20 anos no automático (`npm run temporadas -- 20`):

Medido na etapa 3D, com duas sementes. O robô de `cuidar` e a escolha dos treinos são da 3C:

| Medida | Meta | Medido |
|---|---|---|
| Over médio dos titulares de tier 1 | Muda até 3 pontos desde o ano 1 | +2,4 e +1,9 |
| Distância entre a liga mais forte e a mais fraca | Muda até 3 pontos | -3,0 e -1,7 |
| Idade média dos titulares | 20 a 25 anos | 22,9 a 25,0 |
| Aposentadorias por ano | 20 a 70 | 17 a 73. Menos de 20 só no 2º ano |
| Transferências por ano entre times de tier 1 | 30 a 120 | 54 a 129. Mais de 120 só no 1º ano |
| Titulares formados na carreira, no ano 20 | Mais de 60% | 100% |
| Times com caixa negativo, folha acima de 90% ou posição vazia | Nenhum | Nenhum caixa negativo nem posição vazia. A folha do meu time passou um pouco do limite uma vez por semente, quando o orçamento caiu depois de um ano muito bom |
| Energia média ao entrar nas séries da fase regular | -3% a -0,5% | -0,57% e -0,56% |
| Forma e moral médias do melhor time de cada liga | Abaixo de +1,5% | Até 0,23% e 0,72% |
| Save no ano 20 | Até 5 MB | 3,64 MB |
| Cuidar da base e do mercado contra deixar no automático, 5 anos (`npm run cuidar`) | 2 a 6 pontos de over a mais | +1,4 em média, de -0,2 a 3,8, em 8 times, com um robô simples |
| Etapas vencidas pelo time de maior over, China e Europa | Sem meta. Decisão do usuário: fica como está | China 55% e 58%, Europa 50% e 40%. Antes da 3C: 93%/88% e 75%/63% |
| Escolher bem os treinos contra deixar com o técnico, um ano | Até 2 pontos de over a mais | Cerca de 0,2 |

Finanças, em 5 anos e 8 times, do mais pobre ao mais rico, três deles de tier 2 (`npm run financas`):

| Medida | Meta | Medido |
|---|---|---|
| Receita no automático, sobre o orçamento da planilha | 90% a 115% | 99% a 117%. Só os Leões do Norte passam de 115% |
| Domingos no vermelho | Nenhum | Nenhum |
| Lucro de eventos e produtos, escolhendo bem | 5% a 15% do orçamento | 6% a 15% |
| O mesmo, sem olhar a previsão e com a aprovação até 34 | Prejuízo | -2% a -8% |
| Over a mais ao cuidar das finanças e do mercado, contra só do mercado | 0,5 a 2 pontos | 1,3 em média, de 0,0 a 2,6 |
| Fãs depois de ganhar tudo / perder tudo por 5 anos | 1,5 a 3 vezes / 0,4 a 0,8 vez | 2,8 a 2,9 / 0,6 a 0,8 |
| Metas de patrocínio cumpridas | 35% a 65% | 36% no automático, 45% cuidando |
| Aprovação média | 35 a 70 | 44 a 67 |

Times de liga sem etapas não jogam séries: a aprovação e os fãs deles só mudam com eventos.

## 7. Carreira

### Começo

Você cria o manager, escolhe o data pack e **qualquer time**. Há três carreiras salvas em paralelo. **[C]**

**O jogo avança dia a dia, e uma temporada leva à outra.** O calendário do ano, em semanas, diz o que acontece em cada dia. "Avançar" passa os dias e para em jogos seus, propostas, contratos perto do fim e abertura de janelas.

### Abas

**Início:** próxima partida, resumo da liga, agenda e mensagens. O saldo no topo abre as finanças.

**Time**
- *Elenco:* figurinhas, titulares e reservas, atributos, maestrias, moral, contrato.
- *Treino:* individual, com foco e intensidade por jogador, potencial e taxa de evolução; e em equipe, contra outros times.
- *Staff:* técnico, analista e olheiro, com qualidade de 1 a 99. Nas janelas, dá para trocar cada função uma vez por alguém livre. Os melhores só aceitam times fortes, e cada um recebe um salário: 0,6% do orçamento médio da liga com qualidade 60, dobrando a cada 15 pontos.

**Mercado**
- Busca com filtros por posição, idade, over, liga, preço e fim de contrato.
- Compra: oferta ao clube, com até três rodadas de contraproposta, e depois acordo com o jogador (salário, duração, multa, promessa de titularidade).
- Venda: colocar à venda ou responder a propostas.
- Contratos de 1 a 3 anos. A 24 semanas do fim, o jogador pode acertar com outro time. Contratações só entram nas janelas.
- **Multa:** baixa, normal ou alta (1,5, 2 ou 3 vezes o valor de mercado). Quem paga a multa leva o jogador sem o clube aceitar. Multa maior encarece o salário.
- **Estrangeiros:** cada liga limita quantos jogadores de outra região cabem no elenco (`regras.csv`, 2 se não disser).
- **Dispensar:** o jogador sai na hora, e o time paga o salário até o fim do ano.
- **Revenda:** quem chegou em uma janela só recebe proposta de compra na próxima.
- **Direção:** quem não abre o Mercado joga normalmente. Ela renova, responde a pré-contratos, sobe jovens e traz quem está sem time. Nunca dispensa ninguém. Só compra de outro clube para uma posição que ficou bem fraca. Ela para de contratar na primeira negociação do jogador, e uma chave liga de novo.

**Base**
- *SoloQ:* cerca de 30 talentos por região, renovados a cada etapa, com dados incertos até serem observados. Dá para observar três por vez. Cada um leva de 3 a 6 semanas, conforme o olheiro, e as faixas de over e potencial se estreitam a cada semana. Os profissionais do tier 1 da região também aparecem no ranking, e um filtro separa talentos e profissionais.
- *Jogadores sem time:* dez por região, dois por posição, repostos na virada do ano. Ficam no Mercado.
- *Academy:* 5 a 7 jogadores de até 22 anos.
- *Trainee:* até 5 jogadores de 16 a 18 anos.
- Tabela e resultados das competições dos dois times, promoção e rebaixamento entre categorias.
- Criar um time tem custo inicial e semanal. Encerrar corta o custo, mas os jogadores ficam livres se não forem realocados.

**Mundo**
- *Minha liga*, em destaque: tabela, chave, jogos, estatísticas de times e jogadores, campeões mais usados.
- *Outras ligas e torneios*, com as mesmas telas.
- *Rankings* de organizações e de ligas, por resultados dos últimos dois anos, com mais peso nos torneios internacionais.
- *Histórico:* campeões, prêmios, recordes e aposentados.

### Treinos em equipe

Pedido do usuário. Além do treino individual, o time treina contra outros times.

- Todo dia sem série tem dois períodos de treino, manhã e tarde, de 4 horas cada. A exceção é a folga, no dia seguinte à última série da semana.
- Cada período pode ser **em equipe**, **individual** ou **folga**. O plano se repete toda semana. Sem plano, o técnico põe individual de manhã e equipe à tarde.
- As horas individuais aceleram a evolução: só individual rende cerca de 40% a mais, e só em equipe, cerca de 40% a menos.
- Durante as etapas, os adversários são times de tier 1 e tier 2 da **mesma região**.
- Em torneios internacionais, podem ser de **outras regiões**, conforme o local do torneio: treina-se com quem está lá e com os times da região que recebe o torneio.
- Exige dois dados novos no pack: o local de cada torneio e os times de tier 2.
- Não contam para tabela, pontos nem estatísticas oficiais.
- Sempre simulados. Dão entrosamento e maestria nos campeões usados, e cansam um pouco. Não mexem em forma nem moral. O técnico pode decidir os períodos e o adversário.
- A **sede** de cada torneio vem de `competicoes.csv`, uma região por ano, em rodízio.

### Finanças **[C]**

- **Já na 3C:** cada time tem um orçamento anual, pago por semana. Os salários e a base saem dele toda semana e não podem passar de 90%. Na virada, o caixa guarda no máximo um ano de orçamento. Os outros times continuam assim; o resto desta seção vale só para o meu.
- **Receitas:** cota da liga (70% do orçamento da planilha, ou 80% em liga sem etapas), patrocínios (perto de 23%), prêmios por colocação, eventos, produtos e vendas de jogadores.
- **Orçamento:** é o limite de gastos. Na virada, segue o que a org recebeu no ano, sem cair mais de 10% nem subir mais de 15%, entre uma e duas vezes o da planilha. Se cair, os contratos assinados continuam valendo.
- **Despesas:** salários, staff, academy, trainee, contratações.
- Salário anual de referência: R$ 120 mil com over 60, dobrando a cada 6 pontos e ajustado pela riqueza da liga. Valor de mercado: cerca de dois anos de salário, ajustado por idade, potencial e contrato.
- **Patrocínios:** três espaços (principal, camisa e apoio), com valor fixo e bônus por meta. Cada espaço vazio recebe três ofertas, da mais segura à mais ousada. Sem escolha em 3 semanas, a direção fica com a mais segura.
- Saldo negativo bloqueia contratações, eventos e produtos; renovar continua valendo. Após 8 semanas, a direção vende um jogador por semana com a janela aberta, sem deixar posição vazia.
- A tela mostra saldo, extrato por categoria e previsão até o fim da temporada.
- **Fãs e aprovação:** a org tem um número de fãs e uma aprovação de 0 a 100. Os fãs crescem com vitórias, títulos e jogadores famosos. A aprovação muda mais rápido, com resultados, contratações e vendas de ídolos.
- **Eventos:** encontro com fãs, torneio amador, transmissão especial. Custam dinheiro, têm data, e rendem conforme os fãs e a aprovação. Com a aprovação baixa, podem dar prejuízo.
- **Produtos:** camisa, mousepad, coleção de um jogador. Você escolhe o produto, a quantidade e o preço. As vendas dependem dos fãs e da aprovação, e o que sobra fica encalhado.
- Antes de confirmar um evento ou produto, a tela mostra o custo e uma faixa de retorno, sem valor exato.

### Diretoria, reputação e emprego

- Cada temporada tem de 2 a 4 metas, conforme a força do time. A confiança vai de 0 a 100, e abaixo de 20 vem um aviso; se não subir em 6 semanas, a demissão.
- A **reputação** do manager, de 0 a 100, sobe com títulos e metas cumpridas em relação ao tamanho do time.
- Você recebe propostas e pode se candidatar a outros times, que aceitam conforme a reputação. Sair no meio da temporada custa reputação.
- Ao ser demitido, você sempre recebe pelo menos três propostas. A carreira nunca termina à força.

### Outros times

Os times controlados pela IA renovam, compram, vendem, treinam e promovem jogadores com as mesmas regras de dinheiro. Todos mantêm pelo menos um jogador por posição.

## 8. Data packs

O jogo base é um data pack no mesmo formato dos outros.

### Formato

Um `.zip` com planilhas CSV em UTF-8 (separador vírgula ou ponto e vírgula) e imagens:

```
pack.json              id, nome, autor, versão, versão do formato, tipo
regioes.csv            staff.csv
ligas.csv              patrocinadores.csv
times.csv              campeoes.csv
jogadores.csv          sinergias.csv
maestrias.csv          nicks.csv         (nomes para jogadores gerados)
competicoes.csv        fases.csv         (formato, times, MD, avançam)
vagas.csv              calendario.csv    regras.csv
imagens/ligas/  imagens/times/  imagens/jogadores/  imagens/campeoes/
```

- Tudo tem **ID fixo**. As imagens têm o ID no nome, em `.webp`, `.png` ou `.jpg`.
- Pack **completo** substitui o mundo. Pack **parcial** altera só as linhas e colunas presentes; uma planilha com `id,nome` já troca nomes. A coluna `remover` apaga itens.
- **Regras por liga:** em `regras.csv`, uma linha sem liga vale para todas, e uma com liga muda só aquela regra naquela liga: `melhor_de` (1, 3 ou 5), `fearless` (sim ou nao) e `draft` (a ordem de bans e escolhas). Na carreira, uma fase em `fases.csv` pode ter as próprias, como playoffs em MD5.
- Tipos de fase: todos contra todos, grupos, suíço, eliminação simples e eliminação dupla. `vagas.csv` liga a posição em uma competição à entrada em outra, incluindo acesso e rebaixamento.
- Imagem ausente vira um escudo ou rosto gerado a partir das cores e do ID.

### Camadas

`jogo base` < `pack escolhido` < `edições do celular`. Desfazer uma edição volta ao pack. As edições podem ser exportadas como pack parcial.

Ao criar a carreira, o jogo guarda uma cópia do mundo. Mudanças posteriores de nomes e imagens valem para carreiras em andamento; overs, atributos e estrutura, só para novas.

### O que se edita em cada lugar

| | Celular | PC |
|---|---|---|
| Jogadores | Nome, foto, idade, posição, over, atributos, potencial, time; criar ou remover um | Tudo, em massa |
| Times | Nome, sigla, cores, logo, orçamento | Criar, remover, mudar de liga |
| Ligas | Nome e logo | Criar, remover, número de times, formato, calendário, vagas |
| Campeões | Nome e imagem | Criar, remover, atributos, funções, traço |
| Regras | - | Draft, Fearless, patches |

O editor do PC é o mesmo site em tela grande: tabelas editáveis, validação na hora e exportação em zip. Quem preferir pode usar Excel ou Google Planilhas.

### Importação e validação

- Importa um arquivo do aparelho. **Por link, só funciona se o site de hospedagem permitir;** Google Drive e similares costumam bloquear a leitura por outros sites. Nesse caso, o jogo orienta a baixar e importar o arquivo. **[C]**
- Antes de aplicar, mostra um resumo e os erros, com arquivo, linha e correção. Erros impedem a importação; avisos, não.
- Confere: IDs repetidos ou inexistentes, 5 posições por time, formatos possíveis, calendário sem conflito e campeões suficientes. O mínimo é `10 x (jogos da série - 1) + 20`, ou seja, 60 em MD5 com Fearless.
- Limites: 100 MB por pack e 2 MB por imagem. Textos são exibidos como texto, nunca como código.

## 9. Visual

- Celular deitado, com área de referência de 844 x 390. Em pé, o jogo pede para virar, porque o iPhone não permite travar a rotação de um app web.
- Menu das cinco abas à esquerda, respeitando a área da câmera. Partida e draft usam a tela toda, sem o menu.
- **Estilo Palco:** toda tela se passa em um ginásio com luzes e plateia, azul de um lado e vermelho do outro. Formas arredondadas, faixas curvas e hexágonos no lugar de blocos retos. Referência em `docs/mockups/versoes-visual.html`, versão A.
- **Cores:** fundo `#07131c`, painéis `#0c2230` e `#16384d`, azul `#1f7ae0`, vermelho `#d93a45` e dourado `#ffc93c` para a ação principal.
- **Som:** efeitos nos botões e trilha de fundo, criados pelo próprio jogo, sem arquivos. A música tem três níveis (desligada, baixa e alta), e tudo se cala com o jogo minimizado.
- **Times tocáveis:** na carreira, tocar em um time abre a ficha dele, com over, titulares, staff e títulos.
- **Fontes:** Barlow Condensed itálica em títulos e números, Barlow em textos. Ficam embutidas no app, para funcionar offline.
- **Ilustrações:** escudos, jogadores e campeões são desenhados a partir do ID e das cores. Uma imagem no pack substitui o desenho.
- **Mapa da partida:** quadrado, com três rotas, rio, dois covis, bases em cantos opostos e seis acampamentos por lado, no arranjo clássico do gênero. Referência em `docs/mockups/mapa-da-partida.png`.
- Azul e vermelho indicam os lados. Também há sigla ou posição, para não depender só da cor.
- Áreas de toque de pelo menos 44 px e texto de pelo menos 13 px.

## 10. Arquitetura **[C]**

TypeScript, React e Vite, sem servidor: tudo roda no aparelho.

| Módulo | Faz | Depende de |
|---|---|---|
| `motor` | Draft, simulação, IA da partida | Nada |
| `mundo` | Calendário, competições, evolução, mercado, finanças | `motor` |
| `pack` | Ler, validar, combinar e exportar packs | Nada |
| `save` | Guardar, exportar e migrar carreiras | `mundo` |
| `ui` | Telas | Todos |

- `motor`, `mundo` e `pack` não conhecem a interface e são testados sozinhos.
- Simulações rodam em segundo plano (Web Worker), para a tela não travar.
- **Save:** IndexedDB, automático a cada semana e entre os jogos de uma série. Mantém os dois últimos estados. Tem número de versão e migração a cada atualização. Exporta e importa em arquivo, e lembra de fazer cópia a cada temporada.
- **Desempenho:** avançar uma semana em até 2 segundos em um celular intermediário, e um jogo simulado em até 20 ms.
- **Atualização:** o app avisa quando há versão nova. Ela entra com o toque em Atualizar ou, depois de fechar tudo, na próxima abertura. Nunca troca com o jogo aberto sem o toque.
- **Falhas:** save corrompido volta ao estado anterior; armazenamento cheio avisa e oferece exportar.

**Testes:** unitários nas regras; estatísticos no balanceamento; uma simulação de 20 temporadas sem intervenção, para conferir se dinheiro, overs e elencos continuam saudáveis; e testes de tela nos fluxos principais.

## 11. Etapas

Cada etapa terá seu próprio plano e termina com algo que você pode usar.

| Etapa | Entrega | Pronta quando |
|---|---|---|
| **1. Motor e dados** | Formato do pack, mundo inicial, draft e simulação, com uma tela simples para confrontar dois times | As metas de balanceamento passam e você revisou as planilhas |
| **2. Dia de jogo** | Draft, partida jogada, assistida e direta, com o visual final, no celular | Uma MD5 completa funciona no Android e no iPhone |
| **3. Carreira** | Calendário, ligas, torneios, treino, mercado, base, finanças, emprego e save | As 20 temporadas simuladas passam e dá para jogar uma temporada inteira |
| **4. Data packs** | Importação, edições no celular e editor no PC | Um pack que cria uma liga nova é feito no PC e jogado no celular |

A etapa 3 é a maior e foi dividida em planos menores:

| Parte | Entrega | Situação |
|---|---|---|
| **3A** | Calendário, ligas, torneios e save | Pronta |
| **3B** | Treino, estados, evolução, staff e patches | Pronta |
| **3C** | Aposentadoria, soloQ, base, contratos e mercado | Pronta, falta jogar uma temporada no celular |
| **3D** | Finanças: orçamento, extrato, patrocínios, prêmios, salário da staff, fãs, eventos e produtos | Pronta, falta jogar uma temporada no celular |
| **3E** | Diretoria, reputação, propostas de emprego, prêmios e recordes | Por fazer |

## 12. Riscos

- **Balanceamento:** é o ponto mais difícil. Por isso o motor vem primeiro, com metas medidas.
- **Partida repetitiva:** a etapa 2 precisa ser jogada por você antes da carreira. Se cansar, mudamos os pontos de ação ali.
- **Volume de dados:** são 58 times, cerca de 300 titulares e 80 campeões. Os dados iniciais serão aproximados, e as planilhas facilitam a correção.
- **Save no navegador:** pode ser apagado pelo usuário ou pelo sistema. A exportação é a proteção.
- **Publicação:** se um dia o jogo for para lojas ou ficar aberto ao público, os nomes de jogadores e campeões precisam ser revistos antes, por causa da [política da Riot](https://www.riotgames.com/en/legal) e do direito de imagem dos jogadores.

## 13. O que fica a cargo de quem constrói

Bibliotecas auxiliares, estrutura interna dos arquivos, valores finais de balanceamento dentro das metas, textos das opiniões e mensagens, animações e o desenho das telas que não estão nos mockups, seguindo a seção 9.

## 14. Fontes sobre o cenário de 2026

- [Guia oficial da temporada](https://lolesports.com/en-US/season/115547545029543948/handbook): regiões, etapas e classificação para os torneios.
- [Abertura da temporada 2026](https://lolesports.com/en-US/news/season-start-2026-lol-esports): datas e vagas do First Stand.
- [Mudanças no MSI e no Mundial de 2026](https://lolesports.com/en-US/news/msi-and-worlds-updates): 19 times no Mundial, vagas por região e fase de entrada.
- [Mundial de 2026](https://en.wikipedia.org/wiki/2026_League_of_Legends_World_Championship): quem jogou cada fase e o formato da suíça.
- As fontes divergem sobre a Liga Europeia, 10 ou 12 times, por causa de convidados. Usamos 10.

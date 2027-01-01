# Etapa 3C, base e mercado: plano de implementação

> **Para agentes:** SUB-SKILL OBRIGATÓRIA: use superpowers:subagent-driven-development ou superpowers:executing-plans para implementar tarefa por tarefa. Os passos usam caixas (`- [ ]`) para acompanhamento.

**Objetivo:** renovar o mundo de uma temporada para a outra. Jogadores se aposentam, talentos surgem na soloQ, sobem pela base e mudam de time no mercado.

**Arquitetura:** a carreira ganha duas partes: `mercado` (dinheiro, contratos, negociações) e `base` (jovens, soloQ e as competições deles). Os jovens ficam fora de `mundo.jogadores` até subir, e por isso ranking, escalação e treino do time principal não mudam. As competições da base usam os formatos da 3A, com um placar calculado por fórmula, sem draft nem mapa.

**Tecnologias:** as mesmas da 3B. Nenhuma biblioteca nova.

**Design:** [design-primeira-versao.md](design-primeira-versao.md), seções 3, 4 (evolução), 7 (Mercado, Base, Finanças, Outros times), 8 e 10.

## O que entra agora

O mercado estava na 3D. A pedido do usuário, ele vem para a 3C.

| Parte | Entrega |
|---|---|
| **3C, bloco 1** (tarefas 1 a 7) | Aposentadoria, novos talentos, academy, trainee, soloQ com estatísticas, aba Base |
| **3C, bloco 2** (tarefas 8 a 11) | Comprar, vender, renovar, jogadores livres, times da IA negociando, aba Mercado |
| **3C, final** (tarefa 12) | Balanceamento e conferência dos dois blocos |
| **3D. Finanças** | Página de orçamento com extrato e previsão, fãs e aprovação, eventos e produtos, patrocínios, prêmios, salário da staff e saldo negativo |
| **3E. Manager** | Sem mudança: diretoria, reputação, propostas de emprego, prêmios e recordes |

O bloco 1 já é jogável sozinho.

## Decisões a confirmar

O plano segue a coluna do meio.

| Tema | Proposta | Por quê |
|---|---|---|
| Dinheiro antes das finanças | O `orcamento` de `times.csv` entra aos poucos, toda semana, e paga salários, base e contratações. Não dá para gastar o que não há | Sem dinheiro, contratar não teria custo |
| O que a soloQ mostra | **Números públicos sempre certos:** posição no ranking, pontos, jogos, vitórias, KDA e campeões. **Over e potencial em faixa**, que a observação estreita | Os números ajudam a escolher, mas enganam: a soloQ mede rota, farm e mecânica, e não Macro nem Comunicação |
| Observar talentos | O olheiro acompanha até 3 por vez, de 3 a 6 semanas cada, conforme a qualidade | Dá função ao olheiro e faz escolher em quem apostar |
| Jogos da base | Sempre simulados, com tabela, resultados e números de cada jovem | É o que o design pede, e não deixa o avanço dos dias mais lento |
| Estrangeiros | No máximo **2 por time** no elenco principal. `estrangeiros` em `regras.csv` muda o limite, por liga ou no geral | Sem limite, Coreia e China levariam todos os melhores |
| Contratos | De 1 a 3 anos, sempre até o fim da temporada | Um só momento do ano para acompanhar |
| Quem não mexe no mercado | A direção renova sozinha quem aceita ficar e cabe na folha, e a IA sobe um jovem se faltar alguém | Cuidar do time continua opcional |
| Multa | Quem paga a multa dispensa o acordo do clube. Vale também contra você | É o sentido da multa; uma multa alta encarece o salário |

## Restrições globais

- **Nunca executar `git commit` nem `git push`.** Nos pontos de commit, entregar título e descrição para o usuário.
- Identificadores em português, sem acentos. Textos para o jogador em português, com acentos.
- `src/motor`, `src/pack`, `src/dia` e `src/mundo` não importam React nem DOM, e não usam `Math.random` nem `Date`. `src/motor` não importa `src/mundo`.
- Nenhuma liga, competição, semana, janela, time ou nome fixo no código. Números de balanceamento só em `src/motor/constantes.ts`.
- A mesma carreira com as mesmas ações dá o mesmo resultado. O estado é só dados e sobrevive a JSON.
- **Cuidar do time é opcional:** sem abrir Base nem Mercado, a carreira funciona.
- Nenhuma tela mostra potencial nem chance exatos. Preço e salário na tela saem de `faixaPotencial`, nunca do potencial verdadeiro.
- Referência de 844 x 390; o essencial cabe em 740 x 330. Toque de 44 px, texto de 13 px, estilo Palco, `useTelaNova` em botões que tomam o lugar de outros.
- Nenhum texto afirma algo falso nem supõe o gênero de um jogador.
- Todo time tem sempre pelo menos um jogador por posição.
- Com a CPU 4x mais lenta: a semana mais cheia em até 2,4 s; a virada do ano, em até 1 s.
- Uma ação que muda elenco ou staff usa `mudarTime(f, true)`: não vale com a minha série em andamento.

## Foco de revisão

1. Fechar o jogo logo depois de contratar, vender ou subir alguém: o jogador está em um time só, e o dinheiro saiu uma vez (tarefa 10).
2. Vender, mandar para a academy ou perder o único jogador de uma posição: a ação é recusada ou a vaga é preenchida antes do próximo jogo (tarefas 4, 8 e 9).
3. Jogador que saiu do time ou se aposentou continua com nome nas estatísticas, no relatório e nas telas já abertas (tarefas 3 e 7).
4. Carreira da 3B, no meio do ano ou de uma série, sem contratos nem base: abre, continua a série e vira o ano (tarefas 2 e 12).
5. Encerrar a academy ou ficar com poucos jovens: a competição continua sem erro (tarefa 5).

## Arquivos

```
src/mundo/contratos.ts      salário, valor, caixa, folha, pagamento semanal
src/mundo/geracoes.ts       aposentadoria, criação de jovens e de staff
src/mundo/base.ts           academy e trainee: vagas, subir, descer, criar, encerrar
src/mundo/competicoesDaBase.ts   mundo e temporada da base, placar por fórmula
src/mundo/soloq.ts          ranking, números da semana, renovação, observação
src/mundo/negociar.ts       proposta ao clube, acordo com o jogador, livres, renovação
src/mundo/mercadoDaIA.ts    compras, vendas e propostas dos outros times
src/mundo/viradaDoAno.ts    a ordem de tudo o que acontece no fim do ano
src/ui/base/                TelaBase, Categoria, SoloQ, FichaJovem
src/ui/mercado/             TelaMercado, Busca, Negociacao, Contratos, Propostas
packs/base/nicks.csv        nomes dos jogadores gerados
```

## O estado novo

O formato inteiro nasce na tarefa 2, e a versão 4 do save não muda no meio da etapa.

```ts
// tipos.ts
Jogador.regiaoId: string                       // de onde ele é; conta para o limite de estrangeiros
type Categoria = 'academy' | 'trainee'
Mundo.nicks: string[]
Mundo.competicoesDaBase: (Competicao & { categoria: Categoria })[]
Regras.estrangeiros: number

// contratos.ts
interface Contrato { salario: number; fim: number; multa: number; titularidade: boolean }   // por ano; última temporada
interface Mercado {
  riqueza: Record<string, number>              // ligaId -> multiplicador dos salários, refeito a cada virada do ano
  caixa: Record<string, number>                // timeId -> dinheiro
  contratos: Record<string, Contrato>          // jogadorId; só de quem tem time
  preContratos: Record<string, { timeId: string; contrato: Contrato }>   // entram na virada do ano
  naoRenovar: string[]                         // os meus que escolhi deixar sair
  aVenda: string[]                             // os meus
  conversas: Record<string, Conversa>          // jogadorId; zeram quando a janela abre
  propostas: PropostaRecebida[]                // esperando a minha resposta
  movimentos: Movimento[]                      // os últimos 60
}
interface Conversa { rodadas: number; pedido: number; acordo: number | null; encerrada: boolean }
interface PropostaRecebida { id: string; jogadorId: string; timeId: string; valor: number; tipo: 'compra' | 'preContrato'; ate: number }  // semana absoluta
interface Movimento { semana: number; jogadorId: string; nick: string; de: string; para: string; valor: number }

// base.ts
interface NumerosSoloQ { pontos: number; jogos: number; vitorias: number; abates: number; mortes: number; assistencias: number; campeoes: Record<string, { jogos: number; vitorias: number }> }
interface Jovem extends Jogador {
  categoria: Categoria | 'soloq'               // na soloQ, timeId é ''
  progresso: Partial<Record<Atributo, number>>
  foco: Foco
  jogosNaSemana: number
  observado: number                            // 0 a 1
  soloq: NumerosSoloQ
}
interface Base {
  jovens: Jovem[]
  times: Record<string, Record<Categoria, boolean>>     // só tier 1; se a categoria existe
  temporadas: Record<Categoria, Temporada>
  observando: string[]                         // até 3
  relatorio: { jovemId: string; nick: string; texto: 'subiu' | 'saiu' | 'assinou' }[]    // da última virada
}
interface Aposentado { jogadorId: string; nick: string; posicao: Posicao; timeId: string; idade: number; over: number; temporada: number }

Carreira: + { mercado: Mercado; base: Base; aposentados: Aposentado[]; proximoId: number }
```

**Regras do estado**
- Uma pessoa está em `mundo.jogadores` ou em `base.jovens`, nunca nos dois. Jogador livre tem `timeId` vazio e fica sem contrato.
- Durante o ano, `mundo.jogadores` só cresce no fim da lista quando os dias passam. Só a virada do ano e as minhas ações tiram alguém. `Passo` depende disso.
- `acharPessoa(c, id): { nick: string; timeId: string } | null` procura nas duas listas e nos aposentados. Telas que mostram estatísticas usam essa função, e não `mundo.jogadores.find(...)!`.
- `Passo` ganha `mercado?` e `base?: Partial<Base>`, só com o que mudou.

## Os números

Valores de partida. A tarefa 12 mede e ajusta dentro das metas.

**Dinheiro**

```
salário  = 120.000 x 2^((over - 60) / 6) x riqueza da liga
riqueza  = 0,6 x soma dos orçamentos da liga / soma dos salários de referência dos times dela
valor    = 2 x salário x idade x (1 + 0,05 x (potencial estimado - over)) x contrato
```

- **Idade:** até 20, 1,5; 21 a 24, 1,25; 25 e 26, 1; 27 e 28, 0,7; 29 ou mais, 0,4.
- **Contrato restante:** último ano, 0,8, e 0,5 na segunda metade do ano (24 semanas no pack base); dois anos, 1; três, 1,15.
- **Toda semana:** entra 1/48 do orçamento (pela duração do ano no calendário) e saem salários e base. O caixa começa com 40% do orçamento.
- **Limites:** uma contratação não pode deixar o caixa negativo, nem salários e base acima de 90% do orçamento. Na virada, o caixa que passar de um orçamento fica com a organização.
- Com as planilhas atuais, a folha inicial dos times tier 1 vai de 49% a 70% do orçamento; no tier 2, chega a 80%. Nenhum começa fora do limite.

**Aposentadoria, na virada do ano**

| Idade | 28 | 29 | 30 | 31 | 32 | 33 | 34 | 35 | 36 |
|---|---|---|---|---|---|---|---|---|---|
| Chance | 6% | 10% | 18% | 28% | 40% | 55% | 70% | 85% | 100% |

Jogador sem time a partir de 25 anos: mais 30 pontos. Só se aposenta quem tem 28 ou mais, ou está sem time há um ano inteiro.

**Talentos**

| | Potencial, em média | Desvio | Idade |
|---|---|---|---|
| Base dos times | Over médio dos titulares da liga principal da região, menos 6 | 6 | 16 a 18 no trainee, 17 a 21 na academy |
| SoloQ | O mesmo, menos 9 | 7 | 16 a 20 |

Over inicial: potencial menos 22, 18, 14, 11, 8 ou 5, dos 16 aos 21 anos, com variação de 3.

**Base**

| | Tamanho | Idade | Criar | Manter por ano |
|---|---|---|---|---|
| Academy | 5 a 7 | até 22 | 2% do orçamento | 3% |
| Trainee | até 5 | 16 a 18 | 1% | 1,5% |

- O custo de manter já inclui os salários dos jovens. Quem sobe assina contrato de 2 anos pelo salário de referência.
- O elenco principal vai de 5 a 10 jogadores. Idade mínima: 17.

---

## Bloco 1: gerações e base

### Tarefa 1: Nomes, regiões e competições da base nas planilhas

**Arquivos:** criar `packs/base/nicks.csv`; modificar `packs/base/{competicoes,fases,vagas,regras,jogadores}.csv`, `src/tipos.ts`, `src/pack/{lerPack,lerCompeticoes}.ts`, `testes/fabricas.ts`, `testes/pack/{lerPack,lerCompeticoes,mundoBase,calendarioBase}.test.ts`.

**Produz:** `Jogador.regiaoId`, `Mundo.nicks`, `Mundo.competicoesDaBase`, `Regras.estrangeiros`, com os tipos da seção anterior.

**Planilhas**
- `nicks.csv`: coluna `nick`, com 600 nomes inventados, sem repetir jogadores do pack nem remeter a pessoas reais. Opcional.
- `jogadores.csv`: coluna opcional `regiao`; vazia, vale a da liga do time. `time` vazio passa a ser aceito, e então `regiao` é obrigatória.
- `competicoes.csv`: coluna opcional `categoria` (`academy` ou `trainee`; vazia é o time principal). São 36 linhas novas: por região e etapa, uma liga academy e uma copa trainee.
- **Academy:** todos contra todos em MD1, com os 4 melhores em mata-mata MD1. **Trainee:** dois grupos em MD1, com 2 de cada no mata-mata. Jogos na segunda e na terça, nas semanas da etapa: a academy usa as 8 (7 e 1), e a trainee, 7 (6 e 1), para as finais não caírem juntas.
- `regras.csv`: `estrangeiros`, 2. Opcional; sem ela vale 2.

**Regras**
- Linhas com `categoria` vão para `competicoesDaBase`. Elas exigem `liga`, recebem só os times dela (origem `liga`), não podem dar vaga a competições principais e não contam em "a liga não tem nenhuma competição".
- Conflito de semanas e etapa repetida são conferidos dentro de cada categoria.
- A primeira fase de uma competição da base precisa funcionar com um time a menos, porque o jogador pode encerrar a categoria: `avancam` até `times - 1`, e tipo `todos_contra_todos`.

- [ ] **Passo 1: testes que falham**
```ts
it('sem a coluna regiao, o jogador é da região da liga do time', …)
it('jogador sem time e sem região mostra arquivo, linha e correção', …)
it('competição com categoria não entra em mundo.competicoes', …)
it('academy e time principal podem jogar na mesma semana', …)
it('competição da base que não funciona com um time a menos é erro', …)
it('competição principal não aceita vaga vinda da base', …)
it('pack sem nicks.csv e sem categoria continua válido', …)
it('o pack base tem 600 nicks, sem repetir nenhum jogador', …)
it('cada região do pack base tem academy e trainee nas 3 etapas', …)
```
- [ ] **Passo 2:** rodar `npm test -- testes/pack` e ver os nove falharem.
- [ ] **Passo 3:** implementar o leitor e preencher as planilhas.
- [ ] **Passo 4:** rodar `npm run pack` e `npm test`. Esperado: tudo passa.
- [ ] **Passo 5: revisão do usuário** dos nomes de `nicks.csv`. Não bloqueia a tarefa 2.

**Ponto de commit.** Título: `feat - nomes, regiões e competições da base nas planilhas`

---

### Tarefa 2: Dinheiro, contratos e save novo

**Arquivos:** criar `src/mundo/contratos.ts`, `testes/mundo/contratos.test.ts`; modificar `src/mundo/{carreira,semana}.ts`, `src/save/formato.ts`, `src/ui/carreira/avancarDias.ts`, `src/motor/constantes.ts` (`MERCADO`), `testes/save/carreiras.test.ts`, `testes/ui/semana.test.tsx`.

**Produz:**
```ts
criarMercado(mundo: Mundo, semente: string, temporada: number): Mercado
salarioDeReferencia(over: number): number
salarioNaLiga(m: Mercado, over: number, ligaId: string): number
/** `potencial`: a estimativa de quem avalia, nunca o verdadeiro. */
valorDeMercado(c: Carreira, j: Jogador, potencial: number): number
gastoAnual(c: Carreira, timeId: string): number            // salários + base
podePagar(c: Carreira, timeId: string, p: { agora: number; porAno: number }): 'sim' | 'caixa' | 'folha'
pagarSemana(c: Carreira): Carreira                         // todos os times, na virada de domingo
completarCarreira(c: CarreiraLida): Carreira               // cria `mercado` e `base` se forem nulos
acharPessoa(c: Carreira, id: string): { nick: string; timeId: string } | null   // em consultas.ts
```

**Regras**
- Contratos iniciais: de 1 a 3 temporadas, sorteadas pela semente, com um terço terminando em cada ano.
- Migração 3 para 4: `mercado: null`, `base: null`, `aposentados: []`, `proximoId: 1`, `nicks: []`, `competicoesDaBase: []`, `estrangeiros: 2` e `regiaoId` pela liga. Depois da última migração, `completarCarreira` cria o que é nulo. Migrações futuras precisam aceitar `null` nesses dois campos.
- `base` só passa a ser criada na tarefa 4, e a soloQ, na 6. Até lá, `base` fica nula, e o resto do código aceita isso. `completarCarreira` também preenche a soloQ vazia, para uma carreira começada no meio da etapa não ficar sem ela.
- `CARREIRA.versaoSave` vai a 4. `DIA.versaoSave` não muda: a série em andamento continua.

- [ ] **Passo 1: testes que falham**
```ts
it('over 60 em liga de riqueza 1 custa 120 mil por ano, e 66 custa o dobro', …)
it('nenhum time do pack base começa acima de 90% do orçamento', …)
it('um ano de orçamento entra inteiro em semanasDoAno pagamentos', …)
it('podePagar recusa pelo caixa e pela folha, cada um com o seu motivo', …)
it('um terço dos contratos termina em cada um dos três primeiros anos', …)
it('carreira da versão 3 no meio de uma série abre e a série continua igual', …)
it('abrir a mesma carreira antiga duas vezes cria os mesmos contratos', …)
it('o passo leva o mercado só no dia em que ele mudou', …)
it('o passo leva jogadores novos, no fim da lista', …)
```
- [ ] **Passo 2:** rodar os três arquivos de teste e ver falhar.
- [ ] **Passo 3:** implementar.
- [ ] **Passo 4:** rodar `npm test`. Esperado: tudo passa, e os jogos da temporada continuam idênticos aos da 3B.

**Ponto de commit.** Título: `feat - dinheiro, salários e contratos dos times`

---

### Tarefa 3: Aposentadoria e gente nova

**Arquivos:** criar `src/mundo/geracoes.ts`, `src/mundo/viradaDoAno.ts`, `testes/mundo/{geracoes,viradaDoAno}.test.ts`; modificar `src/mundo/{carreira,evolucao,semana}.ts`, `src/motor/constantes.ts` (`GERACOES`), `src/ui/carreira/FimDoAno.tsx`, `src/ui/mundo/Estatisticas.tsx`, `testes/ui/carreira.test.tsx`.

**Produz:**
```ts
aposentar(c: Carreira): Carreira
criarJovem(c: Carreira, p: { regiaoId: string; posicao: Posicao; idade: number; categoria: Jovem['categoria']; timeId: string }): { jovem: Jovem; carreira: Carreira }
criarNick(c: Carreira, rng: Rng): string
renovarStaff(c: Carreira): Carreira
/** Base, depois livre, depois um jogador novo de over baixo. */
taparBuracos(c: Carreira, timeId: string): Carreira
virarAno(c: Carreira): Carreira                 // sai de carreira.ts
```

**Ordem da virada do ano:** títulos e histórico; todos fazem aniversário; aposentadorias; fim de contratos e renovações automáticas; entrada dos pré-contratos; subidas e saídas da base; novos talentos; staff nova; `taparBuracos` em todos os times; temporada nova. Cada tarefa seguinte preenche a sua linha.

**Regras**
- O id de quem é gerado é `g` mais `proximoId`. Ids nunca se repetem na carreira.
- `criarNick`: um de `mundo.nicks` que ninguém em atividade usa. Se acabarem, junta sílabas, sem número no fim.
- Posições sorteadas de modo que as menos numerosas na região saiam mais.
- Atributos e maestrias usam `gerarAtributos` e `gerarMaestrias`, que mudam de `src/pack/completar.ts` para `src/motor/jogador.ts`.
- `aposentados` guarda os 20 de maior over de cada ano, e todos os do meu time.
- Quem se aposenta sai de `mundo.jogadores`, do vestiário, dos titulares e dos contratos. As estatísticas do ano já foram apagadas nesse momento.
- **Staff:** 5% dos profissionais livres e dos empregados em times da IA deixam a profissão por ano, e entram outros tantos, livres, com qualidade de 45 a 92.
- **Fim do ano:** a tela lista as aposentadorias do meu time e as três mais importantes do mundo.
- `EVOLUCAO.quedaMaxima` passa de 4 para 12, porque agora os veteranos saem. A tarefa 12 confirma o número.

- [ ] **Passo 1: testes que falham**
```ts
it('ninguém se aposenta antes dos 28 com time, e ninguém joga depois dos 36', …)
it('depois de 10 viradas, todo time tem as cinco posições', …)
it('os ids gerados não se repetem em 10 anos', …)
it('com os nicks esgotados, o nome continua único', …)
it('quem se aposentou some dos titulares escolhidos e do vestiário', …)
it('todo ano há profissionais livres para contratar em cada função', …)
it('a mesma carreira virada duas vezes dá o mesmo mundo', …)
it('o fim do ano mostra quem se aposentou no meu time', …)
```
- [ ] **Passo 2:** rodar e ver falhar.
- [ ] **Passo 3:** implementar.
- [ ] **Passo 4:** rodar `npm test` e `npm run temporadas -- 5`. Esperado: sem erro.

**Ponto de commit.** Título: `feat - aposentadoria, novos talentos e staff nova a cada ano`

---

### Tarefa 4: Academy e trainee

**Arquivos:** criar `src/mundo/base.ts`, `testes/mundo/base.test.ts`; modificar `src/mundo/{semana,evolucao,viradaDoAno,contratos}.ts`, `src/motor/constantes.ts` (`BASE`).

**Produz:**
```ts
criarBase(c: Carreira): Base                    // todo time tier 1 começa com 5 na academy e 5 no trainee
subir(c: Carreira, jovemId: string, para: 'academy' | 'principal'): Carreira
descer(c: Carreira, jogadorId: string): Carreira           // do principal para a academy, até 22 anos
dispensar(c: Carreira, jovemId: string): Carreira          // sai da base e volta à soloQ da região
criarCategoria(c: Carreira, cat: Categoria): Carreira
encerrarCategoria(c: Carreira, cat: Categoria): Carreira   // quem ficou vai para a soloQ
motivoParaNao(c: Carreira, acao: AcaoDaBase): string | null   // o texto que a tela mostra
definirFocoDoJovem(c: Carreira, jovemId: string, foco: Foco): Carreira
type AcaoDaBase = { tipo: 'subir'; id: string; para: 'academy' | 'principal' } | { tipo: 'descer' | 'dispensar'; id: string } | { tipo: 'criar' | 'encerrar'; categoria: Categoria }
```

**Regras**
- Cada função acima lança erro quando `motivoParaNao` não é nulo.
- **Evolução:** a conta do time principal, com o técnico do time e intensidade normal. Jogar na base conta como jogar. Jovens não têm forma, moral nem energia.
- **Encerrar** só entre competições: com uma em andamento, a tela diz em que semana ela termina. **Criar** vale a qualquer momento, e a categoria entra na etapa seguinte.
- **Descer** é recusado se for o único da posição. Quem desce mantém o contrato, que continua pesando na folha.
- **Virada do ano, no meu time:** trainee que faz 19 vai para a academy, e academy que faz 23 sobe, se houver vaga. Sem vaga, sai. O relatório diz quem. Se eu não mexi na base no ano inteiro, as vagas são completadas com talentos gerados.
- **Virada do ano, na IA:** sobe quem já supera o reserva da posição. As vagas são completadas com talentos gerados.

- [ ] **Passo 1: testes que falham**
```ts
it('a carreira nova tem 10 jovens em cada time tier 1 e nenhum no tier 2', …)
it('subir tira da base e põe no elenco, com contrato de 2 anos', …)
it('com 10 no elenco, com menos de 17 anos ou com a folha cheia, subir diz por que não dá', …)
it('o único jogador da posição não pode descer', …)
it('encerrar a academy corta o custo na semana seguinte', …)
it('no meio da competição, encerrar diz em que semana dá', …)
it('jovem com potencial alto ganha de 3 a 6 pontos em um ano', …)
it('na virada, quem passou da idade sobe ou sai, e o relatório diz quem', …)
```
- [ ] **Passo 2:** rodar e ver falhar.
- [ ] **Passo 3:** implementar.
- [ ] **Passo 4:** rodar `npm test`. Esperado: tudo passa.

**Ponto de commit.** Título: `feat - academy e trainee, com evolução e subidas`

---

### Tarefa 5: Competições da base

**Arquivos:** criar `src/mundo/competicoesDaBase.ts`, `testes/mundo/competicoesDaBase.test.ts`; modificar `src/mundo/{carreira,viradaDoAno}.ts`.

**Produz:**
```ts
mundoDaBase(c: Carreira, cat: Categoria): Mundo        // só times com a categoria, jovens como jogadores
jogarDiaDaBase(c: Carreira): Carreira                  // chamada por avancarDia, antes das séries principais
simularPorFormula(config: ConfigSerie): ResumoSerie
numerosDoJovem(c: Carreira, jovemId: string): NumerosJogador | null   // soma do ano
```

**Regras**
- Reaproveita `criarTemporada`, `seriesDoDia` e `jogarDia`, com `mundoDaBase` no lugar do mundo. Uma `Temporada` por categoria, sem anos anteriores nem ranking guardado.
- `mundoDaBase` ajusta `times` da primeira fase para a quantidade de times com a categoria. O número do pack conta todos os times da liga, e `resolverVagas` falharia com um a menos.
- **Fórmula:** chance de vencer `1 / (1 + e^(-0,17 x diferença de over))`. Abates do time de 8 a 24, mais para quem vence. Cada abate vai para um jogador com peso em Mecânica, e cada assistência, em Teamfight e Macro. Campeões: os de maior maestria, sem repetir no jogo.
- Posição vazia é ocupada por um convidado de over 40, que não entra nas estatísticas. A tela da categoria avisa.
- As séries da base não aparecem nos placares do dia, não param o avanço e não contam em títulos principais.

- [ ] **Passo 1: testes que falham**
```ts
it('a temporada da base termina com um campeão em cada competição', …)
it('com a minha academy encerrada, a liga segue com um time a menos', …)
it('com um jovem só, o time joga com quatro convidados, fora das estatísticas', …)
it('em 2.000 jogos, 5 de over a mais vence de 65% a 75%', …)
it('a soma dos abates dos jogadores é o placar de abates', …)
it('os jogos do time principal são idênticos com e sem competições da base', …)
it('pack sem competições da base avança o ano inteiro', …)
```
- [ ] **Passo 2:** rodar e ver falhar.
- [ ] **Passo 3:** implementar.
- [ ] **Passo 4:** rodar `npm test` e `npm run temporadas -- 1`. Esperado: o tempo do ano cresce até 10%.

**Ponto de commit.** Título: `feat - ligas academy e copas trainee`

---

### Tarefa 6: SoloQ e observação

**Arquivos:** criar `src/mundo/soloq.ts`, `testes/mundo/soloq.test.ts`; modificar `src/mundo/{semana,base,staff,viradaDoAno}.ts`, `src/motor/constantes.ts` (`SOLOQ`).

**Produz:**
```ts
jogarSoloQ(c: Carreira): Carreira                      // os números da semana, na virada de domingo
renovarSoloQ(c: Carreira): Carreira                    // no fim de cada etapa da região
rankingDaSoloQ(c: Carreira, f: { regiaoId: string; posicao?: Posicao }): { jovem: Jovem; lugar: number }[]
estimativa(c: Carreira, j: Jovem): { over: Faixa; potencial: Faixa }      // Faixa = { de: number; ate: number }
observar(c: Carreira, jovemId: string, sim: boolean): Carreira
assinar(c: Carreira, jovemId: string, para: Categoria): Carreira
```

**Regras**
- São 30 talentos por região do pack com liga tier 1. A cada etapa, os 10 de pior pontuação e todos com 21 anos saem, e entram novos.
- **Números da semana:** de 15 a 40 jogos. A chance de vitória vai de 44% a 60%, pela nota `0,35 x Mecânica + 0,3 x Rota + 0,2 x Farm + 0,15 x Consistência`, comparada com a média da região, mais a sorte da semana. Vitória vale +18 pontos, e derrota, -18. Os jogos vão para os 5 campeões de maior maestria. Os números zeram a cada temporada, e quem entra começa com um histórico de 4 semanas.
- Os 10 jovens da minha base também jogam a soloQ e aparecem no ranking, com a marca do time. Os de outros times, não.
- **Estimativa:** sem observar, over em faixa de 12 pontos, e potencial, de 20. Com a observação completa, over exato e potencial como em `faixaPotencial`. A faixa sempre contém o valor verdadeiro e só estreita. Meus jovens contam como observados.
- **Observar:** até 3 por vez. Uma observação completa leva de 6 semanas, com olheiro 1, a 3, com olheiro 99. Parar mantém o que já se sabe.
- **Assinar** vale a qualquer momento, só com talentos da minha região. Exige vaga e idade da categoria.
- **A IA também contrata:** no fim de cada etapa, antes da renovação, cada time com vaga na base leva um talento, do mais forte ao mais fraco. Ela escolhe pela pontuação e pela faixa do olheiro dela.

- [ ] **Passo 1: testes que falham**
```ts
it('jogos, vitórias e campeões de cada talento batem entre si depois de 10 semanas', …)
it('maior mecânica dá mais pontos, e maior macro não muda nada', …)
it('a faixa contém o valor verdadeiro e nunca alarga ao observar', …)
it('olheiro 99 completa em 3 semanas, e olheiro 1, em 6', …)
it('o quarto talento não entra na observação', …)
it('assinar põe o talento na categoria e tira da soloQ', …)
it('assinar com 19 anos para o trainee, ou sem vaga, diz por que não dá', …)
it('cada região volta a 30 talentos depois da renovação', …)
it('quem está em observação e sai da soloQ libera o lugar', …)
```
- [ ] **Passo 2:** rodar e ver falhar.
- [ ] **Passo 3:** implementar.
- [ ] **Passo 4:** rodar `npm test`. Esperado: tudo passa.

**Ponto de commit.** Título: `feat - soloQ com estatísticas e observação de talentos`

---

### Tarefa 7: Aba Base

**Arquivos:** criar `src/ui/base/{TelaBase,Categoria,SoloQ,FichaJovem}.tsx`, `src/ui/base/base.css`, `testes/ui/base.test.tsx`; modificar `src/ui/carreira/{Menu,TelaCarreira,Semana,Inicio}.tsx`, `src/ui/time/{FichaJogador,FichaTime}.tsx`, `src/ui/mundo/Estatisticas.tsx`, `scripts/telas.mjs`.

**Telas**
- **SoloQ**, a primeira da aba:

```
[Todas] [Topo] [Caçador] [Meio] [Atirador] [Suporte]      Olheiro: 2 de 3 observando
 #  Jogador        Idade  Pontos  Jogos  Vitórias  KDA   Campeões     Over     Potencial
 1  Kaivor  Meio     17    1.284    212     57%     4,1   [] [] []   58 a 70   70 a 90   [Observar]
```

- **Ficha do talento:** os números da soloQ, os 5 campeões com jogos e vitórias, as faixas, Observar e Assinar. Uma frase diz que a soloQ não mostra Macro nem Comunicação. Depois de observar tudo, mostra os 8 atributos.
- **Academy** e **Trainee:** os jovens como figurinhas menores, com over, faixa de potencial, jogos, vitórias e KDA da competição. Na ficha: foco, subir, descer de categoria e dispensar. Ao lado: lugar na tabela, última partida e próxima. Encerrar pede confirmação e diz quanto economiza por ano.
- **Competição:** tabela, jogos e estatísticas com os componentes de `src/ui/mundo`.
- **Ficha do jogador do time principal:** ganha "Mandar para a academy", até 22 anos.
- **Ficha dos outros times:** lista os jovens, com nome, posição e idade.
- **Aviso no Início:** observação completa; jovem que já supera o reserva da posição.
- Feito assim: quem eu assino continua no ranking da soloQ, com a marca do time; não há descer da academy para o trainee; `telas.mjs` não ganhou as telas novas.
- Dispensar e encerrar pedem confirmação. Subir, não: dá para desfazer.

- [ ] **Passo 1: testes que falham**
```ts
it('o filtro de posição mostra só aquela posição e mantém o lugar no ranking', …)
it('sem observar, a ficha mostra faixas e nenhum atributo', …)
it('observar usa um dos três lugares, e com todos ocupados o botão explica', …)
it('assinar leva o talento para a academy e ele some da soloQ', …)
it('encerrar pede confirmação e mostra a economia', …)
it('com a série de hoje aberta, subir para o time principal fica desligado', …)
it('as estatísticas mostram o nome de quem desceu para a academy no meio do ano', …)
it('carreira antiga sem competições da base mostra os jovens e diz que não há jogos', …)
```
- [ ] **Passo 2:** rodar e ver falhar.
- [ ] **Passo 3:** implementar.
- [ ] **Passo 4:** rodar `npm test`, `npm run build` e `npm run telas`, e olhar as fotos. O menu, agora com mais uma aba, precisa caber em 330 px de altura, contando a do Mercado.
- [ ] **Passo 5: parada para o usuário testar** o bloco 1 no celular antes do bloco 2.

**Ponto de commit.** Título: `feat - aba Base, com soloQ, academy e trainee`

---

## Bloco 2: mercado

### Tarefa 8: Negociar

**Arquivos:** criar `src/mundo/negociar.ts`, `testes/mundo/negociar.test.ts`; modificar `src/mundo/{staff,viradaDoAno,desempenho,vestiario}.ts`, `src/motor/constantes.ts` (`MERCADO`).

**Produz:**
```ts
interface Termos { salario: number; anos: 1 | 2 | 3; multa: 'baixa' | 'normal' | 'alta'; titularidade: boolean }
janelaAberta(c: Carreira): boolean                          // a de staff.ts, exportada
buscar(c: Carreira, f: Filtros): { jogador: Jogador; valor: number; fim: number | null }[]
interface Filtros { texto: string; posicao?: Posicao; ligaId?: string; idadeMaxima?: number; overMinimo?: number; precoMaximo?: number; situacao?: 'livre' | 'ultimoAno' }
proporAoClube(c: Carreira, jogadorId: string, valor: number): { carreira: Carreira; resposta: 'aceita' | 'contraproposta' | 'encerrada' }
pedidoDoJogador(c: Carreira, jogadorId: string, t: Omit<Termos, 'salario'>): number
proporAoJogador(c: Carreira, jogadorId: string, t: Termos): { carreira: Carreira; resposta: 'aceita' | 'querMais' | 'encerrada' }
impedimento(c: Carreira, jogadorId: string): string | null   // antes de negociar: janela, vaga, estrangeiros, caixa, time fraco
renovar(c: Carreira, jogadorId: string, t: Termos): { carreira: Carreira; resposta: 'aceita' | 'querMais' | 'encerrada' }
naoRenovar(c: Carreira, jogadorId: string, sim: boolean): Carreira
transferir(c: Carreira, p: { jogadorId: string; para: string; valor: number; contrato: Contrato }): Carreira   // a única que troca o time de alguém
```

**Regras**
- **Clube:** pede o valor vezes 1 a 1,35, mais 30% por um titular. Aceita a partir de 90% do pedido. Até três rodadas: a cada uma, o pedido cai um terço do que falta até o mínimo. Oferta abaixo de 60% encerra a conversa até a próxima janela. Pagar a multa pula esta parte.
- **Jogador:** pede o maior entre o salário na minha liga e 90% do atual, vezes 0,95 a 1,15. Promessa de titularidade: -10%. Multa: 1,5, 2 ou 3 vezes o valor, e cada nível acima de baixa soma 5% ao salário. Até três tentativas; a promessa e a duração podem mudar entre elas.
- **Recusa de saída:** jogador com over 8 acima do over do meu time não vem nem renova. Livres aceitam até 12 acima.
- Os sorteios usam `semente:jogador:janela`. Fechar e abrir o jogo não muda a resposta.
- **Pré-contrato:** nas últimas 24 semanas, dá para acertar com quem está no último ano sem pagar o clube. Ele chega na virada.
- **Renovar** vale a qualquer momento com quem está no último ano ou no penúltimo. Na virada, a direção renova os meus sem decisão, com 2 anos e o salário pedido, dos titulares aos reservas, enquanto couber na folha.
- **`transferir`** move o jogador para o fim do elenco, cobra e paga os dois caixas, zera foco e semanas parado, mantém forma, energia e maestrias, limpa `titulares` e `aVenda`, chama `taparBuracos` no time que vendeu e anota o movimento.
- **Moral:** promessa de titularidade descumprida, com menos de 60% dos jogos em 8 semanas, tira 0,003 por semana. Salário abaixo de 70% da referência tira 0,001.

- [ ] **Passo 1: testes que falham**
```ts
it('oferta de 90% do pedido é aceita, e abaixo de 60% encerra até a próxima janela', …)
it('depois de três rodadas a conversa encerra', …)
it('reabrir a carreira e repetir a oferta dá a mesma resposta', …)
it('transferir deixa o jogador em um time só e conserva a soma dos dois caixas', …)
it('o time que vendeu o único da posição continua com as cinco posições', …)
it('fora da janela, sem vaga, com 2 estrangeiros ou sem dinheiro, cada impedimento tem seu texto', …)
it('pré-contrato só entra na virada, e o antigo time não recebe', …)
it('sem eu mexer, os titulares que aceitam ficar são renovados na virada', …)
it('quem marquei para não renovar fica livre', …)
it('o valor mostrado não muda quando só o potencial verdadeiro muda dentro da mesma faixa', …)
```
- [ ] **Passo 2:** rodar e ver falhar.
- [ ] **Passo 3:** implementar.
- [ ] **Passo 4:** rodar `npm test`. Esperado: tudo passa.

**Ponto de commit.** Título: `feat - negociação, renovação e jogadores livres`

---

### Tarefa 9: Os outros times no mercado

**Arquivos:** criar `src/mundo/mercadoDaIA.ts`, `testes/mundo/mercadoDaIA.test.ts`; modificar `src/mundo/{semana,carreira,viradaDoAno}.ts`, `src/motor/constantes.ts`.

**Produz:**
```ts
negociarDaIA(c: Carreira): Carreira                   // nos domingos com janela aberta
renovarDaIA(c: Carreira): Carreira                    // na virada
responderProposta(c: Carreira, id: string, resposta: 'aceitar' | 'recusar' | { pedir: number }): { carreira: Carreira; resposta: 'feito' | 'desistiu' }
porAVenda(c: Carreira, jogadorId: string, sim: boolean): Carreira
Parada: + { tipo: 'proposta'; ids: string[] } | { tipo: 'janelaAbriu' }
```

**Regras**
- Do time mais forte ao mais fraco, cada um procura reforço na posição em que mais ganha over. Só fecha com ganho de 3 pontos ou mais, dentro das regras de dinheiro, estrangeiros e recusa. Até 1 negócio por domingo e 2 por janela.
- Procura primeiro na própria base, depois livres, depois outros times.
- O tier 2 só contrata livres e jovens dispensados.
- A IA avalia potencial com a faixa do olheiro dela, e nunca com o valor verdadeiro.
- **Pelos meus jogadores:** nunca são levados sem aviso, a não ser pela multa. Chega no máximo 1 proposta por domingo, e 2 com alguém à venda. Ela vale até o domingo seguinte; sem resposta, é recusada. Pedir mais: o time aceita até 15% acima da oferta ou desiste.
- **Multa paga:** o aviso diz quem saiu e por quanto. Só acontece com jogador que aceita o outro time.
- **Pré-contrato de um meu:** aviso com uma semana para renovar.
- `avancarDia` para em dois casos: chegou uma proposta ou abriu a janela mais longa do calendário. Nas outras janelas, só o aviso no Início.

- [ ] **Passo 1: testes que falham**
```ts
it('depois de 3 anos, nenhum time tem caixa negativo, folha acima do limite, mais de 10 jogadores ou posição vazia', …)
it('nenhum time passa do limite de estrangeiros da sua liga', …)
it('ninguém aparece em dois times nem com dois contratos', …)
it('uma proposta por um jogador meu para o avanço, e sem resposta ela vence no domingo seguinte', …)
it('aceitar a venda do único da posição põe alguém no lugar antes do próximo jogo', …)
it('com a minha série aberta, a proposta espera', …)
it('fora da janela, nenhum jogador muda de time', …)
```
- [ ] **Passo 2:** rodar e ver falhar.
- [ ] **Passo 3:** implementar.
- [ ] **Passo 4:** rodar `npm test` e `npm run temporadas -- 5`. Esperado: sem erro, com transferências em todas as ligas.

**Ponto de commit.** Título: `feat - times da IA compram, vendem e fazem propostas`

---

### Tarefa 10: Aba Mercado

**Arquivos:** criar `src/ui/mercado/{TelaMercado,Busca,Negociacao,Contratos,Propostas}.tsx`, `src/ui/mercado/mercado.css`, `testes/ui/mercado.test.tsx`; modificar `src/ui/carreira/{Menu,TelaCarreira,useCarreira}.ts*`, `src/ui/nomes.ts` (`dinheiro(valor)`), `scripts/telas.mjs`.

**Telas**
- **No topo:** caixa, folha usada (por exemplo, "62% do orçamento") e a janela: aberta até a semana X, ou abre na semana X.
- **Buscar:** campo de nome e filtros de posição, liga, idade, over, preço e situação. A lista mostra over, idade, time, fim do contrato e valor. Começa nos livres e nos jogadores da minha liga que eu posso pagar.
- **Negociar**, em duas etapas na mesma folha: clube e depois jogador. Valores com botões de menos e mais, sem teclado. Mostra o pedido, as rodadas que restam e como ficam caixa e folha. A última tela resume tudo antes de assinar.
- **Contratos:** os meus, do fim mais próximo ao mais distante, com salário, multa e promessa. Ações: renovar, não renovar, pôr à venda.
- **Propostas:** as recebidas, com aceitar, recusar e pedir mais, e a lista das últimas transferências do mundo.
- Impedimentos aparecem como texto no lugar do botão.

- [ ] **Passo 1: testes que falham**
```ts
it('a busca por nome e posição combina os filtros', …)
it('comprar passa pelo clube e pelo jogador, e o elenco ganha o reforço', …)
it('um toque duplo em Assinar contrata uma vez só', …)
it('depois de contratar e reabrir a vaga, o jogador e o caixa estão certos', …)
it('com a série de hoje aberta, a tela explica e não deixa assinar', …)
it('recusar a proposta tira ela da lista e não muda o elenco', …)
it('fora da janela, a busca funciona e o botão diz quando abre', …)
```
- [ ] **Passo 2:** rodar e ver falhar.
- [ ] **Passo 3:** implementar.
- [ ] **Passo 4:** rodar `npm test`, `npm run build` e `npm run telas`, e olhar as fotos com as 5 abas no menu.

**Ponto de commit.** Título: `feat - aba Mercado, com busca, negociação e contratos`

---

### Tarefa 11: Avisos, fim do ano e histórico

**Arquivos:** modificar `src/ui/carreira/{Semana,Inicio,FimDoAno}.tsx`, `src/ui/mundo/{Historico,Mundo}.tsx`, `src/ui/time/{FichaJogador,FichaTime}.tsx`, `testes/ui/{carreira,mundo,time}.test.tsx`.

**Telas**
- **Início:** o caixa aparece no topo e abre o Mercado. Os avisos continuam em no máximo três, nesta ordem: proposta recebida, contrato de titular no fim, cansaço, observação completa, janela aberta, jovem pronto, patch, evolução.
- **Fim do ano:** quem saiu, quem chegou, quem renovou, quem subiu e quem se aposentou, só do meu time. Uma tela, com rolagem se precisar.
- **Mundo, Histórico:** aposentados por ano, com posição, último time e over final.
- **Ficha do jogador:** contrato, com salário e fim, e botão Renovar quando vale.
- **Ficha de outro time:** fim do contrato de cada jogador e atalho para negociar.

- [ ] **Passo 1: testes que falham**
```ts
it('uma proposta recebida vem antes de qualquer outro aviso', …)
it('tocar no aviso de contrato abre os contratos', …)
it('o fim do ano lista saídas, chegadas e aposentadorias do meu time', …)
it('o histórico mostra aposentados de um time que já não os tem', …)
it('da ficha de outro time dá para abrir a negociação de um jogador', …)
```
- [ ] **Passo 2:** rodar e ver falhar.
- [ ] **Passo 3:** implementar.
- [ ] **Passo 4:** rodar `npm test`, `npm run build` e `npm run telas`, e olhar as fotos.

**Ponto de commit.** Título: `feat - avisos do mercado, resumo do ano e aposentados`

---

### O que mudou nas tarefas 8 a 11

- **Riqueza das ligas:** é refeita a cada virada do ano, e não fixa. Fixa, metade dos titulares ficava sem contrato e as compras paravam em 4 anos.
- **Sem time:** quem está livre pede 80% do salário de referência, e 50% depois de começar uma temporada assim. Parado um ano inteiro, pode se aposentar desde os 20 anos.
- **Outros times:** contam como folga o salário do reserva que sai para o reforço entrar, e só renovam com reservas que custam até 5% do orçamento.
- **Talentos:** nascem 3 pontos abaixo do que nasciam (`GERACOES.talento`), porque o mercado concentra os melhores. Em 15 anos, o over médio muda 2,4 pontos.
- **Paradas:** há também `multaPaga`. Se uma fase acaba no mesmo domingo, a parada é a da fase, e os avisos do Início mostram o resto.
- **Fotos:** o `scripts/telas.mjs` não ganhou as telas novas. O layout foi medido sem imagens.

---

### Tarefa 12: Balanceamento e conferência final

**Arquivos:** modificar `scripts/temporadas.ts`, `src/motor/constantes.ts`, `README.md`, `docs/design-primeira-versao.md`.

| Medida, em 20 anos no automático | Meta |
|---|---|
| Over médio dos titulares tier 1 | Não muda mais de 3 pontos em relação ao ano 1 |
| Diferença de over entre a liga mais forte e a mais fraca | Não muda mais de 3 pontos |
| Idade média dos titulares tier 1 | De 20 a 25 anos |
| Aposentadorias por ano | De 20 a 70 |
| Titulares tier 1 que vieram da base ou da soloQ, no ano 20 | Mais de 60% |
| Times com caixa negativo, folha acima de 90% ou posição vazia | Nenhum |
| Transferências por ano entre times tier 1 | De 30 a 120 |
| Save no ano 20 | Até 5 MB |
| Cuidar bem da base e do mercado contra deixar no automático, 5 anos | De 2 a 6 pontos de over a mais |
| Energia, forma e moral | As metas da 3B |
| China e Europa: etapas do time de maior over | Registrar e comparar com 93%/88% e 75%/63%. Sem meta: decisão do usuário |

- [ ] **Passo 1:** acrescentar as medidas ao script, rodar `npm run temporadas -- 20` com duas sementes e ajustar os números até cumprir as metas.
- [ ] **Passo 2:** simular 3 anos a partir de carreiras reais da 3B: no começo, no meio de uma série e no fim do ano. Esperado: sem erro.
- [ ] **Passo 3:** medir, com a CPU 4x mais lenta, a semana mais cheia (até 2,4 s), o domingo de janela e a virada do ano (até 1 s, sem travar a tela). Se a virada passar disso, ela vai para o worker.
- [ ] **Passo 4:** rodar `npm test`, `npm run test:balanceamento`, `npm run build` e `npm run telas`.
- [ ] **Passo 5:** atualizar o README com as planilhas novas. No design: orçamento semanal, estrangeiros, multa, observação, a nova divisão das etapas e as metas medidas.
- [ ] **Passo 6: revisor independente**, no Opus, com aviso ao usuário antes, e correção do que for importante.
- [ ] **Passo 7: revisão do usuário.** Jogar uma temporada no celular: achar um talento na soloQ, subir alguém da base, contratar e vender.

**Ponto de commit.** Título: `fix - balanceamento e conferência final da base e do mercado`

## Parte pronta quando

- Dá para achar um jovem na soloQ pelos números, observar, assinar, treinar na base e usar no time principal.
- Dá para comprar, vender e renovar, e os outros times também negociam.
- Quem não abre Base nem Mercado joga a carreira normalmente.
- Vinte anos simulados cumprem as metas da tarefa 12.
- Uma carreira da 3B continua de onde parou.

# Etapa 3B, elenco e treino: plano de implementação

> **Para agentes:** SUB-SKILL OBRIGATÓRIA: use superpowers:subagent-driven-development ou superpowers:executing-plans para implementar tarefa por tarefa. Os passos usam caixas (`- [ ]`) para acompanhamento.

**Objetivo:** cuidar do time entre os jogos: escalar, treinar cada jogador, treinar contra outros times, trocar a staff e ver o elenco evoluir de uma temporada para a outra.

**Arquitetura:** a carreira ganha o `vestiario`, com tudo o que muda na semana: forma, moral, energia, focos, entrosamento, patch. Funções puras em `src/mundo` o atualizam depois de cada série e no fim de cada domingo. O motor já aceita forma, moral e energia; recebe o entrosamento e a troca de titular. Os times da IA seguem as mesmas contas, com escolhas automáticas.

**Tecnologias:** as mesmas da 3A. Nenhuma biblioteca nova.

**Design:** [design-primeira-versao.md](design-primeira-versao.md), seções 4, 5 (patches), 6 (trocas), 7 (aba Time, treinos em equipe) e 10.

## Decisões a confirmar

O design deixou estes pontos em aberto. O plano segue a coluna do meio.

| Tema | Proposta | Por quê |
|---|---|---|
| O que o treino em equipe dá | **Entrosamento**, uma nota de 0 a 100 do time, e maestria nos campeões usados | Dá um motivo próprio para treinar contra outros, sem repetir o treino individual |
| Jogar ou assistir ao treino | **Só simulado**, com o placar e os campeões | São até dois por semana; jogar todos cansaria. Dá para abrir depois, porque o amistoso já existe |
| Tier 2 | **4 times por região, 24 no total**, com jogadores próprios, sem liga nem jogos oficiais | É o bastante para os treinos, e a liga tier 2 futura usa os mesmos times |
| Reservas | **2 por time, na planilha**, só na própria posição | Você revisa e edita os nomes, como fez com a staff |
| Contratar staff sem dinheiro | Uma troca por função em cada janela; os melhores só aceitam times fortes | Finanças só chegam na 3D. Sem limite, todos teriam a melhor staff |
| Queda dos veteranos | Ninguém cai mais de 8 pontos abaixo do potencial | Aposentadoria e novos talentos só chegam na 3C. Sem o piso, o mundo inteiro enfraqueceria |

**Limites conhecidos até a 3C:** jogadores fazem aniversário, mas ninguém se aposenta. Contrato e promessas entram na moral só na 3D.

## Restrições globais

- **Nunca executar `git commit` nem `git push`.** Nos pontos de commit, entregar título e descrição para o usuário.
- Identificadores em português, sem acentos. Textos para o jogador em português, com acentos.
- `src/motor`, `src/pack`, `src/dia` e `src/mundo` não importam React nem DOM, e não usam `Math.random` nem `Date`. `src/motor` não importa `src/mundo`.
- Nenhuma liga, torneio, sede, semana ou time fixo no código. Números de balanceamento só em `src/motor/constantes.ts`.
- A mesma carreira com as mesmas ações dá o mesmo resultado. O estado é só dados e sobrevive a JSON.
- `atributos` são sempre inteiros de 1 a 99; a fração fica em `progresso`. Maestria tem uma casa decimal e aparece arredondada para baixo.
- **Cuidar do time é opcional:** sem tocar na aba Time, o técnico decide tudo, e a carreira funciona como antes.
- Referência de 844 x 390; o essencial cabe em 740 x 330. Toque de 44 px, texto de 13 px, estilo Palco, `useTelaNova` em botões que tomam o lugar de outros.
- Nenhum texto afirma algo falso. A chance exata e o potencial exato nunca aparecem.
- Avançar uma semana leva até 2 segundos com a CPU 4x mais lenta. A semana mais cheia da 3A levou 2,4; a 3B não pode passar disso.

## Foco de revisão

1. Carreira da 3A (versão 2), sem reservas, tier 2 nem sede: abre, avança e termina o ano (tarefas 2 e 11).
2. Trocar titular ou foco e fechar o jogo logo em seguida: a mudança está lá ao voltar (tarefa 9).
3. Mudar a escalação ou a staff com uma série pela metade: a tela não deixa, e a série continua igual ao reabrir (tarefa 9).
4. Nenhum adversário livre para treinar: a semana segue sem treino, e a tela diz por quê (tarefa 5).
5. Fechar no domingo, logo depois da virada da semana: evolução, treino e patch não são aplicados duas vezes (tarefa 4).

## Arquivos

```
src/mundo/vestiario.ts      estado semanal, criação, escalação de cada time
src/mundo/desempenho.ts     forma, moral, energia e maestria depois de uma série
src/mundo/evolucao.ts       semana de treino individual, aniversários
src/mundo/treinos.ts        treinos em equipe: quem, quando e o que rende
src/mundo/patches.ts        sortear, anunciar e aplicar patches
src/mundo/staff.ts          candidatos, contratação e faixa de potencial
src/mundo/semana.ts         junta tudo na virada de domingo
src/ui/time/                Time, TelaElenco, FichaJogador, Treino, Staff
packs/base/                 jogadores, times, ligas, staff, competicoes, regras
```

`src/ui/time/Elenco.tsx`, que já existe, continua sendo a lista da ficha dos times.

## O estado novo

O formato inteiro nasce na tarefa 2, mesmo que outras tarefas o preencham. Assim a versão 3 do save não muda no meio da etapa.

```ts
type Foco = { tipo: 'tecnico' } | { tipo: 'descanso' }
  | { tipo: 'atributo'; atributo: Atributo } | { tipo: 'campeao'; campeaoId: string }
type Intensidade = 'leve' | 'normal' | 'forte'

interface EstadoJogador {
  forma: number; moral: number; energia: number      // nas faixas do motor
  ultimas: number[]                                  // notas dos últimos 5 jogos, de -1 a 1
  progresso: Partial<Record<Atributo, number>>       // entre -1 e 1
  usos: Record<string, number>                       // campeaoId -> última semana absoluta
  semanasParado: number
  jogosNaSemana: number
  foco: Foco; intensidade: Intensidade               // só os do meu time são lidos
}
interface EstadoTime { entrosamento: number; ultimaEscalacao: string[] }
interface TreinoEquipe { dia: number; rivalId: string; placar: [number, number]; campeoes: string[] }
interface Vestiario {
  jogadores: Record<string, EstadoJogador>
  times: Record<string, EstadoTime>
  /** Só as posições que escolhi. Nas outras, decide o técnico. */
  titulares: Partial<Record<Posicao, string>>
  planoTreinos: { quantidade: 'tecnico' | 0 | 1 | 2; rivalId: string | null }
  treinos: TreinoEquipe[]                            // os últimos 6
  patch: { numero: number; semana: number; efeitos: Patch; proximo: { semana: number; mudancas: Patch } | null }
  trocasStaff: FuncaoStaff[]                         // funções já trocadas nesta janela
  relatorio: { jogadorId: string; atributo: Atributo; de: number; para: number }[]  // da última semana
}
```

**Semana absoluta:** `(temporada - 1) x semanas do ano + semana`, para contar entre temporadas.

## Os números

Valores de partida. A tarefa 11 mede e ajusta dentro das metas.

**Resultado contra o esperado.** Ganhar de quem é mais fraco vale pouco, e perder dele custa caro. Sem isso, o favorito só ficaria mais forte.

```
esperado = 1 / (1 + e^(-0,17 x (meu over - over do rival)))     // 5 de over a mais = 70%
```

| Estado | Como muda |
|---|---|
| **Forma** | `0,03 x média das últimas 5 notas`; jogo que falta conta 0. Nota = `0,7 x (resultado - esperado) + 0,3 x tanh((saldo - saldo do rival da posição) / 6)`, com saldo = abates + assistências / 2 - mortes |
| **Moral** | Por série: `+0,01 x (resultado - esperado)`. Por semana: volta 10% em direção a 0. Reserva a até 3 de over do titular e parado há 3 semanas: -0,002 por semana. Pedidos negados no draft: o que a série já calcula passa a durar |
| **Energia** | Por jogo oficial -0,003. Treino da semana: leve -0,003, normal -0,008, forte -0,016, descanso 0. Treino em equipe -0,004. Todo domingo +0,028 |
| **Entrosamento** | Começa em 60. Por treino: `+8% do que falta para 100`. Por semana: -5% do valor. Cada titular diferente da última série oficial: -6. No jogo: `(valor - 60) / 40 x 0,01`, entre -1,5% e +1% |

**Evolução por ano, antes dos fatores**

| Idade | Pontos |
|---|---|
| Até 20 | +4,5 |
| 21 a 24 | +2,5 |
| 25 e 26 | +0,8 |
| 27 e 28 | -0,8 |
| 29 e 30 | -1,5 |
| 31 ou mais | -2,5 |

- **Ao subir**, multiplica por: distância até o potencial (`(potencial - over) / 8`, até 1), técnico (0,85 a 1,15), intensidade (leve 0,7; normal 1; forte 1,2; descanso 0,3) e jogo (0,6 parado a 1 com 2 ou mais jogos na semana; semana sem jogos do time conta 1).
- **Foco em atributo:** ele recebe o dobro, e os outros, 85%. Na queda, o atributo em foco não cai.
- **Foco em campeão:** maestria por semana de 5, 4 ou 3, conforme a dificuldade, vezes a intensidade. Acima de 90, metade.
- **Maestria por uso:** jogo oficial +0,6; jogo de treino +0,5, vezes o analista (0,85 a 1,15). Depois de 8 semanas sem uso, -0,5 por semana, sem passar de 40 para baixo.

---

### Tarefa 1: Reservas, tier 2 e sede nas planilhas

**Arquivos:** modificar `packs/base/{jogadores,times,ligas,staff,competicoes,regras}.csv`, `src/tipos.ts`, `src/pack/{lerPack,lerCompeticoes}.ts`, `src/mundo/ranking.ts`, `src/ui/carreira/NovaCarreira.tsx`, `scripts/temporadas.ts`; testes em `testes/pack/`, `testes/mundo/`, `testes/ui/`.

**Produz:**
```ts
Competicao.sedes?: string[]      // ids de regiões; uma por ano, em rodízio
Mundo.patchSemanas: number       // 0 desliga os patches
MembroStaff.timeId: string       // '' = livre
ligaTemJogos(mundo: Mundo, ligaId: string): boolean      // em src/mundo/consultas.ts
```

**Planilhas**
- `jogadores.csv`: 116 reservas, 2 por time tier 1, em posições variadas, over de 3 a 9 abaixo do titular. Cerca de dois terços têm até 20 anos e potencial acima do titular ou perto dele.
- `ligas.csv`: uma liga `tier` 2 por região. `times.csv`: 4 times em cada. `jogadores.csv`: 5 titulares por time, com over de 8 a 15 abaixo da média da liga principal da região.
- `staff.csv`: 36 profissionais com `time` vazio, 12 por função, com qualidade de 45 a 92.
- `competicoes.csv`: coluna opcional `sede`. Copa de Abertura começa no Brasil, Copa do Meio do Ano na Coreia e Mundial na América do Norte, como em 2026. As sedes dos anos seguintes são inventadas.
- `regras.csv`: `patch_semanas`, 4. Opcional; sem ela vale 4. Só existe para todas as ligas.

**Regras**
- Liga sem competição deixa de ser erro quando `tier` é 2 ou mais.
- Times de liga sem jogos não aparecem em Nova carreira nem nos rankings. No amistoso, aparecem.
- O over de um time, no ranking e em `scripts/temporadas.ts`, passa a ser o dos melhores de cada posição, para os reservas não o baixarem.

- [ ] **Passo 1: testes que falham**
```ts
it('todo time tier 1 do pack tem 7 jogadores, e nenhum reserva supera o titular', …)
it('cada região tem 4 times tier 2 completos', …)
it('liga tier 2 sem competição é aceita; tier 1 sem competição é erro', …)
it('sede com região que não existe mostra arquivo, linha e correção', …)
it('profissional sem time é lido como livre', …)
it('dois profissionais livres da mesma função não são repetição', …)
it('a ordem do ranking antes dos jogos não muda com os reservas', …)
it('Nova carreira não oferece times tier 2', …)
```
- [ ] **Passo 2:** rodar `npm test` e ver os oito falharem.
- [ ] **Passo 3:** implementar o leitor e preencher as planilhas.
- [ ] **Passo 4:** rodar `npm run pack` e `npm test`. Esperado: tudo passa.
- [ ] **Passo 5: revisão do usuário** dos nomes novos: 236 jogadores, 24 times e 36 profissionais. Não bloqueia a tarefa 2.

**Ponto de commit.** Título: `feat - reservas, times tier 2, sedes e profissionais livres`

---

### Tarefa 2: O vestiário e a escalação

**Arquivos:** criar `src/mundo/vestiario.ts`, `testes/mundo/vestiario.test.ts`; modificar `src/tipos.ts`, `src/motor/{escalar,rendimento,constantes,serie}.ts`, `src/mundo/{carreira,temporada}.ts`, `src/dia/dia.ts`, `src/save/formato.ts`, `src/ui/carreira/{avancarDias.ts,Inicio.tsx}`, `testes/save/carreiras.test.ts`.

**Produz:**
```ts
// tipos.ts
EstadoSemanal.entrosamento?: number        // fração já convertida, de -0,015 a 0,01
Escalacao.reservas: Jogador[]
// motor
interface PreparoDoTime { titulares?: Partial<Record<Posicao, string>>; estados?: Record<string, EstadoSemanal> }
escalarTitulares(mundo: Mundo, timeId: string, p?: PreparoDoTime): Escalacao
// mundo
criarVestiario(mundo: Mundo): Vestiario
escalar(mundo: Mundo, v: Vestiario, timeId: string, meuTime: string): Escalacao
definirTitular(c: Carreira, posicao: Posicao, jogadorId: string | null): Carreira
configDaSerie(mundo: Mundo, t: Temporada, e: EnderecoSerie, sala?: Pick<Sala, 'vestiario' | 'meuTime'>): ConfigSerie
interface Sala { mundo: Mundo; vestiario: Vestiario; meuTime: string }
Carreira.vestiario: Vestiario
// dia
SerieOficial: + Pick<ConfigSerie, 'escalacoes' | 'patch'>
// avancarDias
Passo: + { vestiario?: Vestiario; jogadores?: Jogador[]; staff?: MembroStaff[] }   // só o que mudou
```

**Regras**
- Sem escolha minha, joga quem tem o maior `over x (1 + forma + moral + energia)`. Empate fica com o maior over e depois com o menor id. Por isso a IA poupa quem está cansado.
- Titular que saiu do time ou não existe é ignorado.
- O save da série guarda só as ações. Se titulares ou staff mudassem com ela em andamento, ela seria refeita diferente. A carreira não sabe da série aberta, então quem impede é `mudarTime`, na tarefa 9.
- `definirTitular` lança erro se o jogador não for do meu time ou da posição.
- Sem `sala`, `configDaSerie` funciona como hoje. Os testes e `scripts/temporadas.ts` da 3A continuam valendo.
- Migração 2 para 3: cria o vestiário neutro a partir dos jogadores da própria carreira, `patchSemanas: 4`, sem reservas nem tier 2. Os valores são escritos na migração, sem chamar `criarVestiario`, que pode mudar depois.
- `CARREIRA.versaoSave` vai a 3, e `DIA.versaoSave`, a 5.

- [ ] **Passo 1: testes que falham**
```ts
it('com o vestiário neutro, a temporada é idêntica à da 3A', …)
it('titular cansado perde a vaga para o reserva quase igual', …)
it('a minha escolha vale mesmo com um reserva melhor', …)
it('titular escolhido que não está mais no time é ignorado', …)
it('não dá para escalar jogador de outro time nem de outra posição', …)
it('entrosamento de 100 aumenta o rendimento em 1%, e de 0 reduz em 1,5%', …)
it('carreira da versão 2 abre, avança um mês e mantém os resultados', …)
it('o passo leva só os jogadores que mudaram, e aplicá-lo dá a mesma carreira', …)
```
- [ ] **Passo 2:** rodar e ver falhar.
- [ ] **Passo 3:** implementar. `escalar` substitui `escalarTitulares` nas telas da carreira.
- [ ] **Passo 4:** rodar `npm test`. Esperado: tudo passa, com `resultadosFixos.json` sem mudança.

**Ponto de commit.** Título: `feat - vestiário e escalação na carreira`

---

### Tarefa 3: Forma, moral e energia

**Arquivos:** criar `src/mundo/desempenho.ts`, `testes/mundo/desempenho.test.ts`; modificar `src/mundo/carreira.ts`, `src/motor/constantes.ts`.

**Consome:** `Vestiario`, `Sala`, `escalar`.

**Produz:**
```ts
chanceEsperada(meuOver: number, overRival: number): number
/** Muda jogadores (maestria) e vestiário. `moral` é o que a série acumulou por pedidos negados. */
aplicarSerie(s: Sala, config: ConfigSerie, r: ResumoSerie, semana: number, moral?: Record<string, number>): Sala
```

**Regras**
- `avancarDia` envolve `jogar` para juntar `[config, resumo]` de cada série e aplica todas depois do dia. Nenhum resultado do dia influencia outro.
- A minha série é aplicada em `registrarMinhaSerie`, com `d.serie.moral`, e uma vez só.
- O jogador de cada jogo vem de `stats`, para valer também depois de uma troca no meio da série.

- [ ] **Passo 1: testes que falham**
```ts
it('times iguais: 50%; 5 de over a mais: 70%', …)
it('vencer um time muito mais fraco quase não muda a forma; perder dele derruba', …)
it('só os últimos 5 jogos contam, e os valores não saem das faixas', …)
it('quem ficou no banco não cansa nem ganha forma', …)
it('pedidos negados no draft baixam a moral depois da série', …)
it('a minha série e a da IA mudam o vestiário do mesmo jeito', …)
it('a ordem das séries do dia não muda o resultado', …)
```
- [ ] **Passo 2:** rodar e ver falhar.
- [ ] **Passo 3:** implementar.
- [ ] **Passo 4:** rodar `npm test`. Esperado: tudo passa.

**Ponto de commit.** Título: `feat - forma, moral e energia`

---

### Tarefa 4: Treino individual, evolução e a virada da semana

**Arquivos:** criar `src/mundo/evolucao.ts`, `src/mundo/semana.ts` e os testes; modificar `src/mundo/carreira.ts`, `src/motor/constantes.ts`.

**Produz:**
```ts
focoDoTecnico(j: Jogador, e: EstadoJogador, tecnico: number, semente: string): { foco: Exclude<Foco, { tipo: 'tecnico' }>; intensidade: Intensidade }
treinarSemana(j: Jogador, e: EstadoJogador, ctx: { tecnico: number; timeJogou: boolean; semana: number; semente: string }): { jogador: Jogador; estado: EstadoJogador }
/** O que a ficha mostra, calculado para a semana atual. */
ritmoDeEvolucao(j: Jogador, e: EstadoJogador, tecnico: number): 'rapido' | 'normal' | 'lento' | 'estavel' | 'queda'
definirFoco(c: Carreira, jogadorId: string, foco: Foco, intensidade: Intensidade): Carreira
virarSemana(c: Carreira): Carreira
```

**Regras**
- `virarSemana` roda em `avancarDia`, depois dos jogos de domingo, junto com a passagem do dia. Como dia e efeitos mudam no mesmo passo, não há como aplicar duas vezes.
- Vale o foco marcado no domingo. Ele continua até ser trocado.
- **Técnico decide:** energia abaixo de -0,035, descanso. Até 24 anos, o atributo com maior `peso no over x (99 - valor)`. Depois, o campeão abaixo de 90 com maior maestria. Forte só até 20 anos e com energia acima de -0,02. Técnico fraco erra: com chance de `30% x (1 - qualidade / 99)`, escolhe outro atributo.
- Reservas e tier 2 evoluem pelas mesmas regras.
- Quando o progresso de um atributo passa de 1 ou de -1, o inteiro muda e entra no `relatorio`, se for do meu time.
- `virarAno` soma 1 à idade de todos.

- [ ] **Passo 1: testes que falham**
```ts
it('18 anos, 12 abaixo do potencial, técnico 80, treino forte e titular: de 3 a 6 pontos no ano', …)
it('ninguém passa do potencial', …)
it('aos 30 cai aos poucos, e nunca mais de 8 abaixo do potencial', …)
it('o atributo em foco sobe o dobro, e na queda não cai', …)
it('foco em campeão sobe mais rápido nos fáceis', …)
it('maestria sem uso só cai depois de 8 semanas, e para em 40', …)
it('treino forte com duas séries por semana esgota em cerca de 8 semanas', …)
it('atributos são sempre inteiros de 1 a 99, depois de 10 anos', …)
it('guardar e reabrir no domingo dá a mesma carreira que seguir direto', …)
it('todos fazem aniversário uma vez por ano', …)
```
- [ ] **Passo 2:** rodar e ver falhar.
- [ ] **Passo 3:** implementar.
- [ ] **Passo 4:** rodar `npm test`. Esperado: tudo passa.

**Ponto de commit.** Título: `feat - treino individual e evolução`

---

### Tarefa 5: Treinos em equipe

**Arquivos:** criar `src/mundo/treinos.ts`, `testes/mundo/treinos.test.ts`; modificar `src/mundo/{carreira,semana}.ts`, `src/ui/carreira/Placares.tsx`, `src/motor/constantes.ts`.

**Produz:**
```ts
/** O torneio em que o time está agora, com a região que o recebe. */
campDe(c: Carreira, timeId: string): { competicaoId: string; sede: string | null } | null
adversariosPossiveis(c: Carreira, dia: number): string[]      // do mais forte ao mais fraco
/** O que está marcado de hoje até domingo. A tela e o jogo usam a mesma conta. */
agendaDeTreinos(c: Carreira): { treinos: { dia: number; rivalId: string }[]; motivo: 'semDia' | 'semRival' | 'descanso' | null }
definirTreinos(c: Carreira, plano: Vestiario['planoTreinos']): Carreira
treinarEmEquipe(c: Carreira, jogar?: (x: ConfigSerie) => ResumoSerie): Carreira
Passo: + { treino?: TreinoEquipe }
```

**Regras**
- Terça, quarta e quinta, só em dias sem série do meu time. Com dois treinos, em dias diferentes.
- **Em casa:** adversários de tier 1 e tier 2 da mesma região.
- **Em torneio:** os times que estão nele e os da região que recebe, dos dois tiers. Vale desde que as vagas saem, o que inclui a preparação para o Mundial, até o time ser eliminado e a fase dele acabar.
- A sede do ano é `sedes[(temporada - 1) % sedes.length]`. Sem sede, treina-se só com quem está no torneio.
- Fica de fora quem joga naquele dia, quem enfrenta o meu time até domingo e quem está em outro lugar: em camp, se eu estou em casa, e o contrário.
- O rival que escolhi vale se puder; senão, entra o de over mais próximo do meu, e a tela mostra quem é.
- Cada treino é uma série simulada com as regras da minha liga e semente `${semente do ano}:treino:${dia}`. **Não conta** para tabela, pontos, estatísticas, forma nem moral.
- Rende mais contra times fortes: ganho de entrosamento vezes `1 + (over do rival - meu over) / 20`, entre 0,6 e 1,3.
- **Técnico decide:** nenhum com a média de energia abaixo de -0,035, dois em semana sem série, um nas outras.
- Times da IA não simulam jogos, para não pesar: na virada da semana, recebem o ganho de um treino com fator 1, e os três melhores campeões de cada titular ganham 0,5 de maestria. O meu rival não recebe nada a mais.

- [ ] **Passo 1: testes que falham**
```ts
it('durante a etapa, só há adversários da mesma região, dos dois tiers', …)
it('no torneio, entram os participantes de outras regiões e os times da sede', …)
it('a sede muda de um ano para o outro, na ordem da planilha', …)
it('eliminado do torneio, volta a treinar na própria região', …)
it('não treina em dia de série nem com quem vai enfrentar até domingo', …)
it('sem adversário livre, a semana segue e o motivo é semRival', …)
it('o treino acontece com o rival que a agenda mostrava', …)
it('não muda tabela, pontos, estatísticas, forma nem moral', …)
it('mesma carreira, mesmos treinos', …)
```
- [ ] **Passo 2:** rodar e ver falhar.
- [ ] **Passo 3:** implementar. Em Placares, o treino do dia ganha uma linha própria, com o rótulo **Treino**.
- [ ] **Passo 4:** rodar `npm test`. Esperado: tudo passa.

**Ponto de commit.** Título: `feat - treinos contra outros times`

---

### Tarefa 6: Trocas entre os jogos da série

**Arquivos:** modificar `src/motor/serie.ts`, `src/dia/dia.ts`, `src/ui/resultado/Resultado.tsx`, `resultado.css`; testes em `testes/motor/serie.test.ts`, `testes/dia/dia.test.ts`, `testes/ui/serie.test.tsx`.

**Produz:**
```ts
trocarTitular(s: EstadoSerie, e: Equipe, jogadorId: string): EstadoSerie   // entra na própria posição; quem sai vai para reservas
Acao: + { tipo: 'trocarTitular'; jogadorId: string }                       // só na fase 'resultado'
```

**Regras**
- Só o meu time troca no meio da série. A IA escolhe antes de cada série.
- Na tela de resultado, um botão **Trocar jogador** abre uma folha com os reservas, over, energia e quem sairia. Sem reservas, o botão não aparece. Não aparece no fim da série.
- O entrosamento cai uma vez por titular diferente do último jogo oficial, contado no fim da série.
- No amistoso também vale.

- [ ] **Passo 1: testes que falham**
```ts
it('o reserva entra na posição dele, e o titular pode voltar no jogo seguinte', …)
it('as estatísticas do jogo são de quem jogou', …)
it('a troca é refeita ao reabrir a série', …)
it('não dá para trocar no draft, na partida nem com a série encerrada', …)
it('sem reservas, não há botão', …)
```
- [ ] **Passo 2:** rodar e ver falhar.
- [ ] **Passo 3:** implementar.
- [ ] **Passo 4:** rodar `npm test`. Esperado: tudo passa.

**Ponto de commit.** Título: `feat - trocas de jogador entre os jogos`

---

### Tarefa 7: Patches

**Arquivos:** criar `src/mundo/patches.ts`, `testes/mundo/patches.test.ts`; modificar `src/mundo/{semana,temporada,carreira}.ts`, `src/motor/constantes.ts`.

**Produz:**
```ts
sortearPatch(mundo: Mundo, atual: Patch, usos: Record<string, number>, semente: string): Patch   // só as mudanças
seguirPatch(c: Carreira): Carreira                                     // chamada em virarSemana
usosRecentes(t: Temporada): Record<string, number>                      // escolhas + bans por campeão no ano
```

**Regras**
- A cada `patchSemanas`, de 8 a 14 campeões mudam de 1% a 3%. A soma fica entre -5% e +5%.
- Chance de enfraquecer: 75% no quarto mais usado, 25% no menos usado, 50% nos outros. Quem está em ±5% só muda para dentro.
- É sorteado e anunciado uma semana antes. Na virada da semana certa, entra em vigor.
- Se a semana de entrada cair dentro de um torneio sem liga, espera a primeira semana depois dele. O anúncio espera junto.
- O patch atravessa a virada do ano. `virarAno` não o reinicia.
- `configDaSerie` e `criarMinhaSerie` usam `vestiario.patch.efeitos`. O amistoso continua sem patch.

- [ ] **Passo 1: testes que falham**
```ts
it('de 8 a 14 campeões, de 1% a 3%, sem passar de 5% no total, em 100 patches seguidos', …)
it('os mais usados enfraquecem mais do que os menos usados', …)
it('é anunciado exatamente uma semana antes de valer', …)
it('nunca muda entre o primeiro e o último dia de um torneio', …)
it('patch_semanas 0 desliga', …)
it('pack com menos de 8 campeões livres para mudar não trava', …)
it('a minha série e a da IA usam o mesmo patch', …)
```
- [ ] **Passo 2:** rodar e ver falhar.
- [ ] **Passo 3:** implementar.
- [ ] **Passo 4:** rodar `npm test`. Esperado: tudo passa.

**Ponto de commit.** Título: `feat - patches ao longo do ano`

---

### Tarefa 8: Efeitos e contratação da staff

**Arquivos:** criar `src/mundo/staff.ts`, `testes/mundo/staff.test.ts`; modificar `src/mundo/{semana,carreira}.ts`, `src/motor/constantes.ts`.

**Produz:**
```ts
faixaPotencial(j: Jogador, olheiro: number): { de: number; ate: number }
/** Livres na função, do melhor ao pior, e se aceitam o meu time. */
candidatos(c: Carreira, funcao: FuncaoStaff): { membro: MembroStaff; aceita: boolean }[]
podeContratar(c: Carreira, funcao: FuncaoStaff): 'sim' | 'foraDaJanela' | 'jaTrocou'
contratar(c: Carreira, membroId: string): Carreira            // quem sai fica livre
```

**Efeitos**

| Função | Já existe | Entra agora |
|---|---|---|
| Técnico | Draft simulado, decisões da IA | Ritmo de evolução e qualidade do treino automático |
| Analista | Risco mostrado, conselhos, draft | Maestria ganha nos treinos em equipe |
| Olheiro | Nada | Faixa de potencial, de ±10 a ±2 |

**Regras**
- Só em período com `janela` sim. Uma troca por função em cada janela; a lista zera quando a janela abre.
- Um profissional aceita se `qualidade <= 55 + 40 x posição do time`, com 1 para o de maior over entre os tier 1 e 0 para o último. Quem não aceita aparece, com o motivo.
- Times da IA tier 1 agem no último domingo da janela, do mais forte ao mais fraco: trocam quem está 8 ou mais abaixo do melhor que aceita.
- A faixa de potencial contém sempre o valor verdadeiro, não fica centrada nele, não começa abaixo do over atual e é a mesma a cada abertura da tela. O sorteio usa só o id do jogador.
- Sem profissionais livres, como em carreiras antigas, a tela diz que não há ninguém disponível.

- [ ] **Passo 1: testes que falham**
```ts
it('olheiro 99: faixa de até 4 pontos; olheiro 1: de até 20', …)
it('a faixa contém o potencial em todos os jogadores do pack, e não é centrada nele', …)
it('fora da janela e na segunda troca da mesma função, não contrata', …)
it('o melhor livre recusa o time mais fraco', …)
it('depois de dez janelas, todo time tem no máximo um por função', …)
it('time sem staff pode contratar', …)
```
- [ ] **Passo 2:** rodar e ver falhar.
- [ ] **Passo 3:** implementar.
- [ ] **Passo 4:** rodar `npm test`. Esperado: tudo passa.

**Ponto de commit.** Título: `feat - efeitos e contratação da staff`

---

### Tarefa 9: Aba Time

**Arquivos:** criar `src/ui/time/{Time,TelaElenco,FichaJogador,Treino,Staff}.tsx`, `testes/ui/time.test.tsx`; modificar `src/ui/time/time.css`, `src/ui/carreira/{Menu,TelaCarreira}.tsx`, `src/ui/carreira/useCarreira.ts`, `scripts/telas.mjs`.

**Consome:** `definirTitular`, `definirFoco`, `ritmoDeEvolucao`, `agendaDeTreinos`, `adversariosPossiveis`, `definirTreinos`, `candidatos`, `podeContratar`, `contratar`, `faixaPotencial`.

**Produz em `useCarreira`:** `mudarTime(f: (c: Carreira) => Carreira, mexeNaSerie: boolean): void`. Aplica e guarda na hora. Não faz nada enquanto os dias avançam. Com a minha série em andamento, só aceita o que não mexe nela: focos e treinos sim, titulares e staff não.

**Telas**
- **Elenco:** cinco figurinhas dos titulares no palco, na ordem das posições, com over, forma (seta), moral e energia. Os reservas ficam ao lado. Tocar abre a ficha; na ficha, **Escalar** ou **Deixar com o técnico**.
- **Ficha do jogador:** oito atributos em barras com o progresso da semana, idade, faixa de potencial, ritmo de evolução, maestrias da maior para a menor e os últimos 5 jogos.
- **Treino, individual:** uma linha por jogador, com energia, foco e intensidade. Tocar abre a escolha: técnico decide, atributo, campeão ou descanso. Mostra o efeito em palavras, como "Cansa mais do que recupera nesta semana".
- **Treino, em equipe:** quantos, contra quem, os dias marcados, o entrosamento e os últimos resultados. Em camp, diz onde o time está.
- **Staff:** as três funções, com qualidade e o que cada uma faz. Na janela, **Ver candidatos**; fora dela, quando abre a próxima.
- Forma, moral e energia têm ícone e palavra, não só cor. Energia aparece de 0 a 100.

- [ ] **Passo 1: testes que falham**
```ts
it('escala um reserva, e ele começa a série seguinte', …)
it('com a série em andamento, Escalar e Contratar ficam desligados e dizem por quê', …)
it('muda o foco, reabre o jogo e o foco continua', …)
it('a agenda de treinos mostra o dia e o adversário que acontecem de verdade', …)
it('fora da janela, mostra a semana em que a próxima abre', …)
it('o potencial aparece só como faixa', …)
it('carreira antiga sem reservas e sem staff abre as três telas', …)
it('segunda aba do navegador: a mudança não cobre o progresso da outra', …)
```
- [ ] **Passo 2:** rodar e ver falhar.
- [ ] **Passo 3:** implementar no estilo Palco, com a skill frontend-design. Classes com prefixo próprio, para não colidir com as globais.
- [ ] **Passo 4:** rodar `npm test`, `npm run build` e `npm run telas`, e olhar as fotos em 844 x 390 e 740 x 330.
- [ ] **Passo 5: revisão do usuário** das telas, antes da tarefa 10.

**Ponto de commit.** Título: `feat - aba Time, com elenco, treino e staff`

---

### Tarefa 10: A semana no Início e os patches no Mundo

**Arquivos:** criar `src/ui/carreira/Semana.tsx`, `src/ui/mundo/Patch.tsx`; modificar `src/ui/carreira/Inicio.tsx`, `src/ui/mundo/Mundo.tsx`, `src/ui/draft/Draft.tsx`, `src/ui/time/FichaTime.tsx`, `testes/ui/{carreira,mundo,draft}.test.tsx`, `scripts/telas.mjs`.

**Telas**
- **Início:** até três avisos curtos, por importância: jogador com energia abaixo de 40, patch anunciado ou novo, janela de staff aberta, atributos que subiram na semana. Tocar leva à tela do assunto. Sem aviso, nada aparece.
- **Mundo, Patch:** o que está valendo e o que vem, com a semana. Usa "mais forte" e "mais fraco", em três tamanhos de seta.
- **Draft na carreira:** seta nos campeões alterados pelo patch. No amistoso, não.
- **Ficha de outro time:** passa a mostrar os reservas.

- [ ] **Passo 1: testes que falham**
```ts
it('no máximo três avisos, os mais importantes primeiro', …)
it('tocar no aviso de cansaço abre o treino individual', …)
it('o patch anunciado mostra a semana em que passa a valer', …)
it('o draft da carreira marca os campeões do patch, e o do amistoso não', …)
```
- [ ] **Passo 2:** rodar e ver falhar.
- [ ] **Passo 3:** implementar.
- [ ] **Passo 4:** rodar `npm test`, `npm run build` e `npm run telas`, e olhar as fotos.

**Ponto de commit.** Título: `feat - avisos da semana e patches nas telas`

---

### Tarefa 11: Balanceamento e conferência final

**Arquivos:** modificar `scripts/temporadas.ts`, `src/motor/constantes.ts`, `README.md`, `docs/design-primeira-versao.md`.

`scripts/temporadas.ts` passa a usar a carreira inteira, com todos os times no automático, e mostra por ano o over médio por liga, as médias dos estados e o tamanho do save.

| Medida, em 20 anos | Meta |
|---|---|
| Over médio dos titulares tier 1 | Não muda mais de 3 pontos em relação ao ano 1 |
| Energia média dos titulares na fase regular | Entre -0,03 e -0,005 |
| Forma e moral médias do melhor time de cada liga | Abaixo de +0,015 |
| Mesmo elenco, entrosamento 75 contra 60 | No máximo 53% em um jogo |
| Jogar no automático contra escolher bem os treinos, um ano, times iguais | Ganho de até 2 pontos de over |
| Save no ano 20 | Até 5 MB |
| China e Europa: etapas do time de maior over | Registrar e comparar com 85% e 77%. Sem meta: decisão do usuário |

- [ ] **Passo 1:** rodar `npm run temporadas -- 20` e ajustar os números até cumprir as metas.
- [ ] **Passo 2:** simular 3 anos a partir de uma carreira da versão 2. Esperado: sem erro.
- [ ] **Passo 3:** medir a semana mais cheia no Chrome com a CPU 4x mais lenta. Esperado: até 2,4 segundos, sem a tela travar. Medir também o tamanho do passo de domingo.
- [ ] **Passo 4:** rodar `npm test`, `npm run test:balanceamento`, `npm run build` e `npm run telas`.
- [ ] **Passo 5:** atualizar o README com as planilhas e o design com as decisões desta etapa: entrosamento, tier 2, sede e contratação sem salário.
- [ ] **Passo 6: revisor independente**, no Opus, com aviso ao usuário antes, e correção do que for importante.
- [ ] **Passo 7: revisão do usuário.** Jogar uma etapa no celular cuidando dos treinos.

**Ponto de commit.** Título: `fix - balanceamento e conferência final do elenco`

## Parte pronta quando

- Dá para escalar, treinar, trocar a staff e ver um jovem crescer em uma temporada.
- Quem não abre a aba Time joga a carreira normalmente.
- Em torneio, o time treina com equipes de outras regiões, conforme a sede.
- Vinte anos simulados cumprem as metas da tarefa 11.
- Uma carreira da 3A continua de onde parou.

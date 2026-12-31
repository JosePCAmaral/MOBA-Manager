# Etapa 3A, a temporada: plano de implementação

> **Para agentes:** SUB-SKILL OBRIGATÓRIA: use superpowers:subagent-driven-development ou superpowers:executing-plans para implementar tarefa por tarefa. Os passos usam caixas (`- [ ]`) para acompanhamento.

**Objetivo:** criar uma carreira, escolher um time e jogar o ano inteiro dia a dia, com as seis ligas e os três torneios, até a temporada seguinte.

**Arquitetura:** um módulo novo, `src/mundo`, com funções puras que recebem a carreira e devolvem a carreira do dia seguinte. Ligas, formatos, vagas e calendário vêm das planilhas. As séries dos outros times são simuladas em segundo plano; as minhas usam o dia de jogo da etapa 2. A carreira é guardada inteira no aparelho.

**Tecnologias:** as mesmas, mais IndexedDB sem biblioteca. Nos testes, `fake-indexeddb`.

**Design:** [design-primeira-versao.md](design-primeira-versao.md), seções 3, 7, 8, 9 e 10.

## A etapa 3 em cinco partes

Cada parte termina com algo jogável e tem o próprio plano, escrito quando a anterior estiver pronta.

| Parte | Entrega |
|---|---|
| **3A. Temporada** | Calendário, ligas, torneios, carreiras salvas, telas Início e Mundo |
| **3B. Elenco e treino** | Aba Time: reservas, trocas entre jogos, forma, moral, energia, treino individual e em equipe contra outros times, evolução, efeitos e contratação da staff, patches |
| **3C. Base** | SoloQ, academy, trainee, novos talentos e aposentadoria |
| **3D. Mercado e finanças** | Contratos, compras, vendas, janelas, patrocínios, times da IA negociando |
| **3E. Manager** | Diretoria, reputação, propostas de emprego, demissão, prêmios e recordes |

Na 3A os elencos não mudam de um ano para o outro, porque envelhecer e contratar só chegam depois.

## Decisões do usuário

1. **Mundial com as regras da Riot em 2026:** 19 times, com fase de entrada de 4. Detalhes na seção 3 do design.
2. **Duas séries por semana** é o limite da fase regular. Playoffs e torneios podem passar disso.
3. **O menu lateral mostra só as abas que já funcionam.** Na 3A, Início e Mundo.

## Restrições globais

- **Nunca executar `git commit` nem `git push`.** Nos pontos de commit, entregar título e descrição para o usuário.
- Identificadores em português, sem acentos. Textos para o jogador em português, com acentos.
- `src/motor`, `src/pack`, `src/dia` e `src/mundo` não importam React nem DOM, e não usam `Math.random` nem `Date`.
- Nenhuma liga, torneio, formato, vaga, semana ou time fixo no código. Só o data pack muda.
- O jogador nunca escolhe formato, tamanho da série nem regras do draft.
- A mesma carreira com as mesmas ações dá o mesmo resultado, em qualquer aparelho.
- O estado da carreira é só dados: sobrevive a JSON.
- Referência de 844 x 390; o essencial cabe em 740 x 330. Toque de 44 px, texto de 13 px, estilo Palco.
- Botões que aparecem no lugar de outros usam `useTelaNova`, para o toque duplo não acertá-los.
- Nenhum texto afirma algo falso.
- Avançar uma semana leva até 2 segundos em um celular intermediário. No PC, a meta é 0,4 segundo.

## Foco de revisão

1. Fechar o jogo enquanto os dias avançam: ao voltar, a carreira está no último dia concluído, sem jogo pela metade ou repetido (tarefas 6 e 7).
2. Fechar no meio da minha série: ela continua do mesmo ponto. Se a série vier de uma versão antiga do motor, só ela recomeça, e a carreira fica (tarefa 7).
3. Meu time eliminado ou fora do torneio: avançar segue até o próximo jogo dele ou o fim do ano, sem travar (tarefa 6).
4. Três times empatados em tudo na última vaga: a ordem é definida e não muda ao reabrir (tarefa 2).
5. A mesma carreira aberta em duas abas do navegador: a segunda não apaga o progresso da primeira (tarefa 7).

## Arquivos

```
src/motor/composicao.ts           mais rápido, mesmo resultado
src/mundo/simularSerie.ts         uma série inteira entre dois times da IA
src/mundo/formatos/todos.ts       todos contra todos, com ou sem grupos
src/mundo/formatos/chave.ts       eliminação simples e dupla
src/mundo/formatos/suico.ts       fase suíça
src/mundo/formatos/formato.ts     a interface comum aos três
src/mundo/classificacao.ts        tabela e desempates
src/mundo/agenda.ts               rodadas -> dias
src/mundo/vagas.ts                quem entra em cada fase
src/mundo/temporada.ts            criar o ano, registrar séries, abrir fases
src/mundo/carreira.ts             criar, avançar um dia, minha série, virar o ano
src/mundo/estatisticas.ts         somas por jogador, campeão e time
src/pack/lerCompeticoes.ts        lê as quatro planilhas novas
src/save/banco.ts                 IndexedDB
src/save/formato.ts               versões, conferência e série em andamento
src/save/carreiras.ts             três carreiras, cópia anterior, exportar e importar
src/ui/carreira/                  Carreiras, NovaCarreira, Menu, Inicio, useCarreira
src/ui/mundo/                     Mundo, Competicao, Tabela, Chave, Jogos, Estatisticas
src/ui/carreira.worker.ts         avança os dias fora da tela
packs/base/competicoes.csv  fases.csv  vagas.csv  calendario.csv
scripts/temporadas.ts             simula anos seguidos e confere
```

## As planilhas novas

**`competicoes.csv`**: `id,nome,liga,etapa,pontos`. Uma linha por edição: `coreia-1`, `coreia-2`, `coreia-3`, ..., `copa_abertura`, `copa_meio`, `mundial`. Sem `liga`, é torneio internacional. `pontos` lista quanto vale cada colocação no ano, como `10 8 6 5 4 4`; na 2ª etapa, o dobro; na 3ª, o triplo.

**`fases.csv`**: `competicao,id,nome,tipo,grupos,times,recebe,piores_ligas,avancam,melhor_de,melhor_de_decisivo,fearless,semana,semanas,dias`.
- `tipo`: `todos_contra_todos`, `suico`, `eliminacao` ou `eliminacao_dupla`.
- `times`: quantos times a fase tem. Vazio, vale a soma de quem entra. Com mais linhas de vaga do que times, as que sobram não são usadas.
- `recebe`: a fase anterior de onde vêm os classificados. Eles entram depois das vagas diretas.
- `piores_ligas`: esta fase recebe, entre os times da competição, o último classificado de cada uma das N ligas mais fracas no ranking. É a entrada do Mundial, com 4.
- `melhor_de_decisivo`: no suíço, o tamanho das séries que podem classificar ou eliminar.
- `melhor_de` e `fearless` vazios usam a regra da liga; em torneio, a regra geral.
- `dias`: os dias em que há jogos, como `qui sex sab dom`.
- `avancam` é o total da fase, somando os grupos.
- Eliminação dupla com 2 vagas por grupo para quando restam dois times, sem final. É o formato dos grupos da Copa de Abertura.

**`vagas.csv`**: `competicao,fase,origem,liga,etapa,posicao,liga_de,liga_posicao,exceto`.

| `origem` | Quem entra |
|---|---|
| `liga` | Todos os times da liga |
| `classificacao` | O time naquela `posicao` da liga, naquela `etapa` |
| `pontos` | O time da liga com mais pontos no ano que ainda não está na competição |
| `torneio` | O próprio time na `liga_posicao` da competição `liga_de`. Se já entrou, ou não foi aos playoffs da última etapa, entra o próximo da liga dele em pontos |

- No lugar de `liga`, `liga_de` e `liga_posicao` usam a liga de um time de outro torneio: "a liga do campeão da Copa de Abertura". Se ela estiver em `exceto`, vale a do time seguinte na classificação daquele torneio.
- As linhas são resolvidas na ordem, que também é a ordem dos times de cada liga. Uma linha `classificacao` cujo time já entrou é pulada.
- No Mundial: campeões da 3ª etapa, `torneio` com o campeão da Copa do Meio do Ano, `pontos` de cada liga e, por último, `pontos` da liga do vice.

**`calendario.csv`**: `inicio,fim,nome,janela`, em semanas. A última semana define o tamanho do ano.

---

### Tarefa 1: Draft rápido e série em segundo plano

Medido no PC: um jogo leva 9,7 ms, e o draft é 85% disso. Um ano tem cerca de 2.000 jogos.

**Arquivos:** modificar `src/motor/composicao.ts`, `src/motor/indice.ts`, `src/motor/draftIA.ts`; criar `src/mundo/simularSerie.ts`, `testes/motor/draftFixos.json`, `testes/mundo/simularSerie.test.ts`.

**Produz:**
```ts
interface ResumoJogo { vencedor: Equipe; minutos: number; abates: Record<Equipe, number>
  campeoes: Record<Equipe, Record<Posicao, string>>; bans: string[]
  stats: { jogadorId: string; abates: number; mortes: number; assistencias: number }[] }
interface ResumoSerie { placar: Record<Equipe, number>; vencedor: Equipe; jogos: ResumoJogo[] }
simularSerie(c: ConfigSerie): ResumoSerie
```

- [ ] **Passo 1:** gravar em `draftFixos.json` os bans e as escolhas de 40 drafts do mundo base, antes de mexer.
- [ ] **Passo 2: testes que falham**
```ts
it('os 40 drafts gravados continuam iguais', …)                    // passa antes e depois
it('simula MD1, MD3 e MD5 até alguém vencer', …)
it('com Fearless, nenhum campeão se repete na série', …)
it('a mesma semente dá a mesma série', …)
it('as mortes de um time são os abates do outro', …)
```
- [ ] **Passo 3:** rodar e ver os quatro últimos falharem.
- [ ] **Passo 4:** implementar. Em `Indice`, guardar as notas de plano de cada campeão e as sinergias por campeão, e somar em vez de recalcular. A ordem das somas não pode mudar as escolhas.
- [ ] **Passo 5:** rodar `npm test` e `npm run balancear`. Esperado: tudo passa, e um jogo simulado leva até 3,5 ms no PC.

---

### Tarefa 2: Todos contra todos, tabela e agenda

**Arquivos:** criar `src/mundo/formatos/formato.ts`, `src/mundo/formatos/todos.ts`, `src/mundo/classificacao.ts`, `src/mundo/agenda.ts` e os testes em `testes/mundo/`.

**Produz:**
```ts
interface Serie { id: string; rodada: number; grupo: number; a: string; b: string; dia: number
  resultado?: ResumoSerie }
interface ConfigFase { tipo: TipoFase; grupos: number; avancam: number; semente: string
  /** timeId -> região */ regioes: Record<string, string> }
/** `times` vem na ordem das vagas; o primeiro é o cabeça de chave. */
interface Formato {
  rodadas(times: string[], c: ConfigFase): number
  /** Séries da próxima rodada, sem dia. Vazio enquanto a rodada anterior não acabou, ou se a fase acabou. */
  proximas(times: string[], feitas: Serie[], c: ConfigFase): Omit<Serie, 'dia'>[]
  /** Do primeiro ao último, só com a fase encerrada. */
  classificar(times: string[], feitas: Serie[], c: ConfigFase): string[]
}
FORMATOS: Record<TipoFase, Formato>
interface LinhaTabela { timeId: string; vitorias: number; derrotas: number; jogosGanhos: number; jogosPerdidos: number; minutosPorVitoria: number }
montarTabela(times: string[], feitas: Serie[], semente: string): LinhaTabela[]
/** Um bloco de dias seguidos para cada rodada. */
distribuirDias(rodadas: number, semana: number, semanas: number, dias: number[]): number[][]
```

**Regras**
- Grupos em serpentina: com dois grupos, 1, 4, 5, 8 e 2, 3, 6, 7.
- Desempate: confronto direto entre todos os empatados, saldo de jogos, tempo médio de vitória, sorteio com semente. Depois de separar parte dos empatados, os que sobram recomeçam do confronto direto.
- Com grupos, os classificados saem na ordem 1A, 1B, 2A, 2B.
- As séries de uma rodada se espalham pelos dias do bloco dela.

- [ ] **Passo 1: testes que falham**
```ts
it.each([7, 8, 10])('com %i times, cada par se enfrenta uma vez e ninguém joga duas vezes na rodada', …)
it('14 times em 2 grupos: 7 rodadas, com uma folga por time', …)
it('empate de dois times: vale o confronto direto', …)
it('empate triplo circular: decide o saldo de jogos', …)
it('empate total: o sorteio com semente dá sempre a mesma ordem', …)
it('classificados de dois grupos saem 1A, 1B, 2A, 2B', …)
it('9 rodadas em 5 semanas de quinta a domingo: no máximo 2 por semana', …)
it('rodadas demais para os dias disponíveis lança erro com o nome da causa', …)
```
- [ ] **Passo 2:** rodar e ver falhar.
- [ ] **Passo 3:** implementar.
- [ ] **Passo 4:** rodar `npm test`. Esperado: tudo passa.

**Ponto de commit.** Título: `feat - fase regular, tabela e simulação de séries`

---

### Tarefa 3: Chaves e fase suíça

**Arquivos:** criar `src/mundo/formatos/chave.ts`, `src/mundo/formatos/suico.ts`, `testes/mundo/chave.test.ts`, `testes/mundo/suico.test.ts`; modificar `src/mundo/formatos/formato.ts`.

**Consome:** `Formato`, `Serie`, `ConfigFase` da tarefa 2.

**Produz:** `FORMATOS.eliminacao` (2, 4, 8 ou 16 times), `FORMATOS.eliminacao_dupla` (4, 6 ou 8, com grupos), `FORMATOS.suico` (8 ou 16). Para a tela da chave:
```ts
interface CasaDaChave { chave: 'superior' | 'inferior' | 'final'; coluna: number; linha: number; serieId: string | null }
desenharChave(times: string[], feitas: Serie[], c: ConfigFase): CasaDaChave[]
```

**Regras**
- Chave por cabeças: 1 x 8, 4 x 5, 2 x 7, 3 x 6.
- Eliminação dupla com 6: 1 x 4 e 2 x 3 na superior; quem perde enfrenta o 5º ou o 6º na inferior.
- Séries por formato: dupla com 8 tem 14; com 6, 8; com 4, 6; com 4 e `avancam` 2, 5.
- Quem cai na inferior não pega logo o time que acabou de enfrentar, se houver outra opção.
- Suíço de 16: 3 vitórias classificam e 3 derrotas eliminam, em 5 rodadas e 33 séries. Enfrentam-se times de mesma campanha, sem repetir confronto se houver outra combinação. Na primeira rodada, times da mesma região não se enfrentam, se houver outra combinação.
- `Serie` ganha `decisiva: boolean`: no suíço, quando um dos times pode se classificar ou cair. Com 16 times, são 20 séries não decisivas e 13 decisivas.
- Classificação: quem cai mais tarde fica à frente. Empate segue a ordem de entrada na fase; no suíço, menos derrotas e depois saldo de jogos.

- [ ] **Passo 1: testes que falham**
```ts
it.each([[8, 1, 14], [6, 1, 8], [4, 1, 6], [4, 2, 5]])('dupla com %i times e %i vaga(s) tem %i séries', …)
it('na dupla, só sai quem perdeu duas vezes', …)                   // 200 chaves sorteadas
it('com 6 times, o 5º e o 6º começam na inferior', …)
it('eliminação simples de 8: 7 séries, e cabeças 1 e 2 só se cruzam na final', …)
it('suíço de 16: 33 séries, 8 classificados com 3 vitórias e 8 eliminados com 3 derrotas', …)
it('suíço: nenhum confronto repetido em 500 sorteios quando há outra combinação', …)
it('suíço: a primeira rodada não junta times da mesma região', …)
it('suíço: rodadas 1 e 2 e os 1 a 1 da terceira não são decisivos; o resto é', …)
it('depois do suíço, quem fez 3 a 0 enfrenta quem fez 3 a 2', …)
it('classificar devolve todos os times, uma vez cada', …)
```
- [ ] **Passo 2:** rodar e ver falhar.
- [ ] **Passo 3:** implementar. Eliminação dupla é uma tabela fixa por tamanho: cada série diz de onde vêm os dois times.
- [ ] **Passo 4:** rodar `npm test`. Esperado: tudo passa.

---

### Tarefa 4: Planilhas de competições

**Arquivos:** criar `src/pack/lerCompeticoes.ts`, as quatro planilhas em `packs/base/`, `testes/pack/lerCompeticoes.test.ts`, `testes/pack/calendarioBase.test.ts`; modificar `src/tipos.ts`, `src/pack/lerPack.ts`, `testes/pack/packTeste.ts`.

**Produz:** em `src/tipos.ts`, e `Mundo` ganha `competicoes: Competicao[]` e `calendario: Periodo[]`:
```ts
type TipoFase = 'todos_contra_todos' | 'suico' | 'eliminacao' | 'eliminacao_dupla'
interface Vaga { origem: 'liga' | 'classificacao' | 'pontos' | 'torneio'; ligaId?: string; etapa?: number; posicao?: number
  ligaDe?: { competicaoId: string; posicao: number }; exceto: string[] }
interface FaseCompeticao { id: string; nome: string; tipo: TipoFase; grupos: number; times?: number; recebe?: string; pioresLigas?: number; avancam: number; melhorDeDecisivo?: 1 | 3 | 5
  melhorDe?: 1 | 3 | 5; fearless?: boolean; semana: number; semanas: number; dias: number[]; vagas: Vaga[] }
interface Competicao { id: string; nome: string; ligaId?: string; etapa?: number; pontos: number[]; fases: FaseCompeticao[] }
interface Periodo { inicio: number; fim: number; nome: string; janela: boolean }
```

O mundo base segue o calendário e os formatos da seção 3 do design. Na Copa de Abertura, as vagas são: campeões de Coreia, China, Europa, América do Norte, Brasil e Pacífico, vice da Coreia e vice da China. Assim, times da mesma região caem em grupos diferentes.

- [ ] **Passo 1: testes que falham**
```ts
it('lê competição, fases, vagas e calendário', …)
it.each(erros)('%s: aponta arquivo, linha e correção', …)
// fase que recebe de outra inexistente ou posterior; número de times que o formato não aceita;
// rodadas que não cabem nas semanas; mais de 2 séries por semana na fase regular;
// time com dois torneios nas mesmas semanas; liga sem competição; vaga de competição que acaba depois;
// posição maior que o número de times
it('o mundo base cabe em 48 semanas e tem 8, 11 e 19 times nos três torneios', …)
it('trocar melhor_de em regras.csv muda a fase regular daquela liga', …)
```
- [ ] **Passo 2:** rodar e ver falhar.
- [ ] **Passo 3:** implementar o leitor e preencher as planilhas.
- [ ] **Passo 4:** rodar `npm test` e `npm run pack`. Esperado: tudo passa, sem avisos.

**Ponto de commit.** Título: `feat - ligas, torneios e calendário nas planilhas`

---

### Tarefa 5: O ano inteiro

**Arquivos:** criar `src/mundo/vagas.ts`, `src/mundo/temporada.ts`, `src/mundo/estatisticas.ts`, `testes/mundo/temporada.test.ts`, `testes/mundo/vagas.test.ts`, `scripts/temporadas.ts`; modificar `package.json` (`npm run temporadas`).

**Produz:**
```ts
interface EstadoFase { faseId: string; times: string[]; series: Serie[]; classificacao: string[] | null }
interface EstadoCompeticao { entradas: Record<string, string[]> | null; fases: EstadoFase[]; classificacao: string[] | null; estatisticas: Estatisticas }
interface Temporada { numero: number; semente: string; pontosAnteriores: PontosRanking; competicoes: Record<string, EstadoCompeticao> }
interface EnderecoSerie { competicaoId: string; faseId: string; serieId: string }     // o id da série só é único na fase
criarTemporada(mundo: Mundo, numero: number, semente: string, anteriores: Temporada[]): Temporada     // da mais antiga à mais recente
seriesDoDia(t: Temporada, dia: number): (EnderecoSerie & { serie: Serie })[]
configDaSerie(mundo: Mundo, t: Temporada, e: EnderecoSerie): ConfigSerie
jogarDia(mundo: Mundo, t: Temporada, dia: number, jogar: (c: ConfigSerie, e: EnderecoSerie) => ResumoSerie): Temporada
/** Guarda o resultado e, se for o caso, cria a rodada, a fase ou a competição seguinte. */
registrarSerie(mundo: Mundo, t: Temporada, e: EnderecoSerie, r: ResumoSerie): Temporada
calcularRanking(mundo: Mundo, t: Temporada): { ligas: Posto[]; times: Posto[] }     // sempre calculado na hora
pontosDoAno(mundo: Mundo, t: Temporada, ligaId: string): { timeId: string; pontos: number }[]
```

**Regras**
- O melhor colocado na fase é o time `a`, e decide lado ou ordem no primeiro jogo.
- Playoffs e torneios são `decisivo`. A fase regular, não.
- Ranking das ligas: pontos em torneios no ano atual e nos dois anteriores; quanto mais recente, maior o peso (3, 2 e 1). É refeito ao fim de cada torneio, então a Copa do Meio do Ano já conta para o Mundial. No primeiro ano, a média de over dos titulares.
- Empate em pontos do ano: melhor colocação na etapa mais recente.
- Classificação final da competição: a da última fase, seguida dos eliminados nas anteriores.

- [ ] **Passo 1: testes que falham**
```ts
it('um ano inteiro: toda competição termina com campeão e toda série tem resultado', …)
it('ninguém joga duas vezes no mesmo dia', …)                      // 20 sementes
it('Copa do Meio do Ano: a região campeã da Abertura põe o vice direto na chave', …)
it('se essa região for o Brasil, vale a região do próximo colocado na Abertura', …)
it('Mundial: 19 times, 3 por região e 2 do Brasil, mais as vagas do campeão e da região do vice', …)
it('campeão do meio do ano que também vence a 3ª etapa: a região não perde a vaga', …)
it('campeão do meio do ano fora dos playoffs: entra o próximo da região em pontos', …)
it('a entrada tem o último classificado das quatro regiões mais fracas', …)
it('o campeão da 3ª etapa vai ao Mundial mesmo com poucos pontos', …)
it('empate em pontos segue a etapa mais recente', …)
it('uma liga nova de 8 times, só nas planilhas, joga o ano sem mudar o código', …)
it('sobrevive a JSON no meio de cada fase', …)
```
- [ ] **Passo 2:** rodar e ver falhar.
- [ ] **Passo 3:** implementar.
- [ ] **Passo 4:** rodar `npm test` e `npm run temporadas -- 5`. O script mostra campeões, tempo por ano e a relação entre over e títulos. Esperado: nenhum erro, e o time de maior over de cada liga vence de 30% a 70% das etapas. Fora disso, trazer os números ao usuário antes de mexer no motor.

**Ponto de commit.** Título: `feat - temporada completa com torneios internacionais`

---

### Tarefa 6: Carreira e minha série

**Arquivos:** criar `src/mundo/carreira.ts`, `src/ui/carreira.worker.ts`, `testes/mundo/carreira.test.ts`; modificar `src/dia/dia.ts`, `src/dia/save.ts`, `testes/dia/dia.test.ts`.

**Produz:**
```ts
interface Carreira { versao: number; id: string; manager: string; timeId: string; semente: string
  mundo: Mundo; dia: number; temporada: Temporada
  anteriores: Temporada[]            // as duas últimas, sem estatísticas
  historico: { temporada: number; campeoes: Record<string, string> }[] }
type Parada = { tipo: 'minhaSerie'; endereco: EnderecoSerie } | { tipo: 'faseEncerrada'; fases: EnderecoFase[] } | { tipo: 'fimDoAno' }
criarCarreira(mundo: Mundo, p: { id: string; manager: string; timeId: string; semente: string }): Carreira
/** Simula as séries dos outros no dia atual e passa ao seguinte. Se há série minha sem resultado, só avisa. */
avancarDia(c: Carreira): { carreira: Carreira; parada: Parada | null }
minhaSerieDeHoje(c: Carreira): (EnderecoSerie & { serie: Serie }) | null
proximaSerie(c: Carreira): (EnderecoSerie & { serie: Serie }) | null
/** O dia de jogo da minha série de hoje, com as regras da fase. */
criarMinhaSerie(c: Carreira, modos: Pick<Preparo, 'modoDraft' | 'modoPartida' | 'estilo' | 'relogio'>): Dia
registrarMinhaSerie(c: Carreira, d: Dia): Carreira
virarAno(c: Carreira): Carreira
// ui/carreira/avancarDias.ts: o worker manda um Passo por dia, só com as competições que mudaram
aplicarPasso(c: Carreira, p: Passo): Carreira
// dia.ts: sem o terceiro argumento, continua sendo o amistoso
criarDia(mundo: Mundo, preparo: Preparo, oficial?: Pick<ConfigSerie, 'melhorDe' | 'decisivo' | 'escolheNoPrimeiro'> & { regras: Regras }): Dia
```

- A semente de cada série é `semente da carreira : temporada : serieId`. Reabrir o jogo não muda o resultado dela.
- O worker recebe a carreira, avança dia a dia e devolve cada dia concluído, até uma parada ou um pedido para parar.
- Em `Dia`, eu sou sempre a equipe `a`. Se eu for o time `b` da série, `registrarMinhaSerie` inverte o placar e as estatísticas.

- [ ] **Passo 1: testes que falham**
```ts
it('avançar para no dia da minha série e não passa dela sem resultado', …)
it('os outros jogos do mesmo dia acontecem', …)
it('meu resultado entra na tabela, sendo eu o time a ou o b', …)
it('a minha série usa MD, Fearless e draft da fase', …)
it('eliminado, avanço até o fim do ano sem travar', …)
it('virar o ano guarda os campeões e começa no dia 0 com tabelas zeradas', …)
it('avançar 30 dias de uma vez ou em partes, com JSON no meio, dá a mesma carreira', …)
it('registrar a mesma série duas vezes lança erro', …)
it('o amistoso continua igual', …)
```
- [ ] **Passo 2:** rodar e ver falhar.
- [ ] **Passo 3:** implementar.
- [ ] **Passo 4:** rodar `npm test`. Esperado: tudo passa.

---

### Tarefa 7: Carreiras salvas

**Arquivos:** criar `src/save/banco.ts`, `src/save/formato.ts`, `src/save/carreiras.ts`, `testes/save/carreiras.test.ts`; modificar `package.json` (`fake-indexeddb`).

**Produz:**
```ts
interface ResumoCarreira { vaga: 1 | 2 | 3; manager: string; time: Time; temporada: number; dia: number }
interface Carreiras {
  listar(): Promise<ResumoCarreira[]>
  /** A série já vem refeita, no ponto em que parou. */
  abrir(vaga: number): Promise<{ ok: true; carreira: Carreira; serie: Dia | null; aviso: string | null } | { ok: false; motivo: string }>
  /** Também cria, em vaga vazia. 'outraAba' se a vaga mudou desde que esta aba a abriu. */
  guardar(vaga: number, c: Carreira): Promise<'ok' | 'cheio' | 'outraAba'>
  guardarSerie(vaga: number, d: Dia | null): Promise<'ok' | 'cheio' | 'outraAba'>
  apagar(vaga: number): Promise<void>
  exportar(vaga: number): Promise<Blob>
  /** Troca o que houver na vaga: a tela confirma antes. */
  importar(vaga: number, arquivo: Blob): Promise<{ ok: true } | { ok: false; motivo: string }>
}
MIGRACOES: Record<number, (antiga: unknown) => unknown>   // versão -> versão seguinte
```

- Guarda ao parar de avançar, a cada 7 dias durante o avanço, ao minimizar ou fechar o jogo e depois da minha série. Cada ação na minha série guarda só a série.
- A série da carreira é refeita com o mundo da própria carreira. A do amistoso leva a sua cópia, como já é hoje.
- Mantém o estado anterior. Se o atual não abrir, usa o anterior e avisa.
- Registrar o resultado e apagar a série é uma só transação: nunca fica uma sem a outra.
- Pede armazenamento permanente ao navegador ao criar a primeira carreira.
- Uma carreira nunca é apagada por mudança de versão: ou migra, ou continua guardada e pode ser exportada.

- [ ] **Passo 1: testes que falham**
```ts
it('três carreiras não se misturam', …)
it('estado atual estragado: abre o anterior e avisa', …)
it('versão antiga passa pelas migrações', …)
it('versão mais nova que o jogo: não abre, não apaga e explica', …)
it('série de outra versão do motor: a carreira abre no dia da série, e ela recomeça', …)
it('duas abas: a mais antiga recebe outraAba e não grava', …)
it('sem espaço: devolve cheio e o que estava guardado continua inteiro', …)
it('exportar e importar devolve a mesma carreira', …)
it('arquivo que não é uma carreira: explica e não muda nada', …)
```
- [ ] **Passo 2:** rodar e ver falhar.
- [ ] **Passo 3:** implementar.
- [ ] **Passo 4:** rodar `npm test`. Esperado: tudo passa.

**Ponto de commit.** Título: `feat - carreira dia a dia com três saves`

---

### Tarefa 8: Telas da carreira

**Arquivos:** criar `src/ui/carreira/{Entrada,NovaCarreira,TelaCarreira,Menu,Inicio,Avancando,Novidades,FimDoAno,Placares,useCarreira}` e `carreira.css`, `src/ui/{Amistoso,Serie}.tsx`, `src/ui/carreiraWorker.ts`, `src/ui/baixar.ts`, `src/mundo/consultas.ts`, `testes/ui/carreira.test.tsx`; modificar `src/ui/App.tsx`, `src/ui/main.tsx`, `src/ui/resultado/FimDaSerie.tsx`, `scripts/telas.mjs`.

**Telas**
- **Entrada:** três vagas de carreira, com escudo, manager, temporada e semana, mais **Amistoso**. Apagar pede confirmação. Exportar e importar ficam em cada vaga, e importar por cima de uma carreira também pede confirmação.
- **Nova carreira:** nome do manager, liga e time, com over médio e orçamento à vista.
- **Início:** à esquerda, a próxima série com os dois escudos, competição, fase, MD e dia. À direita, resumo da tabela com o meu time em destaque e a agenda da semana. O botão amarelo é **Jogar** no dia da série e **Avançar** nos outros.
- **Avançando:** cada dia com jogos fica na tela com os placares até o toque em **Próximo dia** (pedido do usuário). Dias sem jogos passam sozinhos. **Pular placares** vai até a próxima parada, e **Parar** interrompe ao fim do dia.
- **Durante a série:** uma seta de sair volta ao Início da carreira, com a série guardada. No amistoso, volta à entrada.
- **Fim da série:** na carreira, o botão é **Voltar à carreira**.
- **Fim do ano:** campeões de cada competição, a minha campanha e **Começar a temporada 2**.
- O dia aparece como "Semana 3, sábado". Não há datas reais.

- [ ] **Passo 1: testes que falham**
```ts
it('cria a carreira, avança até o primeiro jogo, joga e vê a tabela mudar', …)
it('dois toques em Avançar valem um', …)
it('Parar interrompe no fim do dia, e o Início mostra esse dia', …)
it('reabrir no meio da minha série continua a série', …)
it('o amistoso não mexe na carreira', …)
it('Sair no meio da série volta à entrada, e a série continua guardada', …)
it('sem espaço no aparelho: avisa e oferece exportar', …)
it('fim do ano mostra os campeões e começa o próximo', …)
```
- [ ] **Passo 2:** rodar e ver falhar.
- [ ] **Passo 3:** implementar no estilo Palco, com a skill frontend-design.
- [ ] **Passo 4:** rodar `npm test`, `npm run build` e `npm run telas`, e olhar as fotos em 844 x 390 e 740 x 330.
- [ ] **Passo 5: revisão do usuário** das telas, antes da tarefa 9.

**Ponto de commit.** Título: `feat - telas de carreira e início`

---

### Tarefa 9: Aba Mundo

**Arquivos:** criar `src/ui/mundo/{Mundo,Competicao,Tabela,Chave,Jogos,Estatisticas,Campeoes,Passador}` e `mundo.css`, `testes/ui/mundo.test.tsx`; modificar `src/ui/carreira/{Menu,TelaCarreira,Inicio,FimDoAno}.tsx`, `src/mundo/consultas.ts`, `scripts/telas.mjs`.

**Consome:** `EstadoCompeticao`, `montarTabela`, `desenharChave`, `Estatisticas`, `Ranking`.

**Telas**
- **Minha liga** primeiro e em destaque. Depois, as outras ligas, os torneios, os rankings e o histórico de campeões.
- Cada competição tem **Tabela**, **Chave**, **Jogos** e **Estatísticas**. Só aparecem as abas que aquele formato usa.
- Jogos por rodada, com placar da série. Tocar abre cada jogo com duração, abates e campeões.
- Estatísticas: jogadores por abates, mortes e assistências; campeões por escolhas, bans e vitórias.
- A chave da eliminação dupla rola para os lados e abre na rodada atual.

- [ ] **Passo 1: testes que falham**
```ts
it('minha liga vem primeiro, com o meu time em destaque', …)
it('a tabela marca quem se classifica, conforme a planilha', …)
it('a chave mostra "a definir" antes dos jogos e os times depois', …)
it('grupos da Liga Chinesa aparecem separados', …)
it('competição que ainda não começou diz a semana em que começa', …)
it('campeão com menos de 5 jogos não lidera a taxa de vitória', …)
```
- [ ] **Passo 2:** rodar e ver falhar.
- [ ] **Passo 3:** implementar.
- [ ] **Passo 4:** rodar `npm test`, `npm run build` e `npm run telas`, e olhar as fotos.

**Ponto de commit.** Título: `feat - ligas, chaves e estatísticas do mundo`

---

### Tarefa 10: Conferência final

- [x] **Passo 1:** `npm run temporadas -- 20`. Esperado: 20 anos sem erro, sem time jogando duas vezes no dia e com o save abaixo de 5 MB no último ano.
- [x] **Passo 2:** medir uma semana cheia no Chrome com a CPU 4x mais lenta. Esperado: até 2 segundos, sem a tela travar.
- [x] **Passo 3:** rodar `npm test`, `npm run test:balanceamento`, `npm run build` e `npm run telas`.
- [x] **Passo 4:** atualizar o `README.md` com as planilhas novas e a carreira.
- [x] **Passo 5: revisor independente**, e correção do que for importante.
- [ ] **Passo 6: revisão do usuário.** Jogar uma etapa inteira no celular e simular o resto do ano.

## Parte pronta quando

- Dá para criar uma carreira, jogar um ano inteiro e começar o seguinte, no Android e no iPhone.
- Fechar o jogo em qualquer momento não perde mais do que o dia em andamento.
- Uma liga nova funciona só com planilhas.
- Vinte anos simulados terminam sem erro.

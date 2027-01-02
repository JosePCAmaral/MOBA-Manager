# Etapa 3D, Finanças, torcida, eventos e produtos: plano de implementação

> **Para agentes:** SUB-SKILL OBRIGATÓRIA: use superpowers:subagent-driven-development ou superpowers:executing-plans para executar este plano tarefa a tarefa. Os passos usam caixas (`- [ ]`).

**Objetivo:** uma aba Finanças em que você vê de onde vem e para onde vai o dinheiro da org, escolhe patrocinadores, marca eventos e lança produtos. Tudo isso rende conforme o número de fãs e a aprovação deles.

**Arquitetura:** só o meu time tem finanças detalhadas, em `carreira.financas`. Os outros continuam recebendo o orçamento inteiro, 1/48 por semana, como na 3C. Todo dinheiro do meu time passa por uma função, `lancar`, que muda o caixa e o extrato juntos. Torcida, patrocínios, eventos e produtos fecham uma vez por semana, no domingo, a partir do que já está guardado na temporada.

**Tecnologias:** as mesmas. TypeScript, React, Vitest, Papa Parse. Nenhuma biblioteca nova.

**Design:** [design-primeira-versao.md](design-primeira-versao.md), seção 7, "Finanças" e "Abas", e seção 8.

## O que entra agora

| Bloco | Partes | Tarefas |
|---|---|---|
| A. Dinheiro | Extrato, cota da liga, prêmios, salário da staff | 1 e 2 |
| B. Torcida e receitas | Fãs, aprovação, patrocínios, eventos, produtos | 3 a 6 |
| C. Limites | Saldo negativo, orçamento que cresce, previsão | 7 |
| D. Telas | Aba Finanças, avisos, paradas | 8 a 10 |
| E. Conferência | Balanceamento, revisor, celular | 11 |

Ficam para a 3E: metas da diretoria, confiança, demissão, reputação, propostas de emprego, prêmios individuais e recordes.

## Decisões a confirmar

O plano segue a coluna do meio.

| Tema | Proposta | Por quê |
|---|---|---|
| Orçamento | Deixa de cair pronto no seu time e vira cota da liga (70%), patrocínios (23%) e prêmios (10%, em média). Os 3% a mais cobrem a staff | Quem não abre a aba continua com mais ou menos o dinheiro de hoje |
| Outros times | Continuam com o orçamento simples, sem fãs nem patrocínios | O equilíbrio de 20 anos medido na 3C não muda, e a semana não fica mais lenta |
| O que se ganha com renda maior | O dinheiro extra entra no caixa. Na virada do ano, o orçamento da org também cresce, até 15% por ano e no máximo o dobro do inicial. Com ele, sobe o limite de salários | Sem isso, a renda extra não traria jogadores melhores |
| Patrocínios | Três espaços: principal, camisa e apoio. Cada um recebe três ofertas, da mais segura à que depende de uma meta. Sem escolha em 3 semanas, a direção assina a mais segura | É uma decisão real, sem obrigar ninguém |
| Eventos | Um por vez, marcado de 2 a 8 semanas antes. Encontro com fãs e transmissão especial cansam os titulares. Repetir o mesmo evento logo rende menos | Sem custo além do dinheiro, bastaria apertar o botão toda semana |
| Produtos | Um lote de cada produto por vez. Vende por 12 semanas, e a sobra sai por 20% do custo | Errar a quantidade ou o preço precisa custar algo |
| Saldo negativo | Não contrata, não cria categoria da base, não marca evento nem lança produto. Renovar continua valendo. Depois de 8 domingos seguidos, a direção vende um jogador por semana, só com a janela aberta | Bloquear renovações faria o time perder gente por um aperto passageiro |
| Staff | Recebe salário conforme a qualidade. Trocar não tem multa | Hoje a staff é de graça |
| Menu | Finanças é a sexta aba. Som e Sair passam para um botão só, "Opções" | Em 740 x 330 só cabem sete botões de 44 px |

## Restrições globais

- **Nunca executar `git commit` nem `git push`.** Nos pontos de commit, entregar título e descrição para o usuário.
- Identificadores em português, sem acentos. Textos para o jogador em português, com acentos.
- `src/motor`, `src/pack`, `src/dia` e `src/mundo` não importam React nem DOM, e não usam `Math.random` nem `Date`. `src/motor` não importa `src/mundo`.
- Nenhuma liga, competição, semana, time, patrocinador ou duração do ano fixos no código. "48" neste plano é o ano do pack base: no código, `semanasDoAno(mundo)`. Números de balanceamento só em `src/motor/constantes.ts`.
- A mesma carreira com as mesmas ações dá o mesmo resultado. O estado é só dados e sobrevive a JSON. Valores em reais são inteiros.
- **Cuidar das finanças é opcional:** sem abrir a aba, a carreira funciona e o dinheiro não aperta.
- **Nada mexe nas séries dos outros times.** As finanças não mudam atributo de jogador. Só o cansaço de um evento chega ao jogo.
- Nenhuma tela mostra chance nem retorno exatos. A faixa mostrada sempre contém o resultado se fãs e aprovação não mudarem, e a tela diz isso.
- Referência de 844 x 390; o essencial cabe em 740 x 330. Toque de 44 px, texto de 13 px, estilo Palco, `useTelaNova` em botões que tomam o lugar de outros. O que não se desfaz pede confirmação.
- Nenhum texto afirma algo falso nem supõe o gênero de alguém.
- Com a CPU 4x mais lenta: a semana mais cheia em até 2,4 s; a virada do ano, em até 1 s.
- Ações de finanças usam `mudarTime(f, true)`: não valem com a minha série em andamento.

## Foco de revisão

1. Fechar o jogo logo depois de assinar, marcar ou lançar: o dinheiro entrou ou saiu uma vez só, e o extrato bate com o caixa (tarefas 1 e 10).
2. O jogador da coleção é vendido, dispensado ou se aposenta com o lote à venda: as vendas param, a sobra é liquidada e a tela continua mostrando o nome (tarefa 6).
3. Carreira da 3C aberta no meio do ano ou de uma série: a série continua igual, e não há pagamento em dobro nem prêmio de etapa já encerrada (tarefas 1 e 2).
4. Pack sem `patrocinadores.csv`, sem a coluna `premios`, ou com um time em liga sem jogos: a carreira roda o ano inteiro (tarefas 2 e 4).
5. Saldo negativo com elenco mínimo, ou com a janela fechada: a direção nunca deixa uma posição vazia, e a tela diz quando ela pode vender (tarefa 7).

## Arquivos

```
src/mundo/financas.ts       estado, lancar, extrato, orcamentoDe, previsão, semana da org
src/mundo/receitas.ts       cota, prêmios, salário da staff
src/mundo/torcida.ts        fãs, aprovação, ídolos
src/mundo/patrocinios.ts    ofertas, metas, assinatura
src/mundo/eventos.ts        marcar, cancelar, resultado
src/mundo/produtos.ts       demanda, lote, vendas da semana, sobra
src/ui/financas/            TelaFinancas, Resumo, Patrocinios, Eventos, Produtos, financas.css
packs/base/patrocinadores.csv
```

As regras usam `carreira.financas` do meu time. Quando a 3E permitir trocar de time, `criarFinancas` recomeça com o time novo.

## O estado novo

```ts
type Categoria = 'cota' | 'patrocinios' | 'premios' | 'eventos' | 'produtos' | 'vendas'
  | 'salarios' | 'staff' | 'base' | 'contratacoes' | 'dispensas' | 'organizacao'
/** Receita positiva, despesa negativa. Um evento lança custo e renda na mesma categoria. */
type Extrato = Record<Categoria, number>

interface Patrocinio {
  id: string; marca: string; espaco: 0 | 1 | 2
  /** Por ano. */
  fixo: number; bonus: number; meta: Meta
  /** Última temporada. */
  fim: number
  /** A temporada em que o bônus já foi pago. */
  pagoEm?: number
}
type Meta = { tipo: 'vitorias'; porcento: number } | { tipo: 'posicao'; ate: number } | { tipo: 'fas'; quantos: number }

interface Evento { tipo: TipoEvento; semana: number; custo: number }          // semana desde o começo da carreira
interface EventoFeito extends Evento { renda: number; fas: number; aprovacao: number }
interface Lote {
  id: number; produto: TipoProduto
  /** Só na coleção. O nick fica guardado: a pessoa pode sair do jogo. */
  jogador?: { id: string; nick: string }
  quantidade: number; preco: number; custo: number; vendidos: number
  /** Semana desde o começo da carreira. */
  inicio: number
  /** Só depois de encerrado. */
  sobra?: number
}

interface Financas {
  /** O orçamento da org nesta temporada: dá o limite de salários e o do caixa. */
  orcamento: number
  extrato: Extrato
  anterior: Extrato | null
  saldoInicial: number
  /** O caixa depois de cada domingo desta temporada. */
  saldos: number[]
  fas: number
  /** 0 a 100 */
  aprovacao: number
  /** Jogadores do meu time, refeito a cada domingo. */
  idolos: string[]
  /** Por que a aprovação mudou na última semana. */
  motivos: { tipo: MotivoDaTorcida; aprovacao: number; nick?: string }[]
  patrocinios: Patrocinio[]
  ofertas: Patrocinio[]
  /** espaço -> semana em que ele ficou vazio */
  vagoDesde: Record<number, number>
  evento: Evento | null
  eventosFeitos: EventoFeito[]
  lotes: Lote[]
  semanasNoVermelho: number
}
```

- `Carreira` ganha `financas: Financas | null`, nula só enquanto é criada, como `base`. `CARREIRA.versaoSave` vai a 5. `DIA.versaoSave` não muda.
- **Migração 4 para 5:** `financas: null` e `mundo.patrocinadores: []`. `completarCarreira` cria as finanças com o caixa de hoje como `saldoInicial` e o extrato zerado.
- **Invariante:** `caixa do meu time = saldoInicial + soma do extrato`, sempre. `dinheiroConfere(c)` em `testes/mundo/apoio.ts` verifica isso, e todos os testes de finanças a chamam.
- `eventosFeitos` guarda os 12 últimos, e `lotes`, os abertos e os 12 últimos encerrados.

## Os números

Valores de partida, em `FINANCAS`. A tarefa 11 mede e ajusta dentro das metas.

**Receita do meu time.** `O` é o orçamento dele em `times.csv`, e não o que cresce a cada ano. Assim a renda não alimenta a si mesma.

| Fonte | Valor |
|---|---|
| Cota da liga | 70% de `O` por ano, em parcelas semanais. Em liga sem etapas, 80% |
| Patrocínio principal, camisa, apoio | 12%, 7% e 4% de `O`, vezes `(fãs / fãs iniciais)^0,5 x (0,85 + 0,3 x aprovação / 100)` no dia da oferta |
| Prêmio de etapa | Bolsa de 10% da soma dos orçamentos da liga, dividida pelas etapas do ano e repartida pelos `pontos` de cada colocação |
| Prêmio de torneio | Bolsa de uma vez o orçamento médio dos times tier 1, vezes `pontos do campeão / maior pontos de campeão entre os torneios`, repartida do mesmo jeito |

- A coluna opcional `premios` em `competicoes.csv`, com valores por colocação separados por espaço, substitui a conta. O pack base não a usa.
- **Staff:** `0,6% do orçamento médio da liga x 2^((qualidade - 60) / 15)` por pessoa, por ano. Entra no limite de 90%, só no meu time.

**Torcida**

- Fãs iniciais: `60.000 x (O / 1 milhão)^0,8`, ou a coluna opcional `fas` em `times.csv`. Dá 214 mil para um time de R$ 4,9 milhões e 2,1 milhões para o mais rico, de R$ 86,4 milhões. A aprovação começa em 50.
- Aprovação, a cada domingo: volta 5% do caminho até 50, e soma os motivos da semana.

| Motivo | Aprovação | Fãs |
|---|---|---|
| Cada série | `6 x (1 ou 0 - esperado)`, com o esperado de 0,1 a 0,9 pela diferença de over | |
| Título de etapa / de torneio | +8 / +15 | +3% / +6% |
| Contratar alguém do nível de ídolo | +4 | +1% |
| Perder um ídolo, por venda, multa ou dispensa | -8 | -1% |
| Toda semana | | `0,4% x (aprovação - 50) / 50` |

- Ganho de fãs perde força ao crescer: multiplicado por `1 - fãs / (6 x iniciais)`. Mínimo: 30% dos iniciais.
- **Ídolo:** até dois titulares com over pelo menos 2 pontos acima da média dos titulares da liga.

**Patrocínios:** cada oferta vale o mesmo no total esperado. Segura: fixo 95%, bônus 10%. Equilibrada: 75% e 50%. Ousada: 50% e 100%. Duram 1 ou 2 temporadas. A meta é calibrada pela força do time na liga para ser cumprida perto de metade das vezes.

**Eventos.** `renda = fãs x valor por fã x (0,5 + 1,4 x aprovação / 100) x desgaste x sorte`

| | Custo e valor por fã | Aprovação | Fãs | Cansaço dos titulares |
|---|---|---|---|---|
| Encontro com fãs | R$ 0,20 | +3 | | o de um treino em equipe |
| Torneio amador | R$ 0,50 | | +1% | nenhum |
| Transmissão especial | R$ 0,12 | +1 | +0,3% | o de um treino em equipe |

- Empata com a aprovação perto de 36. Desgaste: 0,7 para cada evento igual nas 12 semanas anteriores. Sorte: de 0,8 a 1,2.
- Cancelar até o domingo anterior devolve metade do custo.

**Produtos.** `demanda em 12 semanas = fãs x taxa x 2 x max(0, 1 - preço / (2 x aceito)) x desgaste x sorte`, com `aceito = preço de referência x (0,7 + 0,6 x aprovação / 100)`

| | Custo por unidade | Preço de referência | Taxa |
|---|---|---|---|
| Camisa | R$ 60 | R$ 150 | 0,4% |
| Mousepad | R$ 35 | R$ 90 | 0,3% |
| Coleção de um jogador | R$ 90 | R$ 240 | 0,1%, e o dobro se for ídolo |

- Desgaste: 0,85 para cada lote igual lançado nas 24 semanas anteriores. A cada domingo vende 1/12 da demanda, recalculada com os fãs e a aprovação do dia, até acabar.

**Orçamento na virada:** `receitas do ano, sem vendas de jogadores e com o lucro de eventos e produtos`, limitadas a 0,9 e 1,15 vez o orçamento anterior, e entre `O` e `2 x O`.

---

## Bloco A: dinheiro

### Tarefa 1: O livro-caixa

**Arquivos:** criar `src/mundo/financas.ts`, `testes/mundo/financas.test.ts`; modificar `src/mundo/{carreira,completar,contratos,negociar,base,viradaDoAno}.ts`, `src/save/formato.ts`, `src/ui/carreira/avancarDias.ts`, `src/ui/mercado/Termos.tsx`, `src/motor/constantes.ts`, `src/tipos.ts`, `testes/mundo/apoio.ts`, `testes/save/carreiras.test.ts`, `testes/ui/semana.test.tsx`.

**Produz:**
```ts
criarFinancas(c: Carreira): Carreira
/** A única forma de mudar o caixa do meu time. `valor` positivo entra. */
lancar(c: Carreira, categoria: Categoria, valor: number): Carreira
/** O do meu time é o das finanças; o dos outros, o da planilha. */
orcamentoDe(c: Carreira, timeId: string): number
fecharAnoDasFinancas(c: Carreira): Carreira     // extrato vira `anterior`, saldos zeram
parcela(porAno: number, semana: number, semanas: number): number   // passa a ser exportada de contratos.ts
```

**Regras**
- Passam por `lancar`, no meu time: `pagarSemana` (cota, salários e base), `transferir` (contratações e vendas), `dispensarDoTime` (dispensas), `criarCategoria` (base) e `recolherSobra` (organização).
- `folgaNaFolha`, `folgaFirme`, `recolherSobra` e `folhaEmTexto` usam `orcamentoDe`. O custo da base e `riquezaDasLigas` continuam com o da planilha.
- Nesta tarefa, a cota ainda é 100% de `O`. O dinheiro não muda em relação à 3C.
- `Passo` ganha `financas`, levada só quando mudou.

- [ ] **Passo 1: testes que falham**
```ts
it('o caixa é o saldo inicial mais o extrato, depois de um ano com compra, venda, dispensa e academy nova', …) // dinheiroConfere
it('a sobra recolhida na virada aparece como organização', …)
it('depois da virada, o extrato do ano fica em anterior e o novo começa do zero', …)
it('com as finanças, cada caixa do mundo é igual ao da 3C depois de um ano', …)       // valores gravados antes da mudança
it('carreira da versão 4 no meio de uma série abre, e a série continua igual', …)
it('abrir a mesma carreira antiga duas vezes cria as mesmas finanças', …)
it('o passo leva as finanças, e a tela chega ao mesmo estado do worker', …)
```
- [ ] **Passo 2:** rodar `npm test -- testes/mundo/financas.test.ts testes/save testes/ui/semana.test.tsx`. Esperado: falham por falta de `financas`.
- [ ] **Passo 3:** implementar.
- [ ] **Passo 4:** rodar `npm test`. Esperado: tudo passa. Procurar por `caixa:` em `src/mundo` e confirmar que nenhum lugar muda o caixa do meu time fora de `lancar`.

**Ponto de commit.** Título: `feat - extrato das finanças do time`

---

### Tarefa 2: Cota, prêmios e salário da staff

**Arquivos:** criar `src/mundo/receitas.ts`, `testes/mundo/receitas.test.ts`; modificar `src/mundo/{contratos,semana}.ts`, `src/pack/lerCompeticoes.ts`, `src/tipos.ts` (`Competicao.premios?: number[]`), `src/ui/time/Staff.tsx`, `testes/pack/lerCompeticoes.test.ts`, `testes/ui/time.test.tsx`.

**Produz:**
```ts
cotaAnual(c: Carreira): number
premiosDa(mundo: Mundo, competicao: Competicao): number[]          // por colocação, em reais
salarioDaStaff(mundo: Mundo, m: MembroStaff, ligaId: string): number
/** Encerradas na semana que fecha. */
pagarPremios(c: Carreira, semana: number): Carreira
/** Depois dos jogos de domingo, antes do mercado dos outros times. Cada tarefa seguinte entra aqui. */
fecharSemanaDaOrg(c: Carreira, semana: number): Carreira            // em financas.ts
```

**Regras**
- A ordem do domingo: torcida, patrocínios, evento, produtos, prêmios, pagamentos, direção. Só então `negociarDaIA`.
- Até a tarefa 4, os 23% dos patrocínios entram junto com a cota, para o jogo ficar equilibrado entre um commit e outro.
- Um prêmio é pago no domingo da semana em que foi jogada a última série da competição. A colocação vem de `colocacao`.
- `gastoAnual` do meu time soma a staff. Em Staff, cada pessoa mostra o salário, e a troca confirma a diferença por ano.
- Um candidato que passaria do limite de 90% aparece com o motivo. `contratar` recusa pelo mesmo motivo.

- [ ] **Passo 1: testes que falham**
```ts
it('a soma dos prêmios de uma etapa é a bolsa dela, com mais ou com menos times que pontos', …)
it('a coluna premios substitui a conta, e um valor negativo é erro com a linha', …)
it('o prêmio da etapa é pago uma vez, no domingo em que ela termina', …)
it('carreira aberta depois do fim de uma etapa não recebe o prêmio dela', …)
it('time em liga sem etapas recebe 80% de cota e fecha o ano sem erro', …)
it('staff de qualidade 75 custa o dobro da de 60', …)
it('nenhum time do pack base começa com salários, staff e base acima de 90%', …)
it('a staff que não cabe no limite mostra o motivo no lugar do botão', …)
```
- [ ] **Passo 2:** rodar os arquivos e ver falhar.
- [ ] **Passo 3:** implementar.
- [ ] **Passo 4:** rodar `npm test`. Esperado: tudo passa.

**Ponto de commit.** Título: `feat - cota da liga, prêmios e salário da staff`

---

## Bloco B: torcida e receitas

### Tarefa 3: Fãs e aprovação

**Arquivos:** criar `src/mundo/torcida.ts`, `testes/mundo/torcida.test.ts`; modificar `src/mundo/financas.ts`, `src/pack/lerPack.ts` e `src/tipos.ts` (`Time.fas?: number`), `testes/pack/lerPack.test.ts`.

**Produz:**
```ts
fasIniciais(time: Time): number
idolosDe(c: Carreira): string[]
seguirTorcida(c: Carreira, semana: number): Carreira
/** Aplica na hora um ganho de fãs, já com a perda de força e o mínimo. */
somarFas(c: Carreira, parte: number): number
```

**Regras**
- Tudo sai do que já está guardado: séries com `dia` na semana, competições encerradas nela e `mercado.movimentos` com a `semana` que fecha. Nenhum código novo roda nos dias.
- Negócios feitos no próprio fechamento de domingo têm a semana seguinte e contam no outro domingo, uma vez só.
- "Perder um ídolo" compara com `idolos` do domingo anterior, e não com o over de hoje. Aposentadoria não tira aprovação.
- `motivos` guarda o que mudou, do maior ao menor.

- [ ] **Passo 1: testes que falham**
```ts
it('vencer um time mais forte sobe mais do que vencer um mais fraco', …)
it('perder para um time bem mais forte tira menos de 1 ponto', …)
it('sem jogos, a aprovação volta em direção a 50', …)
it('vender um ídolo tira 8 pontos uma vez só', …)
it('o ídolo levado pela multa no domingo conta no domingo seguinte', …)
it('o título de um torneio dá 6% de fãs', …)
it('aprovação fica entre 0 e 100, e os fãs, entre 30% e 6 vezes os iniciais, em 20 anos só de vitórias ou só de derrotas', …)
it('pack sem a coluna fas calcula pelo orçamento', …)
```
- [ ] **Passo 2:** rodar e ver falhar.
- [ ] **Passo 3:** implementar.
- [ ] **Passo 4:** rodar `npm test`. Esperado: tudo passa.

**Ponto de commit.** Título: `feat - fãs e aprovação da torcida`

---

### Tarefa 4: Patrocínios

**Arquivos:** criar `src/mundo/patrocinios.ts`, `packs/base/patrocinadores.csv`, `testes/mundo/patrocinios.test.ts`; modificar `src/pack/lerPack.ts`, `src/tipos.ts` (`Mundo.patrocinadores: Patrocinador[]`), `src/mundo/{financas,receitas,viradaDoAno}.ts`, `testes/pack/{lerPack,mundoBase}.test.ts`.

**Produz:**
```ts
interface Patrocinador { id: string; nome: string; regiaoId?: string }      // tipos.ts; sem região, aparece em todas
assinarPatrocinio(c: Carreira, ofertaId: string): Carreira
metaCumprida(c: Carreira, meta: Meta): boolean
progressoDaMeta(c: Carreira, meta: Meta): { agora: number; alvo: number } | null
seguirPatrocinios(c: Carreira, semana: number): Carreira
```

**Regras**
- `patrocinadores.csv`: `id,nome` e `regiao` opcional. A planilha é opcional. O pack base traz 40 marcas inventadas, sem nome de empresa real, 4 por região e o resto sem região.
- Sem marcas no pack, ou em uma carreira antiga, elas se chamam "Marca A", "Marca B" e assim por diante.
- A carreira começa com os três espaços ocupados pela oferta segura. O apoio termina no ano 1, e os outros, no ano 2.
- Um contrato acaba na virada. O espaço vazio recebe três ofertas de marcas que não estão no time. Depois de 3 semanas, a direção assina a segura.
- Vitórias e fãs são conferidos no fim da temporada. Posição, quando uma etapa termina. O bônus é pago uma vez por temporada, na categoria `patrocinios`.
- Time em liga sem etapas só recebe metas de fãs.
- Sai da cota a parte provisória da tarefa 2.

- [ ] **Passo 1: testes que falham**
```ts
it('a carreira começa com três patrocínios, que somam perto de 23% do orçamento por ano', …)
it('a oferta assinada ocupa o espaço e as outras duas somem', …)
it('sem escolha, a direção assina a segura no terceiro domingo', …)
it('o bônus de posição é pago uma vez, mesmo com duas etapas cumpridas', …)
it('com o dobro dos fãs, a oferta é cerca de 41% maior', …)
it('pack sem patrocinadores.csv usa marcas genéricas e vira dois anos', …)
it('nenhuma marca ocupa dois espaços', …)
it('região inexistente em patrocinadores.csv é erro com a linha', …)
```
- [ ] **Passo 2:** rodar e ver falhar.
- [ ] **Passo 3:** implementar.
- [ ] **Passo 4:** rodar `npm test`. Esperado: tudo passa.

**Ponto de commit.** Título: `feat - patrocínios com valor fixo e bônus por meta`

---

### Tarefa 5: Eventos

**Arquivos:** criar `src/mundo/eventos.ts`, `testes/mundo/eventos.test.ts`; modificar `src/mundo/financas.ts`, `src/motor/constantes.ts`.

**Produz:**
```ts
type TipoEvento = 'encontro' | 'torneio' | 'transmissao'
/** Com os fãs e a aprovação de hoje. Contém o resultado se eles não mudarem. */
previsaoDoEvento(c: Carreira, tipo: TipoEvento, semana: number): { custo: number; renda: { de: number; ate: number } }
/** O texto no lugar do botão. Nulo: pode. */
motivoParaNaoMarcar(c: Carreira, tipo: TipoEvento, semana: number): string | null
marcarEvento(c: Carreira, tipo: TipoEvento, semana: number): Carreira
cancelarEvento(c: Carreira): Carreira
fazerEvento(c: Carreira, semana: number): Carreira
```

**Regras**
- O custo sai ao marcar. A renda entra no domingo da semana escolhida, com a sorte sorteada por `semente:evento:semana:tipo`.
- A semana escolhida pode passar da virada do ano: `semana` conta desde o começo da carreira.
- O cansaço vale para os titulares daquele domingo, depois da recuperação da semana, e respeita `ESTADO.energiaMinima`.
- Recusa: já há evento marcado, caixa insuficiente, saldo negativo, data fora de 2 a 8 semanas.

- [ ] **Passo 1: testes que falham**
```ts
it('a renda cai dentro da faixa mostrada, em 200 sementes, se a torcida não muda', …)
it('com aprovação 20, o meio da faixa fica abaixo do custo, e com 60, acima', …)
it('o segundo encontro em 12 semanas rende 70% do primeiro', …)
it('cancelar devolve metade, e no domingo do evento já não dá', …)
it('evento marcado para depois da virada acontece no ano seguinte', …)
it('o cansaço não passa do mínimo de energia', …)
```
- [ ] **Passo 2:** rodar e ver falhar.
- [ ] **Passo 3:** implementar.
- [ ] **Passo 4:** rodar `npm test`. Esperado: tudo passa.

**Ponto de commit.** Título: `feat - eventos com a torcida`

---

### Tarefa 6: Produtos

**Arquivos:** criar `src/mundo/produtos.ts`, `testes/mundo/produtos.test.ts`; modificar `src/mundo/financas.ts`, `src/motor/constantes.ts`.

**Produz:**
```ts
type TipoProduto = 'camisa' | 'mousepad' | 'colecao'
interface Pedido { produto: TipoProduto; jogadorId?: string; quantidade: number; preco: number }
previsaoDoLote(c: Carreira, p: Pedido): { custo: number; vendidos: { de: number; ate: number }; renda: { de: number; ate: number } }
motivoParaNaoLancar(c: Carreira, p: Pedido): string | null
lancarProduto(c: Carreira, p: Pedido): Carreira
/** Encerra antes das 12 semanas e liquida a sobra. */
encerrarLote(c: Carreira, loteId: number): Carreira
venderNaSemana(c: Carreira, semana: number): Carreira
```

**Regras**
- O custo do lote sai ao lançar. As vendas entram toda semana. No fim, a sobra rende 20% do custo dela.
- `renda` da previsão inclui a sobra liquidada.
- Quantidade: inteira, de 10 até o que o caixa paga. Preço: inteiro, do custo por unidade até três vezes o de referência.
- A coleção exige um jogador do meu time. Se ele sair ou se aposentar, o lote é encerrado no domingo seguinte, com a sobra liquidada.
- As vendas da semana são arredondadas pelo total acumulado, como `parcela`, para um lote pequeno também vender.

- [ ] **Passo 1: testes que falham**
```ts
it('o total vendido cai na faixa mostrada, em 200 sementes, se a torcida não muda', …)
it('nunca vende mais do que foi feito', …)
it('o melhor preço com aprovação 80 é maior do que com 30', …)
it('a sobra rende 20% do custo, uma vez só', …)
it('vender o jogador da coleção encerra o lote no domingo, e o nick continua no histórico', …)
it('o jogador da coleção que se aposenta na virada encerra o lote', …)
it('um lote atravessa a virada do ano e vende 12 semanas ao todo', …)
it('não há dois lotes de camisa ao mesmo tempo', …)
```
- [ ] **Passo 2:** rodar e ver falhar.
- [ ] **Passo 3:** implementar.
- [ ] **Passo 4:** rodar `npm test`. Esperado: tudo passa.

**Ponto de commit.** Título: `feat - produtos da org`

---

## Bloco C: limites

### Tarefa 7: Saldo negativo, orçamento do ano e previsão

**Arquivos:** modificar `src/mundo/{financas,contratos,negociar,base,staff,mercadoDaIA,viradaDoAno,carreira}.ts`, `testes/mundo/{financas,mercadoDaIA,viradaDoAno}.test.ts`.

**Produz:**
```ts
noVermelho(c: Carreira): boolean
/** O que já está certo até o fim do ano, sem prêmios, bônus nem negócios novos. */
previsaoDoAno(c: Carreira): { de: number; ate: number }
orcamentoDoAnoQueVem(c: Carreira): number
venderPelaDirecao(c: Carreira): Carreira
type Parada = … | { tipo: 'saldoNegativo' } | { tipo: 'vendaDaDirecao'; jogadorId: string }
```

**Regras**
- No vermelho, são recusados com o mesmo texto: propostas a clubes e a jogadores de fora, staff nova com salário maior, categoria nova, evento e lote. A direção também não contrata. Renovações, subidas da base e `taparBuracos` continuam.
- `semanasNoVermelho` zera no primeiro domingo com saldo a partir de zero.
- No oitavo domingo seguido, e em cada um depois dele com a janela aberta, a direção vende um jogador: o de maior valor entre os que têm outro na posição e um time da IA com lugar, caixa e folga. O preço é o valor de mercado. Sem ninguém assim, nada acontece naquela semana.
- A parada `saldoNegativo` acontece só no primeiro domingo negativo.
- A previsão soma cota, patrocínio fixo, salários, staff e base até o fim do ano, mais as faixas do evento e dos lotes abertos.

- [ ] **Passo 1: testes que falham**
```ts
it('no vermelho, contratar é recusado e renovar não', …)
it('com a janela fechada, o oitavo domingo não vende ninguém, e o primeiro de janela vende', …)
it('a direção nunca vende o único jogador de uma posição', …)
it('sem comprador possível, o ano termina sem erro', …)
it('o dia para no primeiro domingo negativo e não para no segundo', …)
it('ano com 40% a mais de receita aumenta o orçamento em 15%', …)
it('a venda de um jogador não conta no orçamento do ano que vem', …)
it('ano ruim não baixa o orçamento além do da planilha', …)
it('sem prêmios, lotes nem eventos, a previsão no meio do ano é o caixa do fim do ano', …)
```
- [ ] **Passo 2:** rodar e ver falhar.
- [ ] **Passo 3:** implementar.
- [ ] **Passo 4:** rodar `npm test` e `npm run temporadas -- 5`. Esperado: sem erro, e nenhum time com caixa negativo.

**Ponto de commit.** Título: `feat - saldo negativo, orçamento do ano e previsão`

---

## Bloco D: telas

### Tarefa 8: Aba Finanças e resumo

**Arquivos:** criar `src/ui/financas/{TelaFinancas,Resumo}.tsx`, `src/ui/financas/financas.css`, `testes/ui/financas.test.tsx`; modificar `src/ui/carreira/{Menu,TelaCarreira,Inicio,Semana}.tsx`, `src/ui/nomes.ts`, `testes/ui/carreira.test.tsx`.

```
┌──────┬───────────────────────────────────────────────┐
│Início│ Finanças   [Resumo][Patrocínios][Eventos][Produtos]
│Time  ├────────────────────┬──────────────────────────┤
│Base  │ Caixa  R$ 2,1 mi   │ Cota da liga     +1,4 mi │
│Merc. │ ~~~~ linha do ano  │ Patrocínios      +420 mil│
│Fin.  │ Fim do ano: 1,8 a  │ Salários         -1,2 mi │
│Mundo │ 2,2 mi             │ Staff            -90 mil │
│Opções│ 214 mil fãs  ▂▅ 62 │ Este ano | Ano passado   │
└──────┴────────────────────┴──────────────────────────┘
```

**Regras**
- O botão do caixa no Início abre Finanças em vez do Mercado.
- "Opções" abre uma `Folha` com Som e Sair. Na entrada e durante a série, nada muda.
- O extrato mostra só categorias com valor, receitas primeiro. Cada uma tem rótulo, valor e barra; o sinal nunca depende só da cor.
- A linha do ano mostra os saldos dos domingos, com a linha do zero se algum for negativo. Tocar mostra semana e valor. Antes do primeiro domingo, o lugar dela diz "O gráfico começa no primeiro domingo".
- A previsão diz "sem contar prêmios, bônus e novos negócios".
- A aprovação mostra os motivos da última semana, com os nomes dos jogadores.
- `dinheiro` passa a escrever negativos como "-R$ 1,2 mi". Hoje ela só abrevia valores positivos.
- Antes de desenhar o gráfico, seguir a skill `dataviz`.

- [ ] **Passo 1: testes que falham**
```ts
it('dinheiro(-1_200_000) é "-R$ 1,2 mi", e dinheiro(-5_000), "-R$ 5 mil"', …)
it('o caixa do Início abre Finanças', …)
it('o extrato da tela soma o caixa menos o saldo inicial', …)
it('na primeira semana, a tela abre sem gráfico e sem ano passado', …)
it('Sair continua alcançável, dentro de Opções', …)
it('com o saldo negativo, o resumo diz o que está bloqueado e quantas semanas faltam', …)
```
- [ ] **Passo 2:** rodar e ver falhar.
- [ ] **Passo 3:** implementar.
- [ ] **Passo 4:** rodar `npm test` e medir o layout em 740 x 330, 844 x 390 e 1280 x 800, sem fotos. Esperado: nada cortado, toque de 44 px, texto de 13 px.

**Ponto de commit.** Título: `feat - aba Finanças com extrato, previsão e torcida`

---

### Tarefa 9: Tela de patrocínios

**Arquivos:** criar `src/ui/financas/Patrocinios.tsx`; modificar `src/ui/financas/{TelaFinancas.tsx,financas.css}`, `testes/ui/financas.test.tsx`.

**Regras**
- Três cartões, um por espaço. Ocupado: marca, valor por ano, meta com o progresso de hoje e última temporada. Vazio: as três ofertas lado a lado, e em quantas semanas a direção escolhe.
- Cada oferta mostra fixo, bônus e a meta por extenso. Nada diz qual é a melhor nem a chance da meta.
- Assinar pede confirmação, com o nome da marca e a duração.

- [ ] **Passo 1: testes que falham**
```ts
it('assinar mostra a marca no espaço e guarda a carreira', …)
it('a meta mostra o progresso, e depois de paga, "Bônus recebido"', …)
it('com a série em andamento, assinar fica desligado com o motivo', …)
```
- [ ] **Passo 2:** rodar e ver falhar.
- [ ] **Passo 3:** implementar.
- [ ] **Passo 4:** rodar `npm test` e medir o layout nos três tamanhos.

**Ponto de commit.** Título: `feat - tela de patrocínios`

---

### Tarefa 10: Telas de eventos e produtos, avisos e paradas

**Arquivos:** criar `src/ui/financas/{Eventos,Produtos}.tsx`; modificar `src/ui/carreira/{Semana,TelaCarreira,Novidades}.tsx`, `src/ui/carreira/useCarreira.ts`, `src/ui/financas/{TelaFinancas.tsx,financas.css}`, `testes/ui/{financas,semana}.test.tsx`.

**Regras**
- **Eventos:** três tipos; ao escolher um, a semana com botões de menos e mais, o nome do período do calendário, as minhas séries já marcadas naquela semana, custo, faixa de renda, efeito na torcida e cansaço. Abaixo, os últimos resultados.
- **Produtos:** produto, jogador se for coleção, quantidade e preço com botões de passo e valor editável. Custo, faixa de vendas e faixa de resultado mudam na hora. Lotes abertos mostram vendidos, sobra e semanas restantes.
- As duas telas dizem "com os fãs e a aprovação de hoje". Se o pior caso dá prejuízo, o resultado aparece com sinal e a palavra "prejuízo".
- **Avisos no Início**, no máximo três ao todo como hoje. Nesta ordem entre os novos: saldo negativo, espaço de patrocínio vazio, evento desta semana, resultado do evento da semana passada, lote encerrado.
- `Destino` ganha `financas`, `patrocinios`, `eventos` e `produtos`.
- As paradas novas abrem uma folha com o que aconteceu e um botão para Finanças.

- [ ] **Passo 1: testes que falham**
```ts
it('mudar o preço muda a faixa de vendas', …)
it('marcar e recarregar a carreira: o evento está lá, e o custo saiu uma vez', …)
it('o resultado do evento aparece no Início no domingo seguinte', …)
it('apagar o campo de quantidade desliga o botão com o motivo, sem NaN na tela', …)
it('a venda da direção para os dias e diz quem saiu e por quanto', …)
it('o lote de um jogador que saiu continua com o nome dele', …)
```
- [ ] **Passo 2:** rodar e ver falhar.
- [ ] **Passo 3:** implementar.
- [ ] **Passo 4:** rodar `npm test` e medir o layout nos três tamanhos.

**Ponto de commit.** Título: `feat - eventos, produtos e avisos das finanças`

---

## Bloco E: conferência

### Tarefa 11: Balanceamento e conferência final

**Arquivos:** criar `scripts/financas.ts` (`npm run financas`); modificar `scripts/temporadas.ts`, `package.json`, `src/motor/constantes.ts`, `README.md`, `docs/design-primeira-versao.md`.

`npm run financas` joga 5 anos com 8 times, do mais pobre ao mais rico, tier 1 e 2, de três formas: no automático, com um robô que usa só o que a tela mostra, e com um robô que marca e lança tudo sem olhar a faixa.

| Medida | Meta |
|---|---|
| Receita por ano no automático, contra o orçamento da planilha | De 90% a 115% na média de cada time |
| Saldo negativo no automático, em 20 anos e duas sementes | Nenhum |
| Lucro de eventos e produtos com o robô cuidadoso | De 5% a 15% do orçamento por ano |
| O mesmo, com o robô descuidado e aprovação abaixo de 35 | Prejuízo |
| Over do time após 5 anos, cuidando das finanças e do mercado contra só do mercado | De 0,5 a 2 pontos a mais |
| Fãs após 5 anos: time que ganha tudo / que perde tudo | De 1,5 a 3 vezes / de 0,4 a 0,8 vez |
| Metas de patrocínio cumpridas | De 35% a 65% |
| Aprovação média da temporada, entre os 8 times | De 35 a 70 |
| Metas de 20 anos da 3C | As mesmas, com até a mesma folga já aceita no design |
| Save no ano 20 | Até 5 MB |

- [ ] **Passo 1:** escrever o script, medir e ajustar `FINANCAS` até cumprir as metas. O que não cumprir vai para o usuário com o número.
- [ ] **Passo 2:** simular 3 anos a partir de carreiras reais da 3C: no começo, no meio de uma série, na janela e no fim do ano. Esperado: sem erro, e `dinheiroConfere` em todos os domingos.
- [ ] **Passo 3:** medir com a CPU 4x mais lenta a semana mais cheia (até 2,4 s) e a virada do ano (até 1 s).
- [ ] **Passo 4:** rodar `npm test`, `npm run test:balanceamento` e `npm run build`. Não rodar `npm run telas`: o usuário pediu para não tirar mais fotos.
- [ ] **Passo 5:** atualizar o README com `patrocinadores.csv`, `premios` e `fas`. No design: o que foi decidido, as metas medidas e a staff com salário.
- [ ] **Passo 6: revisor independente**, no Opus, só depois do ok do usuário, e correção do que for importante.
- [ ] **Passo 7: revisão do usuário.** No celular: assinar um patrocínio, marcar um evento, lançar uma camisa e acompanhar o extrato até o fim da etapa.

**Ponto de commit.** Título: `fix - balanceamento e conferência final das finanças`

## Parte pronta quando

- Dá para ver cada real que entrou e saiu no ano, e quanto deve sobrar no fim.
- Ganhar jogos, contratar bem e cuidar da torcida aumenta a renda, e a renda vira elenco.
- Um evento ou produto mal escolhido dá prejuízo, e a tela avisava que podia dar.
- Quem não abre Finanças joga a carreira normalmente, sem ficar no vermelho.
- Uma carreira da 3C continua de onde parou.

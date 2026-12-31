# Etapa 1, motor e dados: plano de implementação

> **Para agentes:** SUB-SKILL OBRIGATÓRIA: use superpowers:subagent-driven-development ou superpowers:executing-plans para implementar tarefa por tarefa. Os passos usam caixas (`- [ ]`) para acompanhamento.

**Objetivo:** ter o mundo inicial em planilhas e um motor que faz o draft e simula partidas equilibradas, com uma tela simples para confrontar dois times.

**Arquitetura:** três módulos sem interface. `pack` transforma CSV em um `Mundo` validado; `motor/draft` conduz picks e bans; `motor/partida` simula minuto a minuto e para em cada ponto de ação. Todo o acaso vem de sementes, e o estado é serializável. A tela roda o motor em um Web Worker.

**Tecnologias:** TypeScript (strict), React, Vite, Vitest, Papa Parse, tsx.

**Design:** [design-primeira-versao.md](design-primeira-versao.md), seções 3 a 6, 8 e 10.

## Restrições globais

- **Nunca executar `git commit` nem `git push`.** Nos pontos de commit, entregar título e descrição para o usuário.
- Identificadores e colunas em português, sem acentos. Textos para o jogador em português, com acentos.
- `src/motor` e `src/pack` não importam React, DOM nem APIs do Node.
- `Math.random` e `Date` são proibidos em `src/motor` e `src/pack`.
- Nenhum time, jogador, campeão ou liga fixo no código: tudo vem do pack.
- Números de balanceamento ficam só em `src/motor/constantes.ts`.
- Um jogo simulado leva até 20 ms.
- Nomes remetem aos reais. Textos, logos e descrições são próprios.

## Fora desta etapa

- Etapa 2: opiniões no draft, mapa animado e telas finais.
- Etapa 3: `competicoes`, `fases`, `vagas`, `calendario`, `patrocinadores`, `staff` e `nicks` em CSV; reservas e base geradas; evolução; mudanças de patch.
- Etapa 4: zip, imagens, packs parciais e edições no celular.

O motor já recebe patch, estados semanais e qualidade da staff como parâmetros.

## Foco de revisão

Situações prováveis que o design não detalha, com o teste na tarefa indicada:

1. CSV salvo pelo Excel em português (BOM, `;`, CRLF) deve ser lido normalmente (tarefa 3).
2. Quinto jogo com Fearless e jogador sem maestria nos campeões que sobraram: o draft termina com escolhas válidas (tarefa 7).
3. Erro de digitação na planilha: a mensagem aponta arquivo, linha e coluna, e todos os erros aparecem de uma vez (tarefa 3).
4. Pack com valores extremos, como todos os campeões com funções 0: nenhum `NaN` (tarefas 5 e 9).
5. Time de over 99 contra um de over 40: o jogo termina, com duração plausível (tarefa 9).

## Arquivos

```
packs/base/            pack.json, regioes.csv, ligas.csv, times.csv, jogadores.csv,
                       maestrias.csv, campeoes.csv, sinergias.csv, regras.csv
scripts/carregarPack.ts   lê a pasta do pack no Node
scripts/empacotar.ts      gera src/gerado/mundoBase.json
scripts/balancear.ts      relatório de balanceamento
src/tipos.ts              tipos compartilhados
src/motor/rng.ts          acaso com semente
src/motor/constantes.ts   números de balanceamento
src/motor/jogador.ts      over, maestria
src/motor/composicao.ts   planos, sinergias, efeito do draft
src/motor/draft.ts        regras e sequência
src/motor/draftIA.ts      escolhas da IA
src/motor/rendimento.ts   força por jogador e por time, chance de disputa
src/motor/decisoes.ts     pontos de ação e opções
src/motor/decisoesIA.ts   políticas de decisão
src/motor/partida.ts      ciclo da partida
src/motor/fatores.ts      explicação do resultado
src/pack/csv.ts  src/pack/lerPack.ts  src/pack/completar.ts
src/ui/                   tela de confronto e worker
testes/                   mesma estrutura de src
testes/balanceamento/     testes estatísticos, separados
```

---

### Tarefa 1: Projeto e acaso com semente

**Arquivos:** criar `package.json`, `tsconfig.json`, `vite.config.ts`, `index.html`, `src/ui/main.tsx`, `src/motor/rng.ts`, `testes/motor/rng.test.ts`; modificar `.gitignore`.

**Produz:**
```ts
interface Rng { estado: number }                       // serializável
criarRng(semente: string): Rng
sortear(r: Rng): number                                // [0, 1), avança r
sortearEntre(r: Rng, min: number, max: number): number
sortearNormal(r: Rng, media: number, desvio: number): number
escolherPeso<T>(r: Rng, itens: T[], peso: (t: T) => number): T
```

- [ ] **Passo 1:** criar o projeto com os scripts `dev`, `build`, `test` (exclui `testes/balanceamento`), `balancear`, `test:balanceamento`, `pack`. Adicionar `node_modules/`, `dist/` e `src/gerado/` ao `.gitignore`.
- [ ] **Passo 2: testes que falham**
```ts
it('mesma semente, mesma sequência', () => {
  const a = criarRng('x'), b = criarRng('x')
  expect([sortear(a), sortear(a)]).toEqual([sortear(b), sortear(b)])
})
it('continua igual depois de serializar', () => {
  const a = criarRng('x'); sortear(a)
  const b = JSON.parse(JSON.stringify(a))
  expect(sortear(a)).toBe(sortear(b))
})
it('é uniforme', () => {            // média de 10.000 sorteios
  expect(media).toBeGreaterThan(0.49); expect(media).toBeLessThan(0.51)
})
it('todos os pesos zero ainda devolve um item', () => {
  expect(['a', 'b']).toContain(escolherPeso(criarRng('x'), ['a', 'b'], () => 0))
})
```
- [ ] **Passo 3:** rodar `npm test`. Esperado: falha por módulo inexistente.
- [ ] **Passo 4:** implementar com hash da semente e mulberry32.
- [ ] **Passo 5:** rodar `npm test` e `npm run build`. Esperado: tudo passa.

---

### Tarefa 2: Tipos, over e maestria

**Arquivos:** criar `src/tipos.ts`, `src/motor/constantes.ts`, `src/motor/jogador.ts`, `testes/motor/jogador.test.ts`, `testes/fabricas.ts`.

**Produz, em `src/tipos.ts`:**
```ts
type Posicao = 'topo' | 'cacador' | 'meio' | 'atirador' | 'suporte'
type Lado = 'azul' | 'vermelho'
type Atributo = 'rota' | 'farm' | 'mecanica' | 'teamfight' | 'macro' | 'comunicacao' | 'consistencia' | 'pressao'
type Funcao = 'iniciacao' | 'protecao' | 'explosao' | 'danoContinuo' | 'alcance' | 'resistencia' | 'pressaoLateral'
type Classe = 'tanque' | 'lutador' | 'assassino' | 'mago' | 'atirador' | 'suporte'
type Fase = 'inicio' | 'meio' | 'fim'
type Traco = 'bolaDeNeve' | 'escala' | 'cacadorDeMonstros' | 'presencaGlobal' | 'demolidor'
           | 'sobrevivente' | 'executor' | 'fortaleza' | 'invasor' | 'guardiao'
interface Jogador { id: string; nick: string; timeId: string; posicao: Posicao; idade: number
  potencial: number; atributos: Record<Atributo, number>; maestrias: Record<string, number> }
interface Campeao { id: string; nome: string; posicao: Posicao; posicao2?: Posicao; classe: Classe
  dano: 'fisico' | 'magico' | 'misto'; forca: Record<Fase, number>
  funcoes: Record<Funcao, number>; dificuldade: 1 | 2 | 3; traco: Traco }
interface Regiao { id: string; nome: string }
interface Liga { id: string; nome: string; regiaoId: string; tier: number }
interface Time { id: string; nome: string; sigla: string; ligaId: string; cor1: string; cor2: string; orcamento: number }
interface Sinergia { campeaoA: string; campeaoB: string; bonus: number }
interface Regras { fearless: boolean; draft: { tipo: 'ban' | 'pick'; vez: 1 | 2 }[] }
interface Mundo { regioes: Regiao[]; ligas: Liga[]; times: Time[]; jogadores: Jogador[]
  campeoes: Campeao[]; sinergias: Sinergia[]; regras: Regras }
interface EstadoSemanal { forma: number; moral: number; energia: number }  // frações: -0.03 a 0.03; energia -0.06 a 0
interface Escalacao { timeId: string; jogadores: Record<Posicao, Jogador>
  estados: Record<string, EstadoSemanal>; tecnico: number; analista: number }
```
**Produz, em `jogador.ts`:** `calcularOver(j): number`, `ajustarOver(j, alvo: number): Jogador`, `multiplicadorMaestria(valor: number): number`.

- [ ] **Passo 1:** criar em `testes/fabricas.ts`: `criarJogador(parcial?)`, `criarCampeao(parcial?)`, `criarEscalacao(over: number)` e `criarMundoTeste()` (2 times, 80 campeões variados). Todos os testes seguintes usam essas fábricas.
- [ ] **Passo 2: testes que falham**
```ts
it('todos os atributos em 80 dão over 80 em qualquer posição', …)
it('macro pesa mais para o caçador que para o atirador', …)
it('ajustarOver chega ao alvo e mantém a ordem dos atributos', () => {
  const j = ajustarOver(criarJogador({ atributos: perfil }), 85)
  expect(calcularOver(j)).toBe(85); expect(j.atributos.macro).toBeGreaterThan(j.atributos.farm)
})
it('ajustarOver para 99 e para 1 respeita 1 a 99', …)
it.each([[100, 1], [90, 1], [89, .95], [70, .95], [69, .88], [40, .88], [39, .75], [0, .75]])(
  'maestria %i vale %f', (m, v) => expect(multiplicadorMaestria(m)).toBe(v))
```
- [ ] **Passo 3:** rodar e ver falhar.
- [ ] **Passo 4:** implementar. Pesos do over: tabela da seção 4 do design. `ajustarOver` soma 1 (ou -1) a todos os atributos não saturados até o over arredondado bater.
- [ ] **Passo 5:** rodar `npm test`. Esperado: tudo passa.

---

### Tarefa 3: Ler e validar o pack

**Arquivos:** criar `src/pack/csv.ts`, `src/pack/lerPack.ts`, `src/pack/completar.ts`, `scripts/carregarPack.ts`, `testes/pack/lerPack.test.ts`, `testes/pack/completar.test.ts`.

**Produz:**
```ts
interface Problema { nivel: 'erro' | 'aviso'; arquivo: string; linha?: number; coluna?: string; mensagem: string }
type ArquivosPack = Record<string, string>              // nome do arquivo -> conteúdo
lerPack(arquivos: ArquivosPack): { mundo?: Mundo; problemas: Problema[] }   // sem mundo se houver erro
carregarPack(pasta: string): ArquivosPack               // scripts/, usa Node
```

**Colunas** (`*` = opcional):

| Arquivo | Colunas |
|---|---|
| `regioes` | id, nome |
| `ligas` | id, nome, regiao, tier |
| `times` | id, nome, sigla, liga, cor1, cor2, orcamento |
| `jogadores` | id, nick, time, posicao, idade, over, potencial, os 8 atributos* |
| `maestrias` | jogador, campeao, valor |
| `campeoes` | id, nome, posicao, posicao2*, classe, dano, inicio, meio, fim, as 7 funções, dificuldade, traco |
| `sinergias` | campeao_a, campeao_b, bonus (0 a 0,02) |
| `regras` | chave, valor (`fearless`, `draft`) |

`draft` é uma sequência como `B1 B2 B1 B2 B1 B2 P1 P2 P2 P1 P1 P2 B2 B1 B2 B1 P2 P1 P1 P2`, em que 1 é o time que escolhe primeiro.

**Completar o que falta:** sem atributos, gerar em torno do over (desvio 6), com a semente `id`, e chamar `ajustarOver`. As maestrias da planilha são mantidas, e o resto é gerado: de 5 a 12 campeões da posição em 40 ou mais, e os demais abaixo de 40.

- [ ] **Passo 1: testes que falham**
```ts
it('lê CSV do Excel: BOM, ponto e vírgula e CRLF', …)           // foco 1
it('aceita 0,02 e 0.02', …)
it('reúne todos os erros com arquivo, linha e coluna', () => {   // foco 3
  const { mundo, problemas } = lerPack(comPosicaoErradaNaLinha3EIdRepetidoNaLinha5)
  expect(mundo).toBeUndefined()
  expect(problemas).toContainEqual(expect.objectContaining({ arquivo: 'jogadores.csv', linha: 3, coluna: 'posicao' }))
  expect(problemas).toContainEqual(expect.objectContaining({ arquivo: 'jogadores.csv', linha: 5, coluna: 'id' }))
})
it('erro: referência inexistente, número fora do limite, planilha ou coluna ausente', …)
it('erro: time sem uma das 5 posições', …)
it('erro: 59 campeões com Fearless; aceita 60', …)
it('erro: menos de 12 campeões em uma posição', …)
it('aviso: coluna desconhecida', …)
it('sem atributos, gera com o over exato e sempre igual', …)
it('mantém a maestria informada e gera o restante', …)
```
- [ ] **Passo 2:** rodar e ver falhar.
- [ ] **Passo 3:** implementar com Papa Parse. A linha 1 é o cabeçalho, e o primeiro dado está na linha 2. Mensagens dizem o que fazer, por exemplo: `Posição "jungle" não existe. Use topo, cacador, meio, atirador ou suporte.`
- [ ] **Passo 4:** rodar `npm test`. Esperado: tudo passa.

**Ponto de commit.** Título: `Cria o projeto e a leitura de data packs`

---

### Tarefa 4: Planilha dos 80 campeões

**Arquivos:** criar `packs/base/pack.json`, `packs/base/campeoes.csv`, `packs/base/sinergias.csv`, `testes/pack/campeoesBase.test.ts`.

**Consome:** `lerPack`, `carregarPack`.

- [ ] **Passo 1: testes que falham**
```ts
it('80 campeões, 16 por posição principal', …)
it('de 22 a 28 com segunda posição', …)
it('cada traço aparece de 5 a 12 vezes', …)
it('soma da força nas três fases fica entre 15 e 20', …)
it('soma das funções fica entre 26 e 36', …)
it('cada posição tem dano físico e mágico', …)
it('nomes e ids únicos; de 20 a 30 sinergias válidas', …)
```
- [ ] **Passo 2:** escrever as planilhas. Nomes remetem a personagens conhecidos sem repeti-los. Ids são `c001` a `c080`.
- [ ] **Passo 3:** rodar `npm test`. Esperado: tudo passa.
- [ ] **Passo 4: revisão do usuário.** Mostrar a lista (nome, posição, classe, traço) e aplicar os ajustes.

---

### Tarefa 5: Composição e efeito do draft

**Arquivos:** criar `src/motor/composicao.ts`, `testes/motor/composicao.test.ts`.

**Produz:**
```ts
type Plano = 'luta' | 'cerco' | 'protecao' | 'captura' | 'divisao'
type Composicao = Record<Posicao, Campeao>
interface ReferenciaPlanos { media: Record<Plano, number>; desvio: Record<Plano, number> }
interface EfeitoDraft { total: number; plano: number; rotas: number; sinergia: number; penalidade: number }
calcularReferencia(campeoes: Campeao[]): ReferenciaPlanos
identificarPlano(c: Composicao, r: ReferenciaPlanos): Plano
efeitoDraft(meu: Composicao, rival: Composicao, sinergias: Sinergia[], r: ReferenciaPlanos): EfeitoDraft
```

**Valores:**
- Planos e funções: tabela da seção 5 do design. A nota é a média das funções do plano, normalizada pela média e pelo desvio do elenco de campeões.
- Vantagem de plano: +0,03 para quem vence o confronto e -0,03 para o outro.
- Rotas: até ±0,02, pela força no início e pelas classes. Vantagens: assassino > mago > tanque > assassino; atirador > lutador > tanque; suporte é neutro.
- Sinergia: até +0,03, somando as duplas da planilha e +0,01 por par de funções fortes (Iniciação com Explosão; Proteção com Dano contínuo; Alcance com Dano contínuo). Função forte é a média do time acima de 5,5.
- Penalidades: -0,02 por dano de um tipo só, -0,01 sem campeão com Resistência 6 ou mais, -0,01 sem Iniciação 6 ou mais.
- Total limitado a ±0,08.

- [ ] **Passo 1: testes que falham**
```ts
it.each([['luta','cerco'],['cerco','protecao'],['protecao','captura'],['captura','divisao'],['divisao','luta']])(
  '%s vence %s', …)                                       // +0,03 e -0,03
it('penaliza dano único, falta de resistência e falta de iniciação', …)
it('limita o total a 0,08', …)
it('funções todas 0 ou todas iguais não geram NaN', …)     // foco 4
```
- [ ] **Passo 2:** rodar e ver falhar.
- [ ] **Passo 3:** implementar. Desvio 0 conta como 1.
- [ ] **Passo 4:** rodar `npm test`. Esperado: tudo passa.

---

### Tarefa 6: Planilhas de ligas, times e titulares

**Arquivos:** criar `regioes.csv`, `ligas.csv`, `times.csv`, `jogadores.csv`, `maestrias.csv` e `regras.csv` em `packs/base/`; `scripts/empacotar.ts`; `testes/pack/mundoBase.test.ts`.

**Produz:** `npm run pack`, que grava `src/gerado/mundoBase.json` (um `Mundo`) ou lista os problemas e sai com código 1. `dev` e `build` executam `pack` antes.

- [ ] **Passo 1: testes que falham**
```ts
it('o pack base não tem erros nem avisos', …)
it('58 times: coreia 10, china 14, europa 10, america_norte 8, brasil 8, pacifico 8', …)
it('290 titulares, um por posição em cada time', …)
it('over entre 60 e 95, potencial nunca menor que o over, idade entre 17 e 34', …)
it('Coreia e China têm as maiores médias de over', …)
it('todo titular tem de 2 a 4 maestrias na planilha, com ao menos uma de 90 ou mais', …)
```
- [ ] **Passo 2:** escrever as planilhas. Ligas com os nomes do design. Times e nicks remetem aos reais. Elencos seguem o fim de 2026 de forma aproximada; onde houver dúvida, usar um jogador plausível e listar o time para revisão.
- [ ] **Passo 3:** rodar `npm test` e `npm run pack`. Esperado: tudo passa e o arquivo é gerado.
- [ ] **Passo 4: revisão do usuário.** Mostrar times e titulares por liga, com os pontos de dúvida, e aplicar os ajustes.

**Ponto de commit.** Título: `Adiciona o mundo inicial: 58 times, 290 titulares e 80 campeões`

---

### Tarefa 7: Draft

**Arquivos:** criar `src/motor/draft.ts`, `src/motor/draftIA.ts`, `testes/motor/draft.test.ts`, `testes/motor/draftIA.test.ts`.

**Produz:**
```ts
interface EstadoDraft { passo: number; primeiro: Lado; bans: Record<Lado, string[]>
  picks: Record<Lado, string[]>; bloqueados: string[] }  // bloqueados = Fearless
type Patch = Record<string, number>                      // campeaoId -> -0,05 a 0,05
interface ContextoDraft { mundo: Mundo; escalacoes: Record<Lado, Escalacao>; patch: Patch }
iniciarDraft(primeiro: Lado, bloqueados: string[]): EstadoDraft
proximaAcao(e, regras): { lado: Lado; tipo: 'ban' | 'pick' } | null    // null = terminou
opcoesValidas(e, ctx): string[]
aplicarAcao(e, campeaoId, ctx): EstadoDraft              // não altera o original; lança Error se inválida
distribuirPosicoes(picks: string[], escalacao, campeoes): Record<Posicao, string>
escolherIA(e, ctx, r: Rng): string
completarDraft(e, ctx, r: Rng): EstadoDraft
```

**Regras:**
- `opcoesValidas` só oferece bans e escolhas que ainda permitem **aos dois times** preencher as cinco posições com campeões da posição principal ou secundária. Se isso for impossível, libera qualquer campeão disponível, com a penalidade de fora de posição.
- `distribuirPosicoes` testa as 120 permutações e fica com a maior soma de maestria, preferindo posições naturais.
- Nota da IA para uma escolha: `maestria x (1 + patch) x força média + efeito do draft parcial`. Para um ban: a nota que a escolha teria para o rival.
- Erro da IA: ruído normal na nota, com desvio de 0,20 na qualidade 1 e 0,01 na 99. Qualidade = 60% técnico e 40% analista.

- [ ] **Passo 1: testes que falham**
```ts
it('segue a sequência: 6 bans, 6 picks, 4 bans, 4 picks', …)
it('recusa campeão banido, escolhido ou bloqueado', …)
it('não altera o estado original', …)
it('nunca deixa um time sem alguém para uma posição', …)       // 500 drafts da IA
it('distribuirPosicoes usa a segunda posição quando compensa', …)
it('mesma semente, mesmo draft', …)
it('quinto jogo com 40 bloqueados e pool vazia termina com 10 escolhas válidas', …)  // foco 2
it('técnico 99 escolhe maestria média maior que técnico 1', …)  // 200 drafts
```
- [ ] **Passo 2:** rodar e ver falhar.
- [ ] **Passo 3:** implementar.
- [ ] **Passo 4:** rodar `npm test`. Esperado: tudo passa.

**Ponto de commit.** Título: `Adiciona draft com Fearless e IA de escolhas`

---

### Tarefa 8: Rendimento e disputas

**Arquivos:** criar `src/motor/rendimento.ts`, `testes/motor/rendimento.test.ts`.

**Produz:**
```ts
interface ContextoRendimento { minuto: number; patch: Patch; decisivo: boolean; variacao: number; diferencaOuro: number }
faseDoMinuto(minuto: number): Fase                       // <14 início, <26 meio, depois fim
sortearVariacao(j: Jogador, r: Rng): number              // uma vez por jogador por jogo
rendimento(j: Jogador, c: Campeao, posicao: Posicao, estado: EstadoSemanal, ctx: ContextoRendimento): number
forcaTime(rendimentos: number[], efeitoDraft: number, diferencaOuro: number): number
chanceDisputa(a: number, b: number): number              // entre 0,02 e 0,98
```

**Valores:**
- Fórmula da seção 6 do design. Atributos por fase: início = Rota, Farm e Mecânica; meio = Farm, Mecânica e Teamfight; fim = Mecânica e Teamfight.
- Força na fase: `0,92 + (nota - 1) x 0,16 / 9`.
- Desvio da variação: `0,01 + 0,06 x (1 - consistencia / 100)`.
- Pressão, só em jogo decisivo: `(pressao - 50) / 49 x 0,04`.
- Fora de posição: individual x 0,85.
- Ouro: `1 + 0,15 x tanh(diferenca / 10000)`.
- Disputa: `1 / (1 + exp(-K x (a - b) / ((a + b) / 2)))`, com K inicial 8, a calibrar na tarefa 11.
- Traços que afetam o rendimento: Bola de neve ±0,03 conforme o ouro; Escala +0,004 por minuto após 20, até +0,06; Invasor +0,04 antes dos 10 minutos.

- [ ] **Passo 1: testes que falham**
```ts
it('jogador 85 improvisado rende menos que um 78 no main', …)     // atributos uniformes
it('confortável com patch +4% supera main com -4%', …)
it('maestria não altera a parte coletiva', …)
it('pressão só conta em jogo decisivo', …)
it('forças iguais dão 0,5, e chance(a,b) + chance(b,a) = 1', …)
it('forças zero não geram NaN', …)
it.each(['bolaDeNeve', 'escala', 'invasor'])('traço %s muda o rendimento', …)
```
- [ ] **Passo 2:** rodar e ver falhar.
- [ ] **Passo 3:** implementar.
- [ ] **Passo 4:** rodar `npm test`. Esperado: tudo passa.

---

### Tarefa 9: Partida e pontos de ação

**Arquivos:** criar `src/motor/decisoes.ts`, `src/motor/decisoesIA.ts`, `src/motor/partida.ts`, `testes/motor/partida.test.ts`, `testes/motor/decisoes.test.ts`.

**Produz:**
```ts
type Postura = 'disputar' | 'trocar' | 'ceder'
type TipoDecisao = 'planoInicial' | 'emboscada' | 'dragao' | 'batedor' | 'mergulho' | 'colosso'
                 | 'pressaoLateral' | 'cerco' | 'defesa' | 'lutaDecisiva' | 'aposLuta'
interface Opcao { id: string; texto: string; dica: string; postura: Postura
  chance: number; risco: 'alto' | 'medio' | 'baixo' }    // chance real; risco já inclui o erro do analista
interface Decisao { id: number; tipo: TipoDecisao; minuto: number; opcoes: Record<Lado, Opcao[]> }
interface ConfigPartida { semente: string; mundo: Mundo; escalacoes: Record<Lado, Escalacao>
  campeoes: Record<Lado, Record<Posicao, string>>; patch: Patch; decisivo: boolean }
interface StatsJogador { jogadorId: string; campeaoId: string; abates: number; mortes: number
  assistencias: number; ouro: number; farm: number }
interface EventoPartida { minuto: number; tipo: 'abate' | 'torre' | 'dragao' | 'batedor' | 'colosso'
  | 'luta' | 'decisao' | 'fim'; lado: Lado; texto: string; rota?: 'topo' | 'meio' | 'baixo'; jogadorId?: string }
interface EstadoPartida { config: ConfigPartida; minuto: number; rngJogo: Rng; rngIA: Rng
  ouro: Record<Lado, number>; historicoOuro: number[]    // azul menos vermelho, por minuto
  torres: Record<Lado, { topo: number; meio: number; baixo: number }>
  dragoes: Record<Lado, number>; stats: StatsJogador[]; eventos: EventoPartida[]
  pendente: Decisao | null; vencedor: Lado | null; registro: RegistroFator[] }
interface RegistroFator { lado: Lado; fator: Fator; peso: number }
type Fator = 'elenco' | 'maestria' | 'draft' | 'patch' | 'estado' | 'inicio' | 'decisoes' | 'objetivos'
criarPartida(c: ConfigPartida): EstadoPartida
avancar(e: EstadoPartida): EstadoPartida                 // até a próxima decisão ou o fim
decidir(e: EstadoPartida, escolhas: Record<Lado, string>): EstadoPartida
type Estilo = 'agressivo' | 'medio' | 'passivo'
type Politica = (d: Decisao, lado: Lado, e: EstadoPartida) => string
politicaIA(estilo: Estilo, qualidade: number): Politica
politicaOtima: Politica
simularPartida(c: ConfigPartida, politicas: Record<Lado, Politica>): EstadoPartida
```

**Resolução de um ponto de ação**, conforme as posturas dos dois lados:

| | Rival disputa | Rival troca | Rival cede |
|---|---|---|---|
| **Disputar** | Luta: quem vence leva o prêmio | Leva o prêmio; o rival tenta a compensação | Leva o prêmio |
| **Trocar** | Tenta a compensação | Os dois tentam a compensação | Tenta a compensação |
| **Ceder** | Ganha 300 de ouro | Ganha 300 de ouro | Os dois ganham 300 |

Tentar a compensação é uma disputa por Macro e Pressão lateral; ao falhar, perde um abate.

| Tipo | Quando | Prêmio | Compensação |
|---|---|---|---|
| Plano inicial | Minuto 1 | 500 de ouro e 1 abate | 300 de ouro |
| Emboscada | 4 a 13 | 1 abate e 400 de ouro | Ouro em outra rota |
| Dragão | A partir de 5, a cada 5 | Dragão (+1% de força cada; o 4º, +5%) | Torre ou 500 de ouro |
| Batedor | 8 a 18, uma vez | Torre | Dragão ou 500 de ouro |
| Mergulho | 8 a 20 | 2 abates e torre | 400 de ouro |
| Colosso | A partir de 20, a cada 6 | +10% de força no cerco por 3 min e 1.500 de ouro | Torre |
| Pressão lateral | 15 a 35 | Torre | 500 de ouro |
| Cerco / Defesa | Duas torres da rota no chão | Torre final ou Núcleo; quem defende ganha tempo e abates | Torre em outra rota |
| Luta decisiva | A partir de 25 | 3 abates e chance de Núcleo | 800 de ouro |
| Após luta | Depois de vencer por 3 ou mais | Objetivo aberto ou torre | 600 de ouro |

**Regras do ciclo:**
- Cada decisão tem de 2 a 4 opções, com pelo menos duas posturas. Quem ataca e quem defende vê textos próprios.
- São de 6 a 10 por jogo, com 2 minutos ou mais entre elas.
- Entre as decisões, abates e torres comuns saem da mesma `chanceDisputa`.
- Ouro por minuto e por jogador: 250 a 450, conforme Farm e posição.
- O Núcleo exige as três torres de uma rota no chão. Após 40 minutos, a chance de encerrar cresce, e aos 55 a próxima luta decide o jogo.
- `rngIA` só é usado pelas políticas; `rngJogo`, só pelo motor. O número de sorteios de `rngJogo` por ponto de ação é fixo, para decisões diferentes não alterarem sorteios futuros sem relação.
- Risco: chance estimada abaixo de 0,45 é alto, até 0,65 é médio, acima é baixo. O erro da estimativa tem desvio de `0,15 x (1 - analista / 100)`, com semente fixa pela decisão.
- Comunicação média do time abaixo de 60 dá até 15% de chance de execução falha, que reduz a força na jogada em 10% e gera um evento com texto.
- Política da IA: escolhe o maior valor esperado, com ruído que diminui com a qualidade. Agressivo favorece `disputar`; passivo, `ceder`; médio não tem viés.
- Demais traços: Caçador de monstros +4% em Dragão, Batedor e Colosso; Presença global +3% em emboscadas; Demolidor +10% na chance de torre; Sobrevivente 30% menos chance de ser abatido; Executor +1 abate em luta vencida, com 35% de chance; Fortaleza +5% na defesa; Guardião 25% menos chance de o aliado com mais ouro ser abatido.

- [ ] **Passo 1: testes que falham**
```ts
it('mesma configuração e decisões, mesmo resultado', …)
it('jogar decisão por decisão é igual a simular com as mesmas escolhas', …)
it('continua igual depois de JSON no meio do jogo', …)
it('sempre termina, com vencedor e no máximo 60 minutos', …)          // 300 jogos
it('de 6 a 10 decisões em pelo menos 95% dos jogos', …)
it('Núcleo só cai com três torres de uma rota no chão', …)
it('abates de um lado = mortes do outro', …)
it('resolve as 9 combinações de postura conforme a tabela', …)
it('recusa opção inexistente e decidir sem decisão pendente', …)
it('over 99 contra 40 termina entre 15 e 40 minutos, sem NaN', …)     // foco 5
it('campeões com funções 0 não geram NaN', …)                         // foco 4
it('analista 99 erra menos o risco que analista 1', …)
it('um jogo leva até 20 ms em média', …)                              // 100 jogos
```
- [ ] **Passo 2:** rodar e ver falhar.
- [ ] **Passo 3:** implementar `decisoes.ts`, depois `partida.ts` e por fim `decisoesIA.ts`.
- [ ] **Passo 4:** rodar `npm test`. Esperado: tudo passa.

**Ponto de commit.** Título: `Adiciona o motor da partida com pontos de ação`

---

### Tarefa 10: Por que ganhou ou perdeu

**Arquivos:** criar `src/motor/fatores.ts`, `testes/motor/fatores.test.ts`; modificar `src/motor/partida.ts` para preencher `registro`.

**Produz:** `resumirPartida(e): { fatores: { fator: Fator; favorece: Lado; peso: number; texto: string }[]; destaqueId: string }`, com exatamente três fatores, do maior para o menor.

**Cálculo:** em cada disputa, o peso de um fator é a chance real menos a chance recalculada com aquele fator igualado entre os times, multiplicada pelo ouro em jogo. Em `decisoes`, é a diferença de valor esperado entre a opção escolhida e a melhor. O destaque sai do time vencedor, por abates, assistências, mortes e ouro.

- [ ] **Passo 1: testes que falham**
```ts
it('times iguais, exceto pela maestria: maestria é o primeiro fator', …)
it('times iguais, exceto pelo over: elenco é o primeiro fator', …)
it('sempre três fatores diferentes, com texto', …)
it('o destaque é do time vencedor', …)
```
- [ ] **Passo 2:** rodar e ver falhar.
- [ ] **Passo 3:** implementar. Exemplo de texto: `Seu time jogou com campeões que domina melhor.`
- [ ] **Passo 4:** rodar `npm test`. Esperado: tudo passa, inclusive o limite de 20 ms.

---

### Tarefa 11: Balanceamento

**Arquivos:** criar `scripts/balancear.ts`, `testes/balanceamento/metas.test.ts`; modificar `src/motor/constantes.ts` e, se preciso, `packs/base/campeoes.csv`.

**Produz:** `npm run balancear`, que mostra uma tabela com meta, valor medido e situação.

- [ ] **Passo 1: escrever as metas como testes**, com 4.000 jogos por cenário e sementes fixas:

| Cenário | Meta |
|---|---|
| Times iguais, vitórias do azul | 48% a 52% |
| +5 de over | 65% a 75% |
| +10 de over | 82% a 92% |
| Times iguais, staff 99 contra 1 só no draft | 60% a 70% |
| Cada estilo contra o médio, times iguais | 48% a 52% |
| Cada plano contra os outros, média geral | 46% a 54% |
| Política ótima contra IA de qualidade 50 | 52% a 58% |
| Duração média | 28 a 34 min |
| Abates somados, em média | 18 a 35 |
| Campeões com vitórias fora de 44% a 56% (mínimo de 200 jogos) | Nenhum |

- [ ] **Passo 2:** rodar `npm run balancear` e registrar os valores iniciais.
- [ ] **Passo 3:** calibrar nesta ordem: K e ouro (over), duração, efeito do draft, estilos, campeões. Se uma meta só puder ser atingida mudando uma regra do design, parar e perguntar ao usuário.
- [ ] **Passo 4:** rodar `npm run test:balanceamento` e `npm test`. Esperado: tudo passa.

**Ponto de commit.** Título: `Equilibra o motor da partida`

---

### Tarefa 12: Tela de confronto

**Arquivos:** criar `src/ui/Confronto.tsx`, `src/ui/confronto.css`, `src/ui/motor.worker.ts`, `testes/ui/confronto.test.tsx`; modificar `src/ui/main.tsx`.

**Consome:** `mundoBase.json`, `completarDraft`, `simularPartida`, `resumirPartida`.

Ferramenta de teste, não a tela final. Usa as cores e fontes da seção 9 do design.

- Escolher liga e time de cada lado, estilo e semente.
- **Simular jogo:** draft, placar, duração, gráfico de ouro, eventos, estatísticas e os três fatores.
- **Simular 1.000 jogos:** porcentagem de vitórias e duração média, com progresso e sem travar a tela.

- [ ] **Passo 1: testes que falham**
```ts
it('mostra as 6 ligas e os times da liga escolhida', …)
it('simular mostra o vencedor, 10 jogadores e 3 fatores', …)
it('mesma semente repete o resultado', …)
it('não permite o mesmo time dos dois lados', …)
```
- [ ] **Passo 2:** rodar e ver falhar.
- [ ] **Passo 3:** implementar.
- [ ] **Passo 4:** rodar `npm test` e `npm run build`. Abrir `npm run dev` e conferir em 844 x 390 e em tela de PC.
- [ ] **Passo 5: revisão do usuário.** Ele confronta times que conhece e diz se os resultados fazem sentido.

**Ponto de commit.** Título: `Adiciona tela para simular confrontos`

---

## Etapa pronta quando

- `npm test`, `npm run test:balanceamento` e `npm run build` passam.
- O usuário revisou campeões, times e jogadores.
- O usuário simulou confrontos na tela e aprovou os resultados.

# Etapa 2, dia de jogo: plano de implementação

> **Para agentes:** SUB-SKILL OBRIGATÓRIA: use superpowers:subagent-driven-development ou superpowers:executing-plans para implementar tarefa por tarefa. Os passos usam caixas (`- [ ]`) para acompanhamento.

**Objetivo:** jogar uma série inteira no celular, do draft ao resultado, com o visual final.

**Arquitetura:** um módulo novo, `src/dia`, guarda a série como preparo + lista de ações. Uma função pura aplica cada ação e chama o motor, então salvar é guardar a lista e retomar é repeti-la. As telas só mostram o estado e enviam ações. O mapa animado é desenhado a partir dos eventos da partida, sem mudar o resultado.

**Tecnologias:** as da etapa 1, mais vite-plugin-pwa.

**Design:** [design-primeira-versao.md](design-primeira-versao.md), seções 6, 9 e 10. **Telas aprovadas:** [mockups/telas.html](mockups/telas.html).

## Restrições globais

- **Nunca executar `git commit` nem `git push`.** Nos pontos de commit, entregar título e descrição para o usuário.
- Identificadores em português, sem acentos. Textos para o jogador em português, com acentos.
- `src/motor`, `src/pack` e `src/dia` não importam React nem DOM, e não usam `Math.random` nem `Date`.
- Nenhum time, jogador, campeão ou liga fixo no código. Números de balanceamento só em `src/motor/constantes.ts`.
- Jogada, assistida e direta, com as mesmas decisões, dão resultado idêntico.
- O jogo nunca mostra a chance exata, só o risco. Nenhum texto pode afirmar algo falso sobre a partida.
- Referência de 844 x 390. Tudo o que é essencial cabe também em 740 x 330 (Android pequeno, ou Safari com as barras). Altura em `dvh` e margens com `env(safe-area-inset-*)`.
- Toque de pelo menos 44 px e texto de pelo menos 13 px, inclusive dentro de SVG.
- Estilo Palco (seção 9 do design): ginásio ao fundo, formas arredondadas e hexágonos, escudos, campeões e jogadores ilustrados. Barlow Condensed itálica em títulos e números, Barlow em textos.
- O mapa é quadrado, de 400 x 400, em `src/ui/partida/MapaIlustrado.tsx`. Isso substitui os 300 x 266 citados nas tarefas 7 e 8.
- As imagens do pack base já funcionam: `packs/base/imagens/LEIA-ME.md`.
- Azul e vermelho são os lados do mapa, não "eu" e "rival". Meu time leva a marca "Você".
- `prefers-reduced-motion`: os marcadores mudam de lugar sem deslizar.

## Fora desta etapa

- **Trocar jogadores entre os jogos:** a série já aceita, mas a tela vem na etapa 3, junto com os reservas.
- Menu das cinco abas, campanha, moral semanal, mudanças de patch e várias carreiras: etapa 3.
- Imagens de campeões, times e jogadores: etapa 4. Até lá, campeão é um cartão na cor da classe, e jogador tem rosto gerado.
- Som.

## Decisões que completam o design

- Sem carreira, a entrada é um **amistoso**: meu time e rival. Tamanho da série, Fearless e ordem do draft são os da **liga do meu time**, em `regras.csv`; o jogador não escolhe. Para testar uma MD5, basta mudar `melhor_de` no pack. Um sorteio com semente define quem escolhe primeiro no jogo 1.
- Quem escolhe decide o **lado** ou a **ordem**; o outro time decide o que sobrou.
- Trocar campeões de posição acontece em um passo próprio, logo depois da última escolha.
- Um jogador cujo pedido é negado **2 vezes seguidas** perde 0,01 de moral no resto da série, mas só se o time perder aquele jogo.
- O motor de um jogo roda direto na tela, porque leva poucos milésimos. O Web Worker continua para simulações em massa.
- A partida jogada começa em 4x, com botão para pular até a próxima decisão. A assistida começa em 1x.
- A série em andamento fica salva no aparelho a cada ação. As três carreiras e a exportação continuam na etapa 3.
- A tela de confronto continua acessível em `#confronto`, para testes.

## Foco de revisão

1. Fechar o navegador no meio do draft ou de uma decisão: ao voltar, a série continua do mesmo ponto (tarefa 4).
2. Tocar duas vezes depressa em "Escolher" ou em uma opção: conta uma vez só (tarefas 6 e 9).
3. Save de uma versão anterior ou estragado: o jogo avisa, descarta e abre normalmente (tarefa 4).
4. Minimizar durante a animação ou com o relógio correndo: nada avança enquanto a tela está escondida (tarefas 6 e 8).
5. Quinto jogo com Fearless: a grade mostra bloqueados, e sempre há opção válida (tarefas 2 e 6).

## Arquivos

```
src/motor/serie.ts        placar, lados, Fearless e moral da série
src/motor/opinioes.ts     conselhos no draft
src/dia/dia.ts            preparo, ações e estado do dia de jogo
src/dia/save.ts           guardar e retomar
src/dia/cena.ts           o que o mapa mostra em cada instante
src/dia/textos.ts         títulos e falas das decisões
src/ui/App.tsx            escolhe a tela pela fase
src/ui/base.css           cores, fontes, botões, área segura
src/ui/comum/             Rosto, Campeao, Escudo, Palco, Folha, Imagens, VireOCelular
src/ui/preparo/           Preparo
src/ui/draft/             Lados, Draft, Posicoes
src/ui/partida/           Mapa, Partida, Decisao, useReproducao
src/ui/resultado/         Resultado, FimDaSerie
scripts/telas.mjs         fotos das telas nos tamanhos de celular
testes/dia/  testes/ui/   mesma estrutura
```

---

### Tarefa 1: O motor conta o que aconteceu

**Arquivos:** modificar `src/motor/estado.ts`, `src/motor/partida.ts`; criar `testes/motor/eventos.test.ts` e `testes/motor/resultadosFixos.json`.

**Produz:**
```ts
type Local = Rota | 'dragao' | 'batedor' | 'colosso' | 'baseAzul' | 'baseVermelho'
// em EventoPartida, além do que já existe:
vitimaId?: string; ajudantesIds?: string[]; local?: Local
// em EstadoPartida:
ouroPorMinuto: Record<Lado, number[]>
```

- [ ] **Passo 1:** antes de mexer no motor, gravar em `resultadosFixos.json` o vencedor, os minutos, `ouro` e `stats` de 30 jogos com o mundo de teste.
- [ ] **Passo 2: testes que falham**
```ts
it('os 30 jogos gravados continuam iguais', …)            // novos dados não gastam sorteios
it('todo abate tem autor, vítima do outro time e local', …)
it('contar vítimas e ajudantes nos eventos dá as mortes e assistências das estatísticas', …)
it('dragão, batedor, colosso, torre, luta e fim têm local', …)
it('ouroPorMinuto: uma entrada por minuto, a diferença é historicoOuro e a última é o ouro final', …)
```
- [ ] **Passo 3:** rodar `npm test`. Esperado: só o primeiro teste passa.
- [ ] **Passo 4:** implementar. O local vem da rota da jogada; em lutas de objetivo, do objetivo; em `cerco`, da base de quem defende; nos demais casos, `meio`.
- [ ] **Passo 5:** rodar `npm test`. Esperado: tudo passa.

---

### Tarefa 2: Série

**Arquivos:** criar `src/motor/serie.ts`, `testes/motor/serie.test.ts`; modificar `src/motor/constantes.ts`.

**Produz:**
```ts
type Equipe = 'a' | 'b'
type EscolhaInicial = { tipo: 'lado'; lado: Lado } | { tipo: 'ordem'; ordem: 'primeiro' | 'segundo' }
interface ConfigSerie { semente: string; mundo: Mundo; escalacoes: Record<Equipe, Escalacao>
  melhorDe: 1 | 3 | 5; patch: Patch; decisivo: boolean; escolheNoPrimeiro: Equipe }
interface LadosDoJogo { azul: Equipe; primeiro: Lado }
interface JogoDaSerie { lados: LadosDoJogo; campeoes: Record<Lado, Record<Posicao, string>>; vencedor: Equipe }
interface EstadoSerie { config: ConfigSerie; jogos: JogoDaSerie[]; placar: Record<Equipe, number>
  recusas: Record<string, number>; moral: Record<string, number> }

criarSerie(c: ConfigSerie): EstadoSerie
quemEscolhe(s): Equipe                        // jogo 1: config; depois, o perdedor do anterior
escolhaIA(s, ja?: EscolhaInicial): EscolhaInicial   // com `ja`, responde só o que sobrou
definirLados(quem: Equipe, escolha: EscolhaInicial, resposta: EscolhaInicial): LadosDoJogo
bloqueados(s): string[]                       // vazio em MD1 ou se regras.fearless for falso
escalacoesDoJogo(s, l: LadosDoJogo): Record<Lado, Escalacao>   // soma a moral, no limite de ±0,03
jogoDecisivo(s): boolean                      // config.decisivo ou último jogo possível de MD3 e MD5
sementeDoJogo(s): string
registrarPedido(s, jogadorId: string, aceito: boolean): EstadoSerie
registrarJogo(s, j: JogoDaSerie): EstadoSerie
vencedorDaSerie(s): Equipe | null
```

- [ ] **Passo 1: testes que falham**
```ts
it('MD1, MD3 e MD5 acabam com 1, 2 e 3 vitórias, e registrar outro jogo lança erro', …)
it('do segundo jogo em diante, o perdedor escolhe', …)
it.each(todas)('escolha %o e resposta %o definem lado e ordem', …)   // as 8 combinações
it('escolher lado e responder lado lança erro', …)
it('Fearless soma os 10 campeões de cada jogo: 40 no quinto', …)
it('MD1 e regra fearless=nao não bloqueiam nada', …)
it('dois pedidos negados seguidos e derrota: -0,01 de moral nos jogos seguintes', …)
it('a mesma recusa com vitória, ou com um pedido aceito no meio, não muda a moral', …)
it('2 a 2 em MD5 é decisivo; 1 a 0 e MD1 comum não são', …)
it('sobrevive a JSON no meio da série', …)
```
- [ ] **Passo 2:** rodar e ver falhar.
- [ ] **Passo 3:** implementar, com `SERIE = { recusasSeguidas: 2, perdaMoral: 0.01 }`.
- [ ] **Passo 4:** rodar `npm test`. Esperado: tudo passa.

---

### Tarefa 3: Opiniões no draft

**Arquivos:** criar `src/motor/opinioes.ts`, `testes/motor/opinioes.test.ts`; modificar `src/motor/draftIA.ts`, `src/motor/constantes.ts`.

**Produz:**
```ts
// draftIA.ts: a nota que escolherIA já calcula, sem o erro, da maior para a menor
pontuarOpcoes(e: EstadoDraft, ctx: ContextoDraft): { id: string; nota: number }[]
// opinioes.ts
interface Opiniao { autor: { tipo: 'jogador'; jogadorId: string } | { tipo: 'analista' }
  campeaoId: string; texto: string }
gerarOpinioes(e: EstadoDraft, ctx: ContextoDraft, semente: string): Opiniao[]   // 0 a 2, para o lado da vez
```

**Regras**
- Nas escolhas, fala um jogador de posição ainda aberta e o analista. Nos bans, só o analista.
- **Conselho bom:** um dos 3 melhores de `pontuarOpcoes`; no caso do jogador, entre os campeões da posição dele em que tem 40 ou mais de maestria. **Ruim:** o campeão favorito do jogador fora dos 10 melhores; para o analista, um entre o 11º e o 25º. Se não houver candidato, a pessoa não fala.
- Chance de ser bom: de 30% (nota 1) a 90% (nota 99) de Macro ou de qualidade do analista.
- O texto do analista cita um motivo **verdadeiro** daquele campeão naquele draft: dano que falta, falta de resistência ou de iniciação, sinergia com aliado já escolhido, plano que vence o rival ou, no ban, maestria alta de um rival. Sem motivo, usa a força do campeão na fase em que ele é melhor.
- O texto do jogador depende do nível de maestria, com 3 versões por nível.

- [ ] **Passo 1: testes que falham**
```ts
it('escolherIA continua fazendo as mesmas escolhas de antes', …)   // 20 drafts gravados antes da mudança
it('no máximo duas opiniões, de autores diferentes, sempre em campeões válidos', …)
it('jogador só pede campeão que domina, para uma posição ainda aberta', …)
it('nos bans, só o analista fala', …)
it('macro 99 aconselha bem de 85% a 95% das vezes; macro 1, de 25% a 35%', …)  // 1.000 sementes
it('quando diz que falta dano mágico, o time não tem dano mágico e o campeão tem', …)
it('mesma semente, mesmas opiniões', …)
```
- [ ] **Passo 2:** rodar e ver falhar.
- [ ] **Passo 3:** implementar.
- [ ] **Passo 4:** rodar `npm test`. Esperado: tudo passa.

---

### Tarefa 4: Dia de jogo e retomada

**Arquivos:** criar `src/dia/dia.ts`, `src/dia/save.ts`, `testes/dia/dia.test.ts`, `testes/dia/save.test.ts`.

**Consome:** tarefas 2 e 3, `aplicarAcao`, `escolherIA`, `criarPartida`, `avancar`, `decidir`, `politicaIA`, `resumirPartida`.

**Produz:**
```ts
type ModoDraft = 'jogado' | 'simulado'
type ModoPartida = 'jogada' | 'assistida' | 'direta'
interface Preparo { semente: string; meuTime: string; rival: string; melhorDe: 1 | 3 | 5
  modoDraft: ModoDraft; modoPartida: ModoPartida; estilo: Estilo; relogio: boolean }
type Acao =
  | { tipo: 'lados'; escolha: EscolhaInicial }
  | { tipo: 'campeao'; id: string }
  | { tipo: 'simularDraft' }
  | { tipo: 'trocarPosicoes'; de: Posicao; para: Posicao }
  | { tipo: 'confirmarPosicoes' }
  | { tipo: 'decidir'; opcaoId: string }
  | { tipo: 'decidirPeloEstilo'; estilo: Estilo }
  | { tipo: 'irAoFim'; estilo: Estilo }
  | { tipo: 'proximoJogo'; modoDraft: ModoDraft; modoPartida: ModoPartida }
type Fase = 'lados' | 'draft' | 'posicoes' | 'partida' | 'resultado' | 'fim'
interface Dia { preparo: Preparo; acoes: Acao[]; fase: Fase; serie: EstadoSerie
  escolhaRival: EscolhaInicial | null; lados: LadosDoJogo | null
  draft: EstadoDraft | null; opinioes: Opiniao[]
  posicoes: Record<Lado, Record<Posicao, string>> | null; partida: EstadoPartida | null }

criarDia(mundo: Mundo, p: Preparo): Dia          // eu sou a equipe 'a'
agir(d: Dia, a: Acao): Dia                       // pura; ação fora da fase lança erro
meuLado(d: Dia): Lado
// save.ts
interface Guarda { ler(): string | null; gravar(texto: string): void; apagar(): void }
salvar(g: Guarda, d: Dia): boolean               // false se o aparelho recusar
retomar(g: Guarda, mundo: Mundo): { dia: Dia | null; aviso: string | null }
```

**Regras**
- `agir` joga a vez do rival e para quando é a minha. Cada passo do draft usa a semente `<jogo>:draft:<passo>`, para que simular o resto a qualquer momento dê o mesmo que a IA faria passo a passo.
- `simularDraft` também confirma as posições. No modo direto, confirmar as posições já leva ao resultado.
- A qualidade da IA nas decisões é a média entre técnico e analista daquele time.
- O save é `{ versao, preparo, acoes }`. Falha ao repetir as ações, JSON inválido ou outra versão: apagar e avisar `A série salva não pôde ser retomada.`
- Uma série terminada não é retomada.

- [ ] **Passo 1: testes que falham**
```ts
it('uma MD5 inteira, com tudo jogado, chega ao fim com 3 vitórias', …)
it('nenhum campeão se repete em uma MD5', …)
it('direta e assistida com o mesmo estilo dão a mesma partida', …)
it('jogada com as escolhas que a IA faria dá a mesma partida que a direta', …)
it('simular o resto a partir de qualquer passo, se até ali escolhi como a IA, dá o mesmo draft', …)
it('trocar duas posições troca só os meus campeões', …)
it('ação fora da fase e campeão inválido lançam erro e não mudam o dia', …)
it('salvar e retomar em cada ação de uma MD3 devolve o mesmo estado', …)
it('save estragado, de outra versão ou com campeão que não existe: dia nulo e aviso', …)
it('aparelho sem espaço: salvar devolve false e não lança', …)
```
- [ ] **Passo 2:** rodar e ver falhar.
- [ ] **Passo 3:** implementar.
- [ ] **Passo 4:** rodar `npm test`. Esperado: tudo passa, e retomar uma MD5 completa leva até 200 ms.

**Ponto de commit.** Título: `feat - série, opiniões no draft e dia de jogo sem telas`

---

### Tarefa 5: Base visual e preparo

**Arquivos:** criar `src/ui/App.tsx`, `src/ui/base.css`, `src/ui/comum/Rosto.tsx`, `src/ui/comum/Figurinha.tsx`, `src/ui/comum/VireOCelular.tsx`, `src/ui/preparo/Preparo.tsx`, `scripts/telas.mjs`, `testes/ui/preparo.test.tsx`; modificar `src/ui/main.tsx`, `src/ui/confronto.css`, `package.json`.

**Produz:** `App({ mundo, guarda })`; `Rosto({ id, cor })`, sempre igual para o mesmo id; `Figurinha({ jogador, cor, destaque? })`; `npm run telas`, que fotografa cada tela em 844 x 390, 740 x 330 e 1280 x 800 e acusa rolagem lateral, usando o Chrome já instalado.

**Tela:** a faixa inclinada azul e vermelha do mockup de Início, com meu time e o rival; os cinco titulares de cada um em figurinhas; formato, modos, estilo e relógio; botão amarelo **Jogar**. Com série salva, aparece antes **Continuar série**, com os times e o placar.

- [ ] **Passo 1: testes que falham**
```ts
it('escolhe os times por liga e não deixa jogar contra si mesmo', …)
it('lembra os modos, o estilo e o relógio da última vez', …)
it('continua funcionando quando o aparelho bloqueia o armazenamento', …)
it('com série salva, oferece continuar, e começar outra pede confirmação', …)
it('o rosto é o mesmo para o mesmo id e varia entre ids', …)
it('#confronto abre a tela de testes', …)
```
- [ ] **Passo 2:** rodar e ver falhar.
- [ ] **Passo 3:** implementar. Em pé, em tela de até 600 px de largura, aparece "Vire o celular" por cima, sem perder o estado.
- [ ] **Passo 4:** rodar `npm test`, `npm run build` e `npm run telas`, e olhar as fotos.

---

### Tarefa 6: Tela do draft

**Arquivos:** criar `src/ui/draft/Lados.tsx`, `src/ui/draft/Draft.tsx`, `src/ui/draft/Posicoes.tsx`, `src/ui/draft/draft.css`, `testes/ui/draft.test.tsx`.

**Tela:** a do mockup, com os times nas laterais e bans, grade e opiniões no centro.
- Filtro por posição, que abre em uma posição ainda vazia. A ordem é pela maestria de quem jogaria ali. Cada cartão traz o nome e o nível de maestria.
- Tocar seleciona e mostra classe, dano, melhor fase, funções fortes e traço. O botão amarelo confirma: **Escolher Fulano** ou **Banir Fulano**.
- Banidos, escolhidos e bloqueados pelo Fearless ficam riscados e dizem o motivo.
- Tocar em uma opinião seleciona o campeão dela.
- As ações do rival aparecem uma a uma, a cada 0,6 s. **Simular o resto** fica sempre disponível.
- Relógio opcional de 30 s: no zero, confirma o selecionado ou, sem seleção, a escolha da IA.

- [ ] **Passo 1: testes que falham**
```ts
it('banir e escolher até o fim leva ao passo das posições', …)
it('toque duplo em Escolher conta uma vez', …)
it('campeão indisponível não pode ser selecionado e diz o motivo', …)
it('tocar na opinião seleciona o campeão', …)
it('com o relógio, 30 s sem ação faz a escolha; com a tela escondida, o tempo para', …)
it('trocar dois campeões de posição e confirmar começa a partida', …)
it('campeão fora de posição é avisado antes de confirmar', …)
it('no quinto jogo, mostra os 40 bloqueados e ainda permite terminar', …)
```
- [ ] **Passo 2:** rodar e ver falhar.
- [ ] **Passo 3:** implementar.
- [ ] **Passo 4:** rodar `npm test`, `npm run build` e `npm run telas`, e olhar as fotos. Em 740 x 330, o botão de confirmar e pelo menos duas linhas da grade ficam visíveis.
- [ ] **Passo 5: revisão do usuário.** Ele faz alguns drafts no PC.

**Ponto de commit.** Título: `feat - telas de preparo e de draft`

---

### Tarefa 7: O que o mapa mostra

**Arquivos:** criar `src/dia/cena.ts`, `testes/dia/cena.test.ts`.

**Consome:** os dados da tarefa 1.

**Produz:**
```ts
interface Marcador { lado: Lado; posicao: Posicao; x: number; y: number; morto: boolean }
interface Cena { relogio: string; abates: Record<Lado, number>; ouro: Record<Lado, number>
  torres: Record<Lado, Record<Rota, number>>; dragoes: Record<Lado, number>
  objetivos: Local[]                    // de pé neste instante
  marcadores: Marcador[]; narracao: EventoPartida | null }
montarCena(e: EstadoPartida, tempo: number): Cena    // tempo em minutos; 24,5 é 24:30
fimDoTrecho(e: EstadoPartida): number                // até onde a animação pode ir
```

**Regras**
- Coordenadas de 400 x 400, em `src/dia/mapa.ts`, que também serve ao desenho do mapa. O placar é refeito a partir dos eventos até aquele instante.
- Os eventos de um minuto se espalham por ele. A decisão fica aos 30 s: o que veio antes dela aparece antes, e o resto, depois.
- Cada marcador tem um ponto por minuto, sorteado com a semente do jogo perto do lugar natural da posição. Participantes de um abate, luta ou objetivo vão para o local. Entre os pontos, o movimento é contínuo.
- Mortos somem do mapa por 10 s no começo do jogo e até 50 s no fim. É só visual.

- [ ] **Passo 1: testes que falham**
```ts
it('no fim, abates, torres, dragões e ouro são os do estado', …)      // 50 jogos
it('nada volta atrás: abates e dragões só sobem, torres só caem', …)
it('uma cena nunca revela evento posterior ao instante', …)
it('marcadores ficam sempre dentro do mapa e andam sem saltos quando vivos', …)
it('autor e vítima de um abate estão a até 30 unidades do local', …)
it('mesma partida e mesmo tempo, mesma cena', …)
```
- [ ] **Passo 2:** rodar e ver falhar.
- [ ] **Passo 3:** implementar.
- [ ] **Passo 4:** rodar `npm test`. Esperado: tudo passa, com `montarCena` em até 1 ms em média.

---

### Tarefa 8: Mapa animado e partida assistida

**Arquivos:** criar `src/ui/partida/Mapa.tsx`, `src/ui/partida/useReproducao.ts`, `src/ui/partida/Partida.tsx`, `src/ui/partida/partida.css`, `testes/ui/partida.test.tsx`.

**Produz:** `useReproducao({ fim, velocidade, pausado }): { tempo, pular() }`, com 5,5 s reais por minuto de jogo em 1x, o que dá cerca de 3 minutos por partida.

**Tela:** placar no topo, mapa à esquerda, sempre inteiro, e à direita ouro dos times e os últimos acontecimentos. Controles: pausa, 1x, 2x, 4x, estilo e **Ir para o resultado**. Na assistida, ao chegar à decisão, o time decide pelo estilo do momento e a tela mostra o que cada lado escolheu.

- [ ] **Passo 1: testes que falham**
```ts
it('em 1x, um minuto de jogo leva 5,5 s; em 4x, um quarto disso', …)
it('pausar ou esconder a tela para o tempo, e voltar não dá salto', …)
it('mudar o estilo vale a partir da próxima decisão', …)
it('Ir para o resultado dá o mesmo final que assistir até o fim', …)
it('o mapa tem descrição em texto e a narração é anunciada', …)
```
- [ ] **Passo 2:** rodar e ver falhar.
- [ ] **Passo 3:** implementar.
- [ ] **Passo 4:** rodar `npm test`, `npm run build` e `npm run telas`, e olhar as fotos. Conferir a animação no Chrome com processador 4x mais lento: pelo menos 30 quadros por segundo.

---

### Tarefa 9: Decisões da partida jogada

**Arquivos:** criar `src/dia/textos.ts`, `src/ui/partida/Decisao.tsx`, `testes/dia/textos.test.ts`; modificar `src/ui/partida/Partida.tsx`, `testes/ui/partida.test.tsx`.

**Produz:** `apresentar(d: Decisao, e: EstadoPartida, lado: Lado): { titulo: string; fala: { jogadorId: string; texto: string } }`

- O título diz o momento e o que está em jogo, com números reais. Exemplo: `Dragão nasceu. Seria o 3º deles.` São pelo menos 2 versões por tipo de decisão, e tipos iguais seguidos não repetem a versão.
- A fala é de quem participa da jogada e segue o **risco mostrado**, que já tem o erro do analista. Ela nunca usa a chance real.
- Opções como no mockup: texto, risco e dica. O risco vem escrito, não só em cor.
- Depois da escolha, a tela mostra as duas jogadas e o que aconteceu, e segue sozinha.
- **Pular** leva à próxima decisão.

- [ ] **Passo 1: testes que falham**
```ts
it('todo tipo de decisão tem título e fala, vistos dos dois lados', …)
it('o número do dragão no título é o verdadeiro', …)
it('mudar só a chance, sem mudar o risco, não muda a fala', …)
it('escolher segue a partida, e toque duplo conta uma vez', …)
it('a animação para na decisão e não mostra nada além dela', …)
it('uma partida jogada inteira chega ao resultado', …)
```
- [ ] **Passo 2:** rodar e ver falhar.
- [ ] **Passo 3:** implementar.
- [ ] **Passo 4:** rodar `npm test`, `npm run build` e `npm run telas`. Em 740 x 330, quatro opções cabem ou rolam sem esconder o título.
- [ ] **Passo 5: revisão do usuário.** Ele joga pelo menos três partidas e diz se cansa ou se repete. É o principal risco do design (seção 12). Ajustar os pontos de ação aqui, antes de seguir; se o motor mudar, rodar `npm run balancear`.

**Ponto de commit.** Título: `feat - partida jogada e assistida com mapa animado`

---

### Tarefa 10: Resultado e série

**Arquivos:** criar `src/ui/resultado/Resultado.tsx`, `src/ui/resultado/FimDaSerie.tsx`, `src/ui/resultado/resultado.css`, `testes/ui/serie.test.tsx`; modificar `src/ui/Confronto.tsx`, `src/ui/GraficoOuro.tsx`.

**Tela:** abas **Resumo** (placar, três fatores, zebra e figurinha do destaque), **Ouro** e **Jogadores**. No topo, o placar da série. O botão amarelo leva ao **Próximo jogo**, com os modos ajustáveis ali. No fim da série: vencedor, cada jogo com placar e duração, **Jogar de novo** e **Voltar ao início**.

`Confronto` passa a usar os mesmos componentes de resultado. As letras do gráfico ficam com 13 px reais em qualquer largura.

- [ ] **Passo 1: testes que falham**
```ts
it('uma MD3 pela tela, do preparo ao fim da série', …)
it('mostra placar, três fatores, destaque, gráfico e dez jogadores', …)
it('trocar o modo antes do próximo jogo vale para ele', …)
it('recarregar na tela de resultado volta à mesma tela', …)
it('série terminada não aparece em Continuar', …)
```
- [ ] **Passo 2:** rodar e ver falhar.
- [ ] **Passo 3:** implementar.
- [ ] **Passo 4:** rodar `npm test`, `npm run build` e `npm run telas`, e olhar as fotos.

---

### Tarefa 11: No celular

**Arquivos:** criar os ícones em `public/`, `src/ui/comum/Atualizacao.tsx`, `testes/ui/atualizacao.test.tsx`; modificar `vite.config.ts`, `index.html`, `src/ui/main.tsx`, `package.json`.

**Produz:** app instalável, que funciona sem internet e abre deitado e em tela cheia onde o sistema permite; `npm run celular`, que abre o jogo na rede de casa e mostra o endereço.

- Versão nova: faixa "Há uma versão nova" com **Atualizar** e **Depois**. Nunca atualiza sozinho.
- Pela rede de casa dá para jogar, mas instalar e usar sem internet exige um endereço `https`. Por isso há um passo de publicação.

- [ ] **Passo 1: testes que falham**
```ts
it('avisa da versão nova e só atualiza com o toque', …)
it('Depois esconde o aviso, e a série continua', …)
```
- [ ] **Passo 2:** rodar e ver falhar.
- [ ] **Passo 3:** implementar com vite-plugin-pwa em modo de aviso.
- [ ] **Passo 4:** rodar `npm test` e `npm run build`. No Chrome sem conexão, abrir o build e jogar uma partida.
- [ ] **Passo 5: perguntar ao usuário onde publicar.** Nada vai para a internet sem a confirmação dele. Sugestão: GitHub Pages, lembrando que o endereço é público e que o design pede rever os nomes antes de abrir o jogo ao público (seção 12).
- [ ] **Passo 6: revisão do usuário.** Uma MD5 completa no Android e outra no iPhone, com uma pausa no meio para testar a retomada.

**Ponto de commit.** Título: `feat - resultado, série completa e app no celular`

---

## Etapa pronta quando

- `npm test`, `npm run test:balanceamento` e `npm run build` passam.
- Uma MD5 completa funciona no Android e no iPhone, inclusive fechando e reabrindo o jogo.
- O usuário jogou as partidas e aprovou o ritmo e a variedade das decisões.
- Um revisor independente conferiu o código, e os problemas importantes foram corrigidos.

# MOBA Manager

Jogo de gerenciar um time de MOBA: escolha um time, dispute ligas e torneios o ano inteiro, monte o draft e tome as decisões de cada partida. Funciona no navegador, no Android e no iPhone, inclusive sem internet depois da primeira abertura.

## Rodar no computador

Precisa do [Node.js](https://nodejs.org) 24.

```
npm install
npm run dev
```

| Comando | O que faz |
|---|---|
| `npm run dev` | Abre o jogo no computador |
| `npm run celular` | Abre o jogo na rede de casa e mostra o endereço para o celular. Feche o `npm run dev` antes |
| `npm test` | Roda os testes |
| `npm run balancear` | Mede o equilíbrio do jogo (leva alguns minutos) |
| `npm run test:balanceamento` | Confere se o equilíbrio continua dentro das metas (leva alguns minutos) |
| `npm run temporadas -- 20` | Simula uma carreira de 20 anos no automático e confere as metas: over, distância entre ligas, idade, aposentadorias, jovens, transferências, dinheiro, energia, forma, moral e tamanho |
| `npm run cuidar -- 5 gra gig` | Compara, em 5 anos, um time no automático com o mesmo time cuidando da base e do mercado. Sem times, usa três do Brasil |
| `npm run financas -- 5` | Mede, em 5 anos e 8 times, a renda, os eventos, os produtos, a torcida e as metas dos patrocínios (leva vários minutos) |
| `npm run telas` | Fotografa as telas em `telas/` e aponta o que não cabe |

## Carreira

- **Três vagas.** Cada carreira tem um manager e um time de qualquer liga.
- **Dia a dia.** **Avançar** joga os dias dos outros times e para na sua próxima série, no fim de uma fase ou no fim do ano. Os placares de cada dia ficam na tela, com a sua liga em destaque e as outras separadas. **Continuar** volta ao Início, e **Pular placares** vai direto à próxima parada.
- **Sua série.** **Jogar** abre os dois times e, ali, você decide como vai ser: o draft e cada partida podem ser jogados ou simulados. Formato e regras vêm da competição.
- **Time.** Escale o elenco, escolha o treino de cada jogador, divida as horas da semana entre treino individual, em equipe e folga, escolha os adversários e troque a staff nas janelas. Se você não mexer em nada, o técnico decide tudo.
- **Base.** Procure talentos na soloQ pelas estatísticas, observe até três por vez e assine com os melhores para a academy ou o trainee. Eles treinam, disputam as próprias competições e podem subir ao time principal.
- **Mercado.** Busque jogadores, inclusive os sem time de cada região, faça ofertas, acerte salário, duração, multa e promessa de titularidade, renove e venda. Compras só valem com a janela aberta. A 24 semanas do fim do ano, quem está no último ano de contrato já pode acertar com outro time.
- **Direção.** Enquanto você não negocia, a direção contrata, renova e sobe jovens por você, com mais cautela do que um bom manager. Ela para de contratar quando você faz a primeira proposta. A chave fica em **Mercado > Contratos**.
- **Finanças.** Veja cada real que entrou e saiu no ano, a previsão para o fim da temporada, os fãs e a aprovação da torcida. Escolha patrocinadores, marque eventos e lance produtos: a tela mostra o custo e uma faixa de resultado antes de confirmar, e avisa quando pode dar prejuízo. Com o saldo negativo, contratações, eventos e produtos param, e depois de 8 semanas a direção vende jogadores.
- **Fim do ano.** Um resumo mostra quem chegou, saiu, renovou e se aposentou. Jogadores envelhecem, param, e novos talentos surgem na soloQ.
- **Patches.** De tempos em tempos, alguns campeões ficam mais fortes ou mais fracos. As mudanças aparecem em **Mundo**, uma semana antes.
- **Times.** Toque em um time para ver over, jogadores, staff e títulos.
- **Som.** Música e sons dos botões se ajustam em **Som**, na entrada, e em **Opções**, no menu da carreira. **Sair da carreira** também fica em **Opções**.
- **Mundo.** Campeões ano a ano, tabelas, chaves, jogos e estatísticas de todas as ligas e torneios. As estatísticas zeram na virada do ano.

O jogo salva sozinho, só no aparelho. Ao fechar enquanto os dias passam, você volta ao último dia guardado: nada fica pela metade, e refazer os dias dá os mesmos resultados. No meio da sua série, você continua de onde parou.

**Exportar** gera um arquivo com a carreira, para guardar ou passar a outro aparelho com **Importar**. Apagar os dados do navegador apaga as carreiras: exporte uma cópia de vez em quando.

A carreira guarda as planilhas com que começou. Mudanças em `packs/base` valem só para carreiras novas.

## Publicar no GitHub Pages

O endereço é público: quem tiver o link consegue abrir.

1. No GitHub, abra **Settings > Pages** e, em **Source**, escolha **GitHub Actions**. Só na primeira vez.
2. Abra **Actions > Publicar o jogo** e aperte **Run workflow**.
3. Ao terminar, o endereço aparece na própria execução.

Nada é publicado sozinho. Para enviar uma versão nova, repita o passo 2. Quem já tem o jogo recebe um aviso para atualizar na hora. Quem não tocar passa para a versão nova depois de fechar o jogo e abrir de novo. Uma série em andamento continua com os times e jogadores com que começou.

## Instalar no celular

- **Android (Chrome):** abra o endereço, toque no menu e em **Instalar app** ou **Adicionar à tela inicial**.
- **iPhone (Safari):** abra o endereço, toque em **Compartilhar** e em **Adicionar à Tela de Início**. O jogo é deitado: destrave a rotação da tela.

## Mudar times, jogadores e campeões

As planilhas ficam em `packs/base`. Para trocar logos e fotos, veja `packs/base/imagens/LEIA-ME.md`.

### Times e reservas

- **Reservas:** `jogadores.csv` aceita quantos jogadores por posição você quiser. Na carreira, o técnico escala quem rende mais no dia, com vantagem para quem vinha jogando.
- **`regiao`:** de onde o jogador é. Opcional: vazia, vale a da liga do time. Com `time` vazio, o jogador fica sem time, e a região é obrigatória.
- **`orcamento` em `times.csv`:** o dinheiro do time por ano, em reais. Os outros times recebem esse valor, dividido pelas semanas. O seu recebe 70% dele da liga, e o resto vem de patrocínios, prêmios, eventos e produtos. Salários, staff e base podem usar até 90%, e o caixa não passa de um ano de orçamento na virada.
- **`fas` em `times.csv`:** quantos fãs o time tem no começo. Opcional: vazia, a conta é feita pelo orçamento.
- **`patrocinadores.csv`:** as marcas que fazem ofertas, com `id`, `nome` e `regiao`. Com `regiao` vazia, a marca aparece em qualquer lugar. Opcional: sem a planilha, as ofertas têm nomes genéricos.
- **`nicks.csv`:** nomes para os jogadores que surgirem durante a carreira. Opcional.
- **`potencial`:** o máximo que o jogador alcança com idade e treino. No jogo, aparece só como uma faixa.
- **Times de acesso:** liga com `tier` 2 ou mais em `ligas.csv` pode ficar sem competição. Os times dela aparecem no amistoso, mas não em Nova carreira nem nos rankings. Na carreira, eles treinam com os times da mesma região.

### Staff

`staff.csv` tem o técnico, o analista e o olheiro de cada time, com `qualidade` de 1 a 99. A qualidade do técnico e do analista influencia o draft. Além disso:

- **Técnico:** melhora a evolução dos jogadores e acerta mais o treino de quem fica por conta dele.
- **Analista:** aumenta o que se aprende nos treinos em equipe.
- **Olheiro:** estreita a faixa de potencial dos jogadores.

A planilha é opcional: função sem ninguém vale 50. Com `time` vazio, o profissional está livre, e pode ser contratado nas janelas de `calendario.csv`. Os melhores só aceitam times fortes, e cada um recebe um salário conforme a qualidade.

### Ligas, torneios e calendário

| Planilha | O que define |
|---|---|
| `competicoes.csv` | Cada etapa de liga e cada torneio, com os pontos por colocação |
| `fases.csv` | Formato, tamanho das séries, semanas e dias de jogo de cada fase |
| `vagas.csv` | Quem entra em cada fase |
| `calendario.csv` | Os períodos do ano, em semanas, e as janelas de transferência |

- **Formatos (`tipo`):** `todos_contra_todos`, `suico`, `eliminacao` e `eliminacao_dupla`.
- **`melhor_de` vazio:** vale o da liga em `regras.csv`.
- **`sede` em `competicoes.csv`:** as regiões que recebem o torneio, separadas por espaço, uma por ano, em rodízio. Durante o torneio, os times classificados treinam entre si e com os times dessa região. Opcional: sem ela, só entre si.
- **`premios` em `competicoes.csv`:** quanto cada colocação recebe, em reais, do campeão para baixo, separado por espaço. Opcional: sem ela, o jogo reparte uma bolsa do mesmo jeito que os pontos.
- **`categoria` em `competicoes.csv`:** `academy` ou `trainee`, para competições da base. Vazia, é do time principal. A primeira fase precisa ser `todos_contra_todos`, entram todos os times da liga, e tudo precisa funcionar com um time a menos.
- **`estrangeiros` em `regras.csv`:** quantos jogadores de outras regiões cabem no elenco, no geral ou por liga. Opcional: sem ela, são 2.
- **`patch_semanas` em `regras.csv`:** de quantas em quantas semanas sai um patch; `0` desliga. Opcional: sem ela, são 4. Nenhum patch entra no meio de um torneio.
- **`avancam`:** quantos times passam, somando os grupos. A fase seguinte os recebe com `recebe`.
- **`origem` em `vagas.csv`:** `liga` (todos os times), `classificacao` (uma posição em uma etapa), `pontos` (o próximo em pontos no ano) ou `torneio` (o próprio time que ficou naquela posição de um torneio).

Depois de editar, rode `npm run pack`. Se o calendário não fechar, ele mostra a planilha, a linha e o que corrigir.

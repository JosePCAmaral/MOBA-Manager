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
| `npm run temporadas -- 5` | Simula 5 anos e mostra os campeões, o tempo e o tamanho de cada ano |
| `npm run telas` | Fotografa as telas em `telas/` e aponta o que não cabe |

## Carreira

- **Três vagas.** Cada carreira tem um manager e um time de qualquer liga.
- **Dia a dia.** **Avançar** joga os dias dos outros times e para na sua próxima série, no fim de uma fase ou no fim do ano. Os placares de cada dia ficam na tela, com a sua liga em destaque e as outras separadas. **Continuar** volta ao Início, e **Pular placares** vai direto à próxima parada.
- **Sua série.** **Jogar** abre os dois times e, ali, você decide como vai ser: o draft e cada partida podem ser jogados ou simulados. Formato e regras vêm da competição.
- **Times.** Toque em um time para ver over, jogadores, staff e títulos.
- **Som.** Música e sons dos botões se ajustam em **Som**, no menu e na entrada.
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

- **Reservas:** `jogadores.csv` aceita quantos jogadores por posição você quiser. Joga o de maior over.
- **Times de acesso:** liga com `tier` 2 ou mais em `ligas.csv` pode ficar sem competição. Os times dela aparecem no amistoso, mas não em Nova carreira nem nos rankings. Eles vão servir para os treinos.

### Staff

`staff.csv` tem o técnico, o analista e o olheiro de cada time, com `qualidade` de 1 a 99. A qualidade do técnico e do analista influencia o draft. A do olheiro ainda não tem efeito. A planilha é opcional: função sem ninguém vale 50. Com `time` vazio, o profissional está livre para contratação, que ainda não existe no jogo.

### Ligas, torneios e calendário

| Planilha | O que define |
|---|---|
| `competicoes.csv` | Cada etapa de liga e cada torneio, com os pontos por colocação |
| `fases.csv` | Formato, tamanho das séries, semanas e dias de jogo de cada fase |
| `vagas.csv` | Quem entra em cada fase |
| `calendario.csv` | Os períodos do ano, em semanas, e as janelas de transferência |

- **Formatos (`tipo`):** `todos_contra_todos`, `suico`, `eliminacao` e `eliminacao_dupla`.
- **`melhor_de` vazio:** vale o da liga em `regras.csv`.
- **`sede` em `competicoes.csv`:** as regiões que recebem o torneio, separadas por espaço, uma por ano, em rodízio. Opcional e ainda sem efeito.
- **`patch_semanas` em `regras.csv`:** de quantas em quantas semanas sairá um patch; `0` desliga. Opcional e ainda sem efeito.
- **`avancam`:** quantos times passam, somando os grupos. A fase seguinte os recebe com `recebe`.
- **`origem` em `vagas.csv`:** `liga` (todos os times), `classificacao` (uma posição em uma etapa), `pontos` (o próximo em pontos no ano) ou `torneio` (o próprio time que ficou naquela posição de um torneio).

Depois de editar, rode `npm run pack`. Se o calendário não fechar, ele mostra a planilha, a linha e o que corrigir.

# MOBA Manager

Jogo de gerenciar um time de MOBA: monte o draft, tome as decisões da partida e vença a série. Funciona no navegador, no Android e no iPhone, inclusive sem internet depois da primeira abertura.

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
| `npm run telas` | Fotografa as telas em `telas/` e aponta o que não cabe |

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

### Ligas, torneios e calendário

| Planilha | O que define |
|---|---|
| `competicoes.csv` | Cada etapa de liga e cada torneio, com os pontos por colocação |
| `fases.csv` | Formato, tamanho das séries, semanas e dias de jogo de cada fase |
| `vagas.csv` | Quem entra em cada fase |
| `calendario.csv` | Os períodos do ano, em semanas, e as janelas de transferência |

- **Formatos (`tipo`):** `todos_contra_todos`, `suico`, `eliminacao` e `eliminacao_dupla`.
- **`melhor_de` vazio:** vale o da liga em `regras.csv`.
- **`avancam`:** quantos times passam, somando os grupos. A fase seguinte os recebe com `recebe`.
- **`origem` em `vagas.csv`:** `liga` (todos os times), `classificacao` (uma posição em uma etapa), `pontos` (o próximo em pontos no ano) ou `torneio` (o próprio time que ficou naquela posição de um torneio).

Depois de editar, rode `npm run pack`. Se o calendário não fechar, ele mostra a planilha, a linha e o que corrigir.

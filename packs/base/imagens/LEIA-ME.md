# Trocar logos, jogadores e campeões

Coloque a imagem na pasta certa, com o **id** no nome do arquivo. O id é a primeira coluna da planilha.

| Pasta | Planilha | Exemplo | Como fica melhor |
|---|---|---|---|
| `times/` | `times.csv` | `pan.png` | Fundo transparente, 500 x 560. Aparece inteira. |
| `jogadores/` | `jogadores.csv` e `staff.csv` | `pan-meio.png` | Do peito para cima, fundo transparente, 600 x 780. Aparece inteira, apoiada embaixo. |
| `campeoes/` | `campeoes.csv` | `c001.png` | Rosto no centro, 600 x 650. O jogo corta as bordas em hexágono ou escudo. |

- Formatos: `.webp`, `.png` ou `.jpg`, com até 2 MB cada.
- Quem não tem imagem continua com o desenho do jogo. Dá para trocar aos poucos.
- Depois de colocar ou trocar arquivos, rode `npm run dev` ou `npm run build` de novo. O terminal avisa se algum nome não corresponder a nenhum id.

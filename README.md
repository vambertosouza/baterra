# Baterra

Demonstração "A jornada de uma bateria": do carro elétrico à reciclagem, com dados fictícios.

Site estático: `index.html` + `jornada_core.js`. Publicado em https://baterra.com.br via GitHub Pages.

Todos os valores (pesos, percentuais de metais, fatores de carbono) são premissas ilustrativas. Nada aqui é certificação nem prova legal.

## Segunda vida estacionária (atualização baseada no vídeo "Por que precisamos de baterias?")

- **Triagem em três rotas**: remanufatura (saúde a partir de 85%, com falha localizada), segunda vida estacionária (65% a 85%, térmica aprovada e reuso abaixo de 60% do custo de um sistema novo) e reciclagem.
- **Perfis de uso**: solar/comércio, peak shaving e backup. A duração da segunda vida deixa de ser um slider fixo e responde a ciclos por ano, profundidade de descarga e taxa de potência.
- **Viabilidade econômica** (custo do reuso contra pack novo) e **balanço do marco de 2034** (valor líquido = receita − custo − eventual ajuste fiscal do cenário).
- **Passaporte de Segunda Vida** na página Ciclo fechado, com hash encadeado ao livro de custódia, contrastado com MTR/CDF.
- Páginas novas: **Casos de uso** (B2B) e **Leilões e regulação** (LRCAP, Lei 15.269/2025, Lei 15.506/2026).

Prazo e teto do crédito (até 20% do dispêndio elegível, gastos até 31/12/2034) vêm da Lei 15.506/2026, arts. 17 e 18. A base usa 0%; uma taxa positiva é uma hipótese condicional de elegibilidade, não um crédito concedido. Todos os demais números (custos, receitas, ciclos, durações) são premissas ilustrativas, editáveis na Visão técnica.

Testes do núcleo: `node --test test/core.test.js`.


## Avaliar uma bateria

A página `#/avaliar` simula um app de celular: escolha o modelo do carro (catálogo com os elétricos mais vendidos no Brasil; capacidade e química de fontes públicas, peso estimado), informe saúde, histórico térmico e estado do BMS, e o núcleo devolve o destino (continua no carro, remanufatura, segunda vida com o melhor uso, ou reciclagem com a logística reversa) e o Passaporte. A lógica está em `avaliar` e `compatibilidadeBms`, em `jornada_core.js`, com testes. Tudo é simulado; confira a capacidade no manual do carro.

A página também abre o arquivo de dados do **Mobati** (formato `historico-bateria`, versão 1), um produto independente. `lerHistorico`, em `jornada_core.js`, confere os campos e preenche carro, capacidade, idade e saúde; o resto continua informado na tela. O arquivo é lido no navegador e não é enviado. Quando ele não traz saúde, a página diz isso e não inventa um valor.

## Leis e decretos

A página `#/leis` lista as normas que o projeto acompanha, com data, link oficial, o que cada uma diz e o que muda para o Baterra. Os dados ficam em `normas.js`; para incluir uma norma, some um item à lista e suba o `?v=` do script em `index.html`. O tipo separa o que se relaciona a baterias, o que ainda tramita e o que é só contexto. Use `resumo: true` quando o texto oficial não tiver sido lido por inteiro.

## Registro de avaliação pós-primeira vida (protótipo)

A página `#/registro` é um cadastro documental simulado, com três baterias fictícias: conclusão da avaliação, rota proposta, aceite do próximo operador e execução comprovada são registros separados, sobre a mesma cadeia de custódia. A lógica está em `avaliacao_core.js`. Não avalia a bateria, não atesta segurança e não é certificação.

Testes: `node --test test/*.test.js`.

# Telas da Peça a Peça: instruções para o Stitch

## Como usar

1. Crie um projeto **Web (desktop)** no Stitch.
2. Adicione a **Parte 1** como `DESIGN.md` do projeto. Se não encontrar essa opção, cole a Parte 1 antes do primeiro prompt.
3. Envie os prompts da **Parte 2 um por vez**, na ordem. Cada um gera no máximo 3 telas, porque pedidos maiores costumam perder consistência.
4. Confira o resultado com a **Parte 3** e use os prompts de ajuste.
5. Exporte o código e as imagens e entregue ao Claude Code com o TRD. Salve a Parte 1 em `docs/DESIGN.md`.

---

# Parte 1: DESIGN.md

```markdown
# Design System: Peça a Peça

## 1. Produto e atmosfera
Plataforma web em português do Brasil para treinar a escrita da 2ª fase da
OAB em Direito Constitucional. A usuária passa horas lendo e escrevendo.

A sensação é de uma mesa de estudos organizada: papel branco, tinta escura e
a caneta vermelha de quem corrige. Calma, precisa e séria, sem parecer um
tribunal nem um jogo. O vermelho marca o que importa; o branco domina.

## 2. Cores
- Vermelho Caneta (#B3141C): ação principal, item ativo e destaques.
- Vermelho Profundo (#7F0D14): botão principal ao passar o mouse.
- Vermelho Véu (#FCEEEE): fundo suave de seleção e de avisos.
- Branco (#FFFFFF): fundo das páginas, cartões e editor.
- Branco Quente (#FAF8F7): fundo de áreas secundárias.
- Linha (#E6E0DE): bordas e divisórias.
- Grafite (#231F20): títulos e texto.
- Cinza Tinta (#625B5A): texto de apoio.

Use só estas cores. Sem azul, verde, amarelo, roxo ou degradês. O vermelho
deve ocupar cerca de 10% da tela. Nunca use texto longo em vermelho.

## 3. Estados
Como o vermelho é a cor da marca, um estado nunca depende só da cor. Sempre
combine ícone, palavra e preenchimento:
- Atendido: círculo grafite cheio com check branco.
- Parcial: círculo grafite metade preenchido.
- Não atendido: círculo vazio com contorno vermelho e um traço.
- Aguardando revisão: etiqueta Vermelho Véu com ícone de relógio.
- Falha: faixa Vermelho Véu com ícone de alerta e botão para resolver.

## 4. Tipografia
- Interface e títulos: Public Sans.
- Enunciados, espelhos e respostas: Source Serif 4, 18px, entrelinha 1.7.
- Título de página: 30px, seminegrito. Título de seção: 20px, seminegrito.
- Texto da interface: 16px. Apoio: 14px. Nunca menor que 13px.
- Notas usam números alinhados e vírgula decimal: 3,90 de 5,00.
- Títulos em frase comum, sem tudo em maiúsculas.

## 5. Componentes
- Botão principal: fundo Vermelho Caneta, texto branco, cantos levemente
  arredondados, altura de 44px. Só um por tela.
- Botão secundário: fundo branco, borda Linha, texto Grafite.
- Superfícies: brancas, borda fina, cantos levemente arredondados, sem sombra
  pesada. Prefira listas e tabelas com divisórias a grades de cartões.
- Campos: rótulo sempre visível acima, borda clara, foco com contorno vermelho.
- Etiquetas: pequenas, com ícone e palavra.

## 6. Layout
- Desktop de 1440px. Conteúdo com largura máxima de 1200px.
- Barra superior branca com linha inferior fina: nome "Peça a Peça" à
  esquerda e menu Início, Provas, Progresso. O item ativo tem um traço
  vermelho embaixo.
- Só o perfil de revisor vê também Revisão e Monitoramento.
- Espaçamento generoso, em múltiplos de 8px. Alinhamento à esquerda.
- Textos longos com no máximo 70 caracteres por linha.

## 7. Evitar
Balança, martelo, colunas gregas, brasões, logotipos da OAB ou da FGV, fotos
de banco de imagens, ilustrações 3D, emojis, medalhas, confete, frases
motivacionais, robôs e brilhos para representar IA.

## 8. Linguagem
Português do Brasil, direto e respeitoso, tratando por "você". Botões dizem a
ação: "Enviar para correção". Mensagens de erro dizem o que houve e o que
fazer. Nunca culpar a usuária.
```

---

# Parte 2: Prompts das telas

Os números são dados de exemplo. Eles precisam aparecer exatamente assim, porque as somas foram conferidas.

## Prompt 1: Acesso e Início

```text
Seguindo o DESIGN.md, crie 2 telas web em português do Brasil.

TELA 1: ACESSO
Página branca, com um bloco estreito alinhado à esquerda do centro.
- Nome "Peça a Peça".
- Título: "Treine a 2ª fase com correção pelo espelho".
- Texto: "Direito Constitucional. Provas anteriores, correção por critério e
  histórico dos seus erros."
- Campos "E-mail" e "Senha", botão principal "Entrar" e link "Esqueci minha
  senha". Aba "Criar conta" com nome, e-mail e
  senha.
- Rodapé: "Ferramenta de estudo independente, sem vínculo com a OAB ou a FGV."
Uma faixa vertical vermelha larga ocupa a borda direita, lembrando a margem
de um caderno. Sem ilustração.

TELA 2: INÍCIO
Barra superior com Início ativo.
- Título: "O que vamos treinar hoje?"
- Área principal, a mais destacada: "Próximo treino recomendado".
  "Questão 3, 44º Exame", "1,25 ponto, até 30 linhas". Motivo: "Você deixou de
  indicar o fundamento em 4 respostas recentes." Botão "Começar questão".
- Linha "Continuar rascunho": "Peça, 45º Exame. Salvo hoje às 14h20", com
  botão secundário "Continuar".
- Seção "Últimas correções", em lista com divisórias:
  Peça, 43º Exame, 3,90 de 5,00, Corrigida
  Questão 1, 43º Exame, 0,95 de 1,25, Corrigida
  Questão 2, 43º Exame, 0,60 de 1,25, Aguardando revisão
Não use três cartões de estatísticas no topo.
```

## Prompt 2: Provas

```text
Seguindo o DESIGN.md e mantendo a barra superior da tela Início, crie 1 tela.

TELA: PROVAS (menu Provas ativo)
- Título: "Provas anteriores".
- Filtros em uma linha: Tipo (Todas, Peças, Questões), Situação (Todas, Não
  feitas, Feitas) e busca "Buscar por tema".
- Lista agrupada por exame. Cada grupo tem título e a contagem de feitas:
  "45º Exame, 1 de 5 feitas"
  "44º Exame, 2 de 5 feitas"
  "43º Exame, 5 de 5 feitas"
- O grupo 45º está aberto, com 5 linhas: Peça, Questão 1, 2, 3 e 4.
  Cada linha mostra tipo, valor (5,00 ou 1,25), situação, melhor nota quando
  houver e o botão secundário "Praticar".
- A linha da Peça mostra a etiqueta "Rascunho" e o botão "Continuar".
- Não revele o tema nem o nome da peça de itens ainda não feitos. No lugar,
  escreva "Tema oculto até a correção".
```

## Prompt 3: Escrever e Corrigindo

```text
Seguindo o DESIGN.md, crie 2 telas. Escrever é a tela mais importante do
produto: máxima concentração, mínimo de interface.

TELA 1: ESCREVER
Sem o menu principal. Barra fina no topo com: voltar, "45º Exame, Peça",
"5,00 pontos", tempo "00:42:18" com opção de ocultar e "Salvo há 5 segundos".
Abaixo, duas colunas com divisória ajustável:
- Esquerda, 42%: "Enunciado", em Source Serif 4, com rolagem própria e opção
  de aumentar a letra. Use um texto fictício de três parágrafos sobre uma
  situação de Direito Constitucional.
- Direita, 58%: folha branca de escrita, com linhas numeradas discretas na
  margem e um traço vertical vermelho fino, como papel de prova. Mostre dois
  parágrafos já escritos e o cursor.
Rodapé fixo: "Cerca de 38 de 150 linhas" com barra fina de progresso, texto
"Estimativa para letra manuscrita" e o botão principal "Enviar para correção".
Sem barra de formatação de texto.

TELA 2: CORRIGINDO
Mesma barra fina no topo. Conteúdo central estreito.
- Título: "Corrigindo sua peça".
- Texto: "Isso pode levar mais de um minuto. Você pode sair desta página, o
  resultado ficará no Início."
- Lista vertical de etapas: "Resposta recebida" concluída, "Consultando a
  legislação" em andamento, "Comparando com o espelho" pendente, "Conferindo
  a nota" pendente.
- Botão secundário "Voltar ao início".
```

## Prompt 4: Resultado

```text
Seguindo o DESIGN.md e mantendo a barra superior, crie 1 tela.

TELA: RESULTADO DA CORREÇÃO
Topo:
- "Peça, 43º Exame. Mandado de segurança".
- Nota grande "3,90", com "de 5,00" menor ao lado. É o maior elemento da tela.
- Resumo de duas linhas: "Você escolheu a peça certa e desenvolveu bem a tese
  principal. Faltaram um fundamento de mérito e um pedido."
- Ações: principal "Treinar o ponto mais fraco"; secundárias "Ver espelho" e
  "Contestar correção".

Abaixo, duas colunas:
- Esquerda, 60%: "Critérios do espelho", lista com divisórias e seções que se
  expandem:
  Endereçamento e partes: 0,60 de 0,60, Atendido
  Cabimento: 0,50 de 0,70, Parcial
  Fundamentos de mérito: 1,90 de 2,50, Parcial
  Pedidos: 0,70 de 0,90, Parcial
  Fechamento: 0,20 de 0,30, Parcial
  A seção Cabimento está aberta e mostra: "Trecho da sua resposta", uma
  citação curta com traço vermelho à esquerda; "O que faltou", com explicação
  em uma frase; e a etiqueta "Fundamento ausente".
- Direita, 40%: "Sua resposta", em Source Serif 4, como uma folha corrigida.
  Os trechos citados aparecem sublinhados em vermelho, com números na margem
  que correspondem aos critérios.

Depois: "Legislação consultada", com 3 linhas compactas de norma e
dispositivo e o link "Abrir trecho".
Rodapé: "Correção gerada por IA para treino. Não substitui a correção oficial."
```

## Prompt 5: Progresso

```text
Seguindo o DESIGN.md e mantendo a barra superior, crie 1 tela.

TELA: PROGRESSO (menu Progresso ativo)
- Título: "Seu progresso".
- Conclusão em texto de destaque: "O fundamento legal é o que mais tira
  pontos: 1,85 ponto em 7 respostas."
- "Erros que se repetem": barras horizontais vermelhas, da maior para a menor,
  com rótulo e valor na própria linha:
  Fundamento ausente: 1,85 ponto
  Pedido incompleto: 1,20 ponto
  Cabimento: 0,80 ponto
  Resposta incompleta: 0,45 ponto
  Cada linha tem o link "Ver respostas".
- "Evolução das notas": gráfico de linha simples com o percentual obtido nas
  últimas 8 respostas, linha vermelha, e uma linha tracejada cinza em 60%
  com o rótulo "Mínimo para aprovação".
- "Último exame completo, 43º": tabela com Peça 3,90 de 5,00; Questão 1 0,95;
  Questão 2 0,60; Questão 3 1,10; Questão 4 0,80; e Total 7,35 de 10,00.
- Nota discreta: "Correções aguardando revisão não entram nesta conta."
Sem gráficos de pizza, radar ou medidores circulares.
```

## Prompt 6: Revisão e Monitoramento

```text
Seguindo o DESIGN.md, crie 2 telas do perfil de revisor. A barra superior
mostra Início, Provas, Progresso, Revisão e Monitoramento.

TELA 1: REVISÃO
- Coluna esquerda estreita: fila "3 correções para revisar". Cada item traz
  questão, há quanto tempo espera e o motivo: "Notas divergentes", "Trecho não
  encontrado" ou "Contestada pela estudante". O primeiro está selecionado.
- Área principal: cabeçalho "Questão 2, 43º Exame" e a faixa "Por que está
  aqui: as duas correções automáticas deram 0,60 e 0,95".
- Duas colunas para comparar: "Resposta" e "Espelho", em Source Serif 4.
- Tabela de critérios: descrição, pontos da IA e pontos finais em um seletor
  que só oferece os valores permitidos.
- Campo "Comentário para a estudante".
- Ações: secundária "Manter nota" e principal "Salvar nota ajustada".

TELA 2: MONITORAMENTO
- Título "Monitoramento", com período "Últimos 7 dias".
- Faixa única de 4 indicadores separados por divisórias:
  Taxa de sucesso: 94%, "45 de 48 execuções"
  Tempo mediano: 38 s, "95% em até 82 s"
  Enviadas para revisão: 13%, "6 de 45 correções"
  Qualidade: 92%, "23 de 25 casos de teste"
- Gráfico de barras "Execuções por dia": sucesso em grafite e falha em
  vermelho, com legenda e números.
- "Falhas recentes", tabela com hora, processo, etapa, mensagem curta e o
  botão secundário "Ver detalhes". Mostre 3 linhas.
- "Qualidade por versão do prompt", tabela com versão, casos aprovados e data.
```

## Prompt 7: Estados e celular

```text
Seguindo o DESIGN.md, crie 3 telas.

TELA 1: INÍCIO, PRIMEIRO USO (desktop)
Sem histórico. Título "Comece por uma questão". Texto "Leva menos tempo que a
peça e já mostra como a correção funciona." Botão "Escolher questão".

TELA 2: FALHA NA CORREÇÃO (desktop)
Título "Não conseguimos corrigir agora". Texto "Sua resposta está salva. Você
pode enviar de novo sem escrever nada." Botão principal "Enviar de novo" e
secundário "Ver minha resposta".

TELA 3: RESULTADO DA CORREÇÃO (celular, 390px)
Mesmo conteúdo da tela Resultado em uma coluna: nota, resumo, ação principal,
critérios que se expandem e, por último, a resposta. Sem rolagem horizontal.
```

---

# Parte 3: Conferência e ajustes

Antes de exportar, confira:

- [ ] A barra superior é igual em todas as telas que a usam.
- [ ] Só aparecem vermelho, branco e os neutros definidos.
- [ ] Cada tela tem no máximo um botão vermelho cheio.
- [ ] Atendido, parcial e não atendido são distinguíveis em preto e branco.
- [ ] O tema fica oculto nas questões ainda não feitas.
- [ ] O espelho não aparece na tela Escrever.
- [ ] As notas usam vírgula e somam corretamente.
- [ ] Todos os textos estão em português, sem texto de preenchimento.

### Se as telas saírem diferentes entre si
```text
Padronize as telas selecionadas com a tela Início: mesma barra superior, mesmas
fontes, mesmas bordas, mesmo botão principal e fundo branco. Não mude o conteúdo.
```

### Se houver vermelho demais
```text
Reduza o vermelho. Mantenha-o só no botão principal, no item ativo do menu e nas
marcações de correção. Troque os outros usos por branco, grafite ou linhas cinza.
```

### Se a tela Escrever ficar carregada
```text
Simplifique a tela Escrever. Mantenha só enunciado, folha de escrita, tempo,
estimativa de linhas, aviso de salvamento e botão de envio.
```

### Se aparecerem símbolos jurídicos ou de IA
```text
Remova balanças, martelos, brasões, robôs, brilhos e ilustrações. Use só
tipografia, linhas e espaço em branco.
```

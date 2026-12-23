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
- Só o admin vê também Admin, com as abas Usuários, Provas e Revisão.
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

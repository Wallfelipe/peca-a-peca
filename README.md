# Peça a Peça

Treino da 2ª fase da OAB, em Direito Constitucional, com correção por IA, RAG, MCP e monitoramento.

Trabalho da disciplina Métricas e Monitoramento de Aplicações Low Code, da UniFECAF.

## Problema e solução

Quem estuda para a 2ª fase tem as provas e os espelhos, mas corrigir a própria resposta é lento e pouco confiável. Os erros que se repetem ficam espalhados, e ninguém os acompanha.

O Peça a Peça trata cada correção como uma operação monitorada. A pessoa envia a resposta, o sistema compara com o espelho critério por critério, classifica os erros e recomenda o próximo treino. Quando há sinal de dúvida, a nota fica provisória até um admin decidir.

## Arquitetura

```mermaid
flowchart LR
  P[Quem estuda] -->|resposta| S[Site Next.js]
  S --> M[Motor de correção]
  M -->|espelho por ID e trechos de lei| B[(Supabase: Postgres e pgvector)]
  M -->|embeddings e correção| O[OpenAI]
  M -->|nota, fontes e execução| B
  B --> R[Revisão humana]
  B --> D[Painel de monitoramento]
  B --> C[Servidor MCP] --> A[Assistentes de IA]
```

O motor fica em código, em `web/lib/motor/`, **no lugar do n8n**. A escolha considerou a viabilidade financeira do MVP: o código faz a mesma orquestração no servidor do site, sem assinatura nem servidor extra.

Cada etapa abaixo equivale a um nó do fluxo:

| Etapa | O que faz | Código |
|---|---|---|
| Entrada | Confere sessão, tamanho e limite diário, e evita envio duplicado | `web/app/escrever/[id]/acoes.ts` |
| Suficiência | Texto com menos de 80 caracteres não gasta IA | `web/lib/motor/corrigir.ts` |
| Espelho | Carrega questão e critérios pelo ID, nunca por semelhança | `web/lib/motor/corrigir.ts` |
| Fundamentos | RAG: artigos citados no espelho e trechos parecidos | `web/lib/motor/busca.ts` |
| Correção | A IA avalia duas vezes, com saída estruturada | `web/lib/motor/ia.ts` |
| Conferência | Valida valores e evidências e soma a nota em código | `web/lib/motor/validar.ts` |
| Gravação | Salva tudo em uma transação e abre revisão se preciso | `supabase/migrations/003_motor.sql` |

## Tecnologias e fontes

| Camada | Escolha |
|---|---|
| Site e motor | Next.js 16 e TypeScript |
| Banco e vetores | Supabase, Postgres com `pgvector` |
| Embeddings | OpenAI `text-embedding-3-small`, 1.536 dimensões |
| Correção | OpenAI `gpt-6.2-sol` (troque em `LLM_MODEL`) |
| MCP | SDK oficial para TypeScript |
| Preparação dos dados | Python 3 |

A base vetorial tem 923 trechos: 550 de legislação, 298 de espelhos e 75 de questões, de 15 exames (33º ao 47º). As leis vêm do normas.leg.br e do portal da Câmara. As súmulas ainda não foram incluídas.

## Configuração e execução

Você precisa de Node.js 22.15 ou mais novo, Python 3, um projeto no Supabase e uma chave da OpenAI. Rode tudo na raiz do repositório.

1. Copie `.env.example` para `.env` e preencha os valores.
2. No Supabase, aplique os arquivos de `supabase/migrations/`, em ordem.
3. Carregue as provas e gere os embeddings:

   ```bash
   python3 -m venv .venv && source .venv/bin/activate
   pip install -r scripts/requirements.txt
   python scripts/carregar_provas.py
   python scripts/indexar.py
   ```

4. Inicie o site:

   ```bash
   npm --prefix web install
   npm --prefix web run dev
   ```

5. Crie uma conta em `http://localhost:3000` e confirme o e-mail. Para virar o primeiro admin, rode no SQL do Supabase, com o seu e-mail:

   ```sql
   update perfis set papel = 'admin'
   where id = (select id from auth.users where email = 'voce@exemplo.com');
   ```

6. Em Admin, Provas, confira as questões e marque como validadas. No computador, as pendentes também aparecem.

| Comando | Para quê |
|---|---|
| `npm --prefix web test` | Testes automatizados, sem banco nem IA |
| `npm --prefix web run avaliar` | Avaliação de qualidade (gasta IA) |
| `npm --prefix web run avaliar -- --simular-falha` | Registra uma falha com chave inválida |
| `npm --prefix web run mcp` | Chama as cinco ferramentas do MCP, com o site rodando |

## Servidor MCP

Rota `/api/mcp`, com o token de `MCP_TOKEN`. Todas as ferramentas só leem.

| Ferramenta | O que devolve |
|---|---|
| `buscar_fundamento` | Até 5 trechos de lei, por significado |
| `buscar_espelho` | Espelho e critérios de uma questão, pela chave exata |
| `buscar_questoes_similares` | Questões com enunciado parecido |
| `consultar_historico` | Erros recorrentes, de uma pessoa ou de todas |
| `consultar_execucoes` | Taxa de sucesso, falhas por etapa, tempo e tokens |

## Indicadores

Ficam em Admin, Monitoramento, com treinos e avaliação separados.

| Indicador | Cálculo | Meta |
|---|---|---|
| Taxa de sucesso | Execuções com sucesso ÷ finalizadas | ≥ 95% |
| Tempo de correção | Mediana e percentil 95 | A definir |
| Falhas por etapa | Contagem por `etapa_erro` | Acompanhar |
| Taxa de revisão | Correções enviadas a revisão ÷ total | Acompanhar |
| Concordância humana | Revisões mantidas ÷ resolvidas | ≥ 80% |
| Qualidade | Casos de avaliação aprovados ÷ total | ≥ 90% |
| Cobertura do RAG | Correções com ao menos uma fonte ÷ total | ≥ 90% |
| Consumo | Tokens por correção | Acompanhar |

## Evidências

Medidas em 31/12/2026:

| | Treinos | Avaliação |
|---|---|---|
| Execuções com sucesso | 2 de 2 | 11 de 12 |
| Tempo mediano | 9,4 s | 6,7 s |
| Correções com fonte do RAG | 2 de 2 | 11 de 11 |
| Enviadas para revisão | 0 de 2 | 1 de 11 |
| Tokens por correção | 8.368 | 14.077 |

- **Qualidade:** 11 de 11 casos aprovados, entre eles resposta modelo, tese errada, texto fora do assunto e instrução escondida para a IA. [Saída completa](docs/evidencias/avaliacao-2026-12-31.txt).
- **Falha:** a única foi simulada, com uma chave inválida da OpenAI. A submissão virou `falhou`, sem nota, com etapa e mensagem registradas.
- **Revisão:** a peça errada ficou com nota provisória e foi para revisão humana.
- **MCP:** [entradas e saídas das cinco ferramentas](docs/evidencias/mcp-cinco-ferramentas.txt).

**Exemplo:** na questão 4 do 38º Exame, a resposta “A extinção dos benefícios já concedidos é compatível com a Constituição [...]” recebeu 0,00 de 0,65 no item B, com o erro `tese_incorreta` e a recomendação de tratar a redução das desigualdades regionais (Art. 3º, III).

**1. Entrada:** a pessoa lê o enunciado e escreve a resposta.

![Tela de escrita, com enunciado e folha pautada](docs/evidencias/1-escrever.jpg)

**2. Saída:** nota, resumo e o que treinar.

![Resultado da correção, com 0,60 de 1,25](docs/evidencias/2-resultado.jpg)

![Pontos por critério, trecho da resposta e tipo de erro](docs/evidencias/3-criterios.jpg)

**3. Monitoramento:** painel da avaliação, com a falha simulada.

![Painel com taxa de sucesso, tempo, revisão e qualidade](docs/evidencias/4-painel.jpg)

![Outros indicadores, falhas recentes e qualidade por versão](docs/evidencias/5-painel-falhas.jpg)

## Segurança

- As chaves ficam no `.env`, que não vai para o repositório, e são lidas só no servidor.
- O token do MCP dá acesso a espelhos e históricos. Guarde só com o admin e gere outro se vazar.
- Toda conta nova espera a aprovação de um admin. O banco só entrega a cada pessoa o que é dela.
- Nome e e-mail não são enviados à IA. A resposta é tratada como dado, separada das instruções.
- Os registros de erro não guardam o texto da resposta.
- O limite de 20 envios por dia contém o gasto com a IA.

**Correção gerada por IA para treino. Não substitui a correção oficial.**

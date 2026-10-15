# Revisão final de ponta a ponta (15/10/2026)

> Pedido do dono: "última revisão de ponta a ponta: interface, UX, fontes e textos, usabilidade,
> chatbot, assertividade da IA, funções e coerência lógica; buscar correções, melhorias e features
> novas; corrigir cores, fontes, destaques e disposição".
> Base: auditoria no app rodando (21 telas com dados reais + PDF) em
> `../../evidencias/revisao-final-2026-10-15/` e leitura dos textos do chat, playbook e prompt.

## Achados (por gravidade)

### Coerência lógica (corrigir)
| ID | Achado | Correção |
|---|---|---|
| L1 | Checklist mostra "5 atenções" quando só 2 são Atenção (conta também Checar) — contradiz o relatório | Etiquetas por gravidade (`2 atenção · 3 checar`), mesmo vocabulário do relatório |
| L2 | Item do checklist pinta "Pendente" com a cor da gravidade; estado e gravidade se confundem | Selo de estado neutro + etiqueta de gravidade separada |
| L3 | Verificação diz "Gravidade média/alta" e o resto do app diz Atenção/Checar/Leve | "Checar · gravidade média", "Atenção · gravidade alta" |
| L4 | Cartão do Início repete a mesma contagem duas vezes ("0/5 respostas" e "0 de 5 apontamentos conferidos") | Linha de detalhe diz a próxima ação |
| L5 | Ajuda descreve 3 passos; o app tem 4 etapas ("Etapa X de 4"); números duplicados ("1 · 1.") | 4 passos alinhados às etapas, numeração única |

### Textos e chat (corrigir)
| ID | Achado | Correção |
|---|---|---|
| T1 | "O piso e os rodapés e os pontos elétricos e tomadas estão visíveis" (vários "e"); "O tanque estão visíveis" | Lista com vírgulas e um só "e"; verbo concorda (está/estão) |
| T2 | "a área marcada em paredes", "a fissura em piso e rodapé" (app e PDF) | Preposição contraída por elemento: "nas paredes", "no piso e no rodapé" |
| T3 | "Sala verificado" / "Agora vamos para Cozinha." | "Sala: conferência concluída" / "Agora vamos para a cozinha." (artigo pelo nome) |
| T4 | Volta ao ambiente: "…enquanto as análises são consultadas." | "Estas são as fotos que você já enviou d… Continue de onde parou." |
| T5 | PDF: "Manifestação do cliente (Registrado pelo cliente)" sem dizer a resposta; "Concluída/enviada em" | "Resposta do cliente: Confirmado" (+ contexto) e "Formalizada em" |
| T6 | Relatório: "Data da vistoria não informada" mesmo com fotos datadas | "Fotos registradas em dd/mm/aaaa" quando não há agendamento |

### IA (assertividade)
| ID | Achado | Correção |
|---|---|---|
| I1 | Prompt do Gemini (provedor em produção) diz que `elementCode`/`defectCode` são opcionais sem listar os códigos; o OCI lista. Sem código, a pergunta do playbook depende de inferência por palavras | Listas fechadas dos códigos no prompt (geradas dos enums) e `PROMPT_VERSION` → `gemini-visual-v3` |

### Interface (cores, fontes, destaques, disposição)
| ID | Achado | Correção |
|---|---|---|
| V1 | Cartões de Ambientes em 3 colunas quebram nomes ("Área / de / serviço") | 2 colunas no celular; ícone do cômodo em destaque, estado como selo pequeno |
| V2 | Pílulas "Fotografar · Analisar · Verificar" parecem botões, mas são só indicação | Trilha de etapas (texto + marcador), sem aparência de botão |
| V3 | Herói do checklist usa um círculo com ponto que parece botão de rádio | Anel de progresso com "respondidas/total" |
| V4 | Nova vistoria: ícone de rádio no título; placeholder escuro parece valor preenchido; rótulo "Imóvel" | Ícone de casa, rótulo "Endereço do imóvel", exemplo claro "Ex.: …" |
| V5 | Plano: chips quebram "+" e o nome em duas linhas | "+ Cozinha" em uma linha |
| V6 | Verificação: ações secundárias espremidas em 4 colunas (até 4 linhas de texto) | Quebra em linhas com largura natural |
| V7 | Cartões do Início sem indicação de toque | Seta à direita |
| V8 | Recuperar senha sem o fundo das outras telas de acesso | Mesmo fundo |

### Features novas
| ID | Feature |
|---|---|
| F1 | Mostrar/ocultar senha nos campos de senha (login, cadastro, troca e redefinição) |
| F2 | Etiquetas de gravidade nos cartões de relatório (Relatórios e Concluídas) |
| F3 | Saudação do Início orientada à ação: "Você tem N apontamentos para conferir." |

## Critérios de aceite

| ID | Critério observável |
|---|---|
| RF-1 | Checklist exibe `N atenção`/`N checar`/`N leve` somando o mesmo que o relatório (L1) |
| RF-2 | Item do checklist: selo de estado neutro e etiqueta de gravidade própria (L2) |
| RF-3 | Selo da verificação usa Atenção/Checar/Leve + gravidade (L3) |
| RF-4 | Cartão do Início em conferência: detalhe não repete a fração do anel (L4) |
| RF-5 | Ajuda: 4 passos, sem número duplicado (L5) |
| RF-6 | `formatarElementosVisiveis`/`textoSemAchados`: vírgulas, um "e", concordância (T1) |
| RF-7 | `{em_elemento}` contraído no front e no back, mesmos textos (T2) |
| RF-8 | Transição e fechamento de ambiente na verificação com artigo (T3); abertura de retorno (T4) |
| RF-9 | PDF mostra a resposta do cliente e "Formalizada em" (T5) |
| RF-10 | Relatório usa a data das fotos quando não há data agendada (T6) |
| RF-11 | Prompt do Gemini lista todos os códigos de `ElementoInspecao` e `TipoDefeito`; versão v3 (I1) |
| RF-12 | V1–V8 visíveis no antes/depois; contraste ≥ 4,5:1; axe sem violações |
| RF-13 | F1–F3 com testes |
| RF-14 | Gates: Vitest, lint, tsc, build, backend, E2E e axe |

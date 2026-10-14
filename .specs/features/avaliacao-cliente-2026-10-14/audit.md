# Avaliação do produto pelo ponto de vista do cliente

Data: 14/10/2026. Base de código: `2b38d52`, branch `codex/captura-guiada-fluida`.
Status: auditoria local e proposta de implementação; não é certificação de produção.

## Conclusão

O projeto já oferece uma jornada útil: cadastrar o imóvel, organizar cômodos,
capturar fotos, analisar incrementalmente, revisar os achados e exportar um PDF
formalizado no servidor. Não recomendo trocar a identidade visual, transformar
o roteiro em chat livre nem reconstruir o produto.

O problema principal é a coerência entre o que a pessoa vê e o que efetivamente
foi registrado. A captura mobile perde espaço para o checklist; respostas antigas
mudam quando o alvo muda; concluir respostas não significa cobrir o imóvel; e o
PDF ainda funciona melhor como resumo do que como documento rastreável de evidências.

Minha recomendação é corrigir esses pontos antes de adicionar mais funcionalidades.
O plano está em [tasks.md](tasks.md), com contratos em [spec.md](spec.md) e
[design.md](design.md). A evidência de execução está em [validation.md](validation.md).

## Método e limites

- Grafo atualizado por AST, depois navegação no app real, inspeção do código e testes.
- Stack local isolada, H2 e provider mock; nenhuma chamada paga de IA, OCI ou produção.
- Conta, endereços, manifestações e relatórios inteiramente sintéticos.
- As 18 rotas de página foram visitadas. Captura em 390×844, 360×640 e desktop
  1440×900; as demais páginas receberam inspeção mobile, não toda a matriz de dispositivos.
- Foram registrados 32 screenshots do app e renderizadas/inspecionadas as três páginas
  de um PDF real produzido pelo backend local.
- **V**: reprodução visual/ação local. **C**: leitura de código. **T**: teste executado.
  Um achado C não implica reprodução de todas as suas condições em navegador.
- Não foram concluídos exclusão definitiva, troca de senha pela UI, envio a terceiros,
  compartilhamento nativo, Google/SMTP reais, câmera física, teclado virtual de aparelho,
  teste presencial, Oracle ou comportamento de IA real. Não alego “todas as ações passaram”.

## O que está certo

1. Fluxo organizado por imóvel e cômodo; recuperação do andamento por status.
2. `roteiro-captura.ts` puro, catálogo tipado, dispensa persistida e distinção de
   fotos pendentes, suficientes e insuficientes na captura.
3. Upload e análise incremental separados; continuar não exige aguardar todo o imóvel.
4. Opções de manifestação controladas pela aplicação; confirmação humana antes
   da formalização; relatório armazenado e protegido pelo dono da vistoria.
5. Galeria, preparo de imagens, orientação EXIF, reanálise limitada e confirmação
   antes de remover/substituir fotos já existem. Devem ser preservados.
6. A identidade visual está coerente no mobile: cores, tipografia e passos reconhecíveis.
   A ajuda explica limitações elétricas/hidráulicas e a conta tem confirmação de exclusão.
7. Há suíte extensa de testes; os achados abaixo mostram lacunas sem invalidar essa base.

## Inventário das páginas e ações

| Página | Conferência desta execução | Ajuste/limitação principal |
| --- | --- | --- |
| `/login` | Formulário, links e login por senha sintética (V); testes (T) | Google real não usado; mensagens e exibição de senha podem melhorar |
| `/register` | Layout e campos (V); cadastro local por API | Submissão pela UI não repetida |
| `/recuperar-senha` | Formulário e navegação (V); código/testes de recuperação | SMTP externo não usado |
| `/reset-password` | Entrada sem token (V), implementação (C) | Exibe formulário utilizável mesmo com link incompleto |
| `/onboarding` | Três etapas e avanço (V) | Ajustar promessas de diagnóstico à natureza assistida |
| `/` | Cartões, abas e navegação (V); classificação/paginação (C) | Totais de agendadas dependem da primeira página carregada |
| `/imovel/novo` | Formulário (V); criação sintética pela API | Distinguir agendamento de entrega efetiva |
| `/imovel/[id]/plano` | Lista, sugestões, edição e ações disponíveis (V/C) | Muitos chips e texto; mudanças não salvas precisam proteção |
| `/imovel/[id]/ambientes` | Progresso, abrir captura e aviso de câmera (V) | Foto enviada não é cômodo adequadamente documentado |
| `/imovel/[id]/captura/[ambienteId]` | Upload geral/detalhe, análise, pular, dispensar e desfazer dispensa (V); regras (C/T) | Checklist domina tela; mensagens históricas mutáveis |
| `/imovel/[id]/gerando` | Acesso em rascunho com fotos analisadas (V); polling/retry (C/T) | Fica em “Checklist quase pronto” sem ação de saída |
| `/imovel/[id]/checklist` | Revisão parcial, cômodo sem foto e aviso (V) | “Tudo conferido” contradiz pendências de cobertura |
| `/imovel/[id]/verificacao` | Foto, contexto, enviar, desfazer, não avaliar, confirmar e conclusão (V) | Pergunta livre do provider; contexto sem cancelar; foto sem zoom |
| `/imovel/[id]/relatorio` | Relatório formalizado, prazo, código e iniciar compartilhamento (V); PDF via API (V/T) | Não confundir preparar compartilhamento com enviar à construtora |
| `/relatorios` | Lista e cartão (V); paginação (C/T) | Busca e filtros úteis após corrigir confiança/cobertura |
| `/perfil` | Identidade, editar nome e cancelar; senha/exclusão apenas abrir/cancelar (V) | E-mail longo comprime nome; operações destrutivas não executadas |
| `/ajuda` | Conteúdo e tutorial (V/C) | Botão do tutorial transborda horizontalmente no mobile |
| `/privacidade` | Documento público completo na árvore acessível (V/C) | Rascunho; compromissos operacionais precisam comprovação e revisão |

Todos os botões/links e handlers das páginas acima foram considerados na inspeção;
a coluna de conferência delimita quais ações realmente foram executadas.

## Achados prioritários

P1 = compromete tarefa principal ou confiança. P2 = atrito/recoverabilidade.
P3 = incremento útil, sem urgência. Não há P0 demonstrado nesta auditoria.

### A01 — P1 — Checklist fixo consome a conversa mobile (V/C)

Em 390×844, seis itens ocupam **442 px** e a conversa inicial apenas **174 px**.
Em 360×640, a conversa mede **46 px**, sobrepõe o rodapé e o conteúdo total chega
a 670 px. Depois das análises, a conversa em 390×844 chegou a 131 px.
O CSS põe cada item em uma linha no mobile, e a barra fica fora da área rolável.
Uma altura fixa na tela resolveu a rolagem, mas não o orçamento vertical.

Evidência: [captura inicial](evidencias/14-captura-inicial.jpg),
[360×640](evidencias/16-captura-360x640.jpg),
[desktop](evidencias/28-captura-desktop.jpg).

Correção: resumo compacto com alvo/progresso e botão “Ver checklist”; lista completa
em painel acessível com rolagem própria. Não esconder as pendências nem reduzir toque.

### A02 — P1 — Resposta antiga é reescrita pelo alvo atual (V/C)

A resposta da foto 2 dizia “Próximo: janela”. Ao selecionar porta, a **mesma resposta**
passou a dizer “Próximo: porta”. `CapturaScreen` entrega o `proximoAlvo` global atual
a todas as chamadas de `respostaDaFoto` durante cada render.
Um histórico que muda parece instável e deixa de explicar a sequência real.

Evidência: árvores acessíveis desta execução e
[antes](evidencias/26-captura-resposta.jpg)/[depois](evidencias/27-captura-alvo-alterado.jpg).
Código: `CapturaScreen.tsx:654`.
Correção: relato factual imutável por resultado/foto; próximo passo apenas na mensagem
viva do roteiro. Evitar inventar um transcript persistido que o backend ainda não possui.

### A03 — P1 — Estados de análise, registro e aprovação se confundem (C/V)

`proximoAlvo` pula itens em análise. Se não existir pendente, a resposta pode afirmar
“O checklist está coberto” embora haja análises ainda em andamento.
O alvo de uma foto suficiente conta como cobertura mesmo sem reconhecimento visual,
conforme a decisão vigente. Isso é **registro dirigido**, não confirmação do estado do item.

Correção: linguagem distinta para foto registrada, item em análise, evidência suficiente
e achado confirmado pela pessoa. Preservar a regra vigente de alvo; qualquer endurecimento
da regra deve ser uma decisão posterior explícita, não alteração silenciosa.

### A04 — P1 — “Tudo conferido” não significa vistoria completa (V/C)

A vistoria 3 mostrou “Tudo conferido” e “Finalizar vistoria” com “Cozinha sem fotos”
e manifestação “Não consigo avaliar agora”. O aviso amarelo existe, mas o hero verde
domina a interpretação. `ChecklistScreen` conta respostas dos achados, não cobertura.

Evidência: [fechamento parcial](evidencias/21-checklist-parcial.jpg).
Correção: “Respostas registradas”, resumo explícito de lacunas e revisão final antes
de formalizar. Continuar permitindo vistoria parcial de forma consciente e identificada.

### A05 — P1 — Verificação ainda usa instrução livre da IA (C)

`VerificacaoScreen.tsx:105` prioriza `perguntaVerificacao`, depois `mensagemGuiada` e
descrição do provider como pergunta. As opções são locais, mas a instrução não é.
Isso contraria AD-014 e pode produzir pergunta não verificável ou inadequada.

Correção: pergunta local por categoria; descrição gerada identificada como observação,
nunca como comando. Teste com provider adversarial sem chamada externa.

### A06 — P1 — A decisão pode ser habilitada antes da foto carregar (C)

`loadPhoto` marca `ready` quando recebe URL; o `<img>` não valida sucesso de decodificação
com `onLoad/onError`. Receber URL não prova que a pessoa conseguiu ver a evidência.

Correção: estados URL/carregando pixels/pronta/falhou, retry e decisão bloqueada até
carregar; oferecer foto integral, zoom e outras fotos do apontamento consolidado.

### A07 — P1 — PDF tem quebra órfã e fraca rastreabilidade (V/C/T)

PDF sintético: dois cômodos, oito fotos, quatro apontamentos, três páginas A4.
A **terceira página contém apenas o aviso final**. A segunda continua Sala sem repetir
o cabeçalho do cômodo. Faltam paginação e identificação repetida do relatório.
Não há atlas completo das oito fotos: o documento usa imagens representativas recortadas.

Evidência: [página 1](evidencias/pdf-pagina-1.jpg),
[página 2](evidencias/pdf-pagina-2.jpg), [página 3](evidencias/pdf-pagina-3.jpg).
Correção: layout paginado testável, cabeçalho/rodapé, referências F01/A01 e fotos
integrais em anexo. Recorte marcado pode ser adicional, não substituir o contexto.

### A08 — P1 — Prazo calculado não tem data de entrega confirmada (V/C)

O relatório sintético mostrou “até 12/01/2027” sem cadastrar entrega efetiva.
`prazos.ts` usa `dataVistoria || dataConclusao`; a primeira também serve ao agendamento.
O software não conhece, por esses dados, a data real relevante para aquele prazo.
O CDC menciona entrega efetiva/término do serviço, não formalização do app.
[Fonte primária: CDC, art. 26](https://www2.camara.leg.br/legin/fed/lei/1990/lei-8078-11-setembro-1990-365086-normaatualizada-pl.html).

Correção imediata: retirar datas personalizadas sem base confirmada. Incremento posterior:
campo próprio opcional de entrega efetiva, com referência informativa, sem afirmar
extinção automática de direitos. Orientação jurídica depende do caso e de profissional.

### A09 — P2 — Contexto de revisão não oferece cancelar (V/C)

“Outra observação” troca as opções por textarea/Enviar. Não há cancelar no próprio
passo; voltar sai da tela. “Desfazer” significa rever e sobrescrever, não apagar no
servidor imediatamente. Uma recarga antes da nova resposta conserva a decisão antiga.

Evidência: [contexto](evidencias/20-verificacao-contexto.jpg).
Correção: cancelar preservando a decisão; nome “Rever última resposta”; revisão
direta por ID antes de formalizar, com histórico reconstruído de decisões persistidas.

### A10 — P2 — Análise em estado incompatível parece processamento infinito (V/C)

Entrar em `/imovel/1/gerando` com rascunho e duas fotos concluídas exibe 100%,
“Checklist quase pronto”, sem saída. Polling não faz submit nem redireciona rascunho.
É entrada por URL/restauração, não reprodução da navegação feliz normal.
Evidência: [gerando em rascunho](evidencias/25-gerando-rascunho.jpg).
Correção: guard de jornada por estado e retorno sempre disponível; não submeter por GET.

### A11 — P2 — Erros de leitura têm saídas inconsistentes (C)

Algumas telas têm retry; outras (`ChecklistScreen`, `AmbientesScreen`,
`RelatorioScreen`) substituem tudo por `AsyncState` sem retorno/tentar novamente.
Correção: padrão local consistente para carregamento, 401, 403/404, offline e retry,
preservando endereço/cômodo/fotos já enviados. Não repetir escrita após timeout cegamente.

### A12 — P2 — Mobile precisa de hierarquia e acessibilidade mais consistentes (V/C)

No perfil, e-mail longo comprime nome e ação de editar. Na ajuda o botão do tutorial
passa de 390 para ~420 px dentro do conteúdo rolável. CSS das ações de foto permite
34 px de altura. A captura anuncia instrução viva; a verificação usa `aria-live` na
conversa inteira, podendo reler histórico. O menu de foto não implementa navegação
completa por setas/foco típica de `role=menu`.

Evidência: [perfil](evidencias/18-perfil.jpg), [ajuda](evidencias/24-ajuda.jpg),
[rodapé transbordando](evidencias/31-ajuda-rodape.jpg).
Correção: reflow, controles ≥44 px, foco/restauração/Escape, live region só de evento
mais recente e largura de leitura confortável no desktop. Leitor de tela real não usado.

### A13 — P2 — Reset sem token deixa pessoa preencher formulário inútil (V/C)

Entrada direta mostra “Defina uma nova senha” e Salvar; só após tentar a API explicaria
link inválido. Evidência: [reset sem token](evidencias/04-reset-invalido.jpg).
Correção: estado inválido antecipado com “Solicitar novo link”; sem expor token na URL,
logs ou analytics; manter tokens no fragmento como o fluxo existente.

### A14 — P1 antes de publicação — Privacidade pública é rascunho (V/C)

O documento avisa rascunho, chama o produto de laudo/relatório técnico e promete
exclusão imediata/definitiva, criptografia e política de treino do provider. Essas
afirmações não foram comprovadas por esta auditoria operacional. Há providers
configuráveis, mas o texto descreve somente OCI/Gemini.
Evidência: [política](evidencias/05-privacidade.jpg).
Correção: inventário factual de tratamento, contato/retencão/backups e revisão jurídica.
Não remover o aviso de rascunho para simular documento aprovado nem inventar garantias.

### A15 — P2 — “Enviar à construtora” prepara, não envia (C/V parcial)

O handler abre share nativo ou baixa PDF/copia mensagem. O app não possui entrega,
protocolo ou destinatário. No fallback afirma “mensagem copiada” mesmo se a API de
clipboard não existir. Há estados busy separados permitindo concorrência entre ações.
O share nativo ficou aguardando a integração do navegador nesta execução; isso é
limitação da validação, não prova de defeito no share do telefone.

Correção: “Preparar envio”, preview editável da mensagem, resultados honestos por ação,
controle único de exportação e nenhuma alegação de recebimento pelo destinatário.

### A16 — P2 — Agendadas e totais são calculados sobre página parcial (C)

`HomeScreen` classifica uma página de não formalizadas como ativa/agendada, subtrai
apenas agendadas já carregadas do total e ao carregar mais redefine o total pelo
tamanho carregado. A próxima vistoria pode não estar nessa página.
Correção: filtros/contagens no backend ou números explicitamente de itens carregados;
preferir consulta paginada por grupo com próxima agendada ordenada no servidor.
Não reproduzido com mais de 50 vistorias nesta execução.

### A17 — P3 — Utilidades úteis, depois do essencial (C/proposta)

Busca no histórico por endereço/data; revisão de item específico; visão integral das
fotos; calendário com rótulo fiel ao agendamento e edição segura de dados são úteis.
Checklist de testes manuais elétrica/hidráulica, acompanhamento de correções e fila
offline durável são incrementos maiores: merecem specs próprias, não entrar como
refatoração incidental. Não adicionar notificações, novo LLM ou cobrança agora.

### A18 — P2 técnico — Gate tem encerramento forçado de JVM (T)

Na suíte completa, Surefire registra que o fork não encerrou em 30 s após System.exit.
Os testes passaram, mas o encerramento foi forçado. Há callbacks/recovery assíncronos
durante o shutdown. Causa definitiva precisa diagnóstico específico; não atribuo a
uma thread sem prova. Registrar gate confiável/limpeza de tarefas no backlog técnico.

## Por que esses problemas importam

O cliente está no imóvel, normalmente com uma mão no celular. Ele precisa saber
o que fotografar, se a foto foi aceita, o que continua pendente e o que exatamente
vai no documento. Barras grandes, certeza excessiva e resultados sem referência
aumentam retrabalho e reduzem confiança mesmo com APIs funcionando.

## Como corrigir sem expandir indevidamente

1. Primeiro compactar captura e tornar conversa/estados fiéis (T01–T06).
2. Em seguida proteger revisão e fechamento, com parcialidade explícita (T07–T09).
3. Melhorar o PDF em dois passos: paginação; depois fotos/rastreabilidade (T10–T11).
4. Corrigir confiança e jornada: prazo, exportação, privacidade, erros (T12–T16).
5. Validar o conjunto e separar incrementos maiores (T17).

Não há exemplo de código corretivo aqui porque esta entrega é avaliação e plano.

## Checklist de cobertura da auditoria

- [x] Atualização AST e consultas do grafo.
- [x] Todas as 18 páginas visitadas e handlers principais inspecionados.
- [x] Jornada local com upload/análise/revisão e PDF sintético.
- [x] Screenshots mobile e captura desktop; PDF renderizado integralmente.
- [x] Testes frontend e backend; gate integrado registrado em validation.md.
- [ ] Dispositivos físicos, teclado virtual e leitores de tela reais.
- [ ] IA/Google/SMTP/Oracle reais, produção e envio externo.
- [ ] Todas as ações destrutivas e matriz exaustiva de rede/falhas.

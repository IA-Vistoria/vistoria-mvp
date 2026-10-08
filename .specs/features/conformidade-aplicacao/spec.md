# Conformidade funcional da aplicação

**Status:** Aprovado para implementação local pelo usuário em 2026-10-08, incluindo recuperação de senha.

## Problem Statement

O MVP apresenta falhas na configuração real e ainda não tem evidência contínua
de que a jornada completa funciona. Testes com serviços mockados e H2 não
comprovam o caminho frontend → nginx → filtros → aplicação → Oracle → fotos.
O usuário solicitou a validação de todas as funcionalidades e aprovou a execução
do planejamento completo, incluindo recuperação de senha.

## Goals

- Mapear 100% dos endpoints e das ações visíveis a cenários e evidências.
- Reproduzir falhas antes de corrigir e preservar testes válidos existentes.
- Provar a jornada com integração real e E2E isolados, além de testes unitários.
- Criar critérios verificáveis de release e separar validação local da real.

## Out of Scope

| Feature | Reason |
| --- | --- |
| Publicar ou alterar produção automaticamente | A aprovação do plano autoriza implementação e commits locais; publicação/deploy seguem aprovação própria. |
| Reescrever arquitetura, trocar cloud/banco ou atualizar frameworks em massa | Não há necessidade comprovada para a validação. |
| Implantar recursos estáticos de perfil, email à construtora e Object Storage automaticamente | Classificar contratos e decidir novas entregas antes de implementar; testes não devem tornar um placeholder em requisito silencioso. |
| Inferência paga e uso de conta Google real dentro do CI comum | Fluxos determinísticos usam somente dublês nas bordas externas; smoke real é separado e autorizado. |
| DAST/carga destrutiva em produção | Ambiente isolado é o alvo para testes de falha, concorrência e segurança. |
| Certificação ou garantia absoluta por cobertura percentual | Conclusão depende de cenários, evidências e limitações registradas. |
| Fluxo de engenharia/homologação profissional do legado | A jornada vigente do MVP é cliente → captura → análise IA → verificação → relatório; endpoints legados permanecem apenas por compatibilidade e não são critério de aprovação do produto. |

## Assumptions & Open Questions

| Assumption / decision | Chosen default | Rationale | Confirmed? |
| --- | --- | --- | --- |
| Escopo | Backend, frontend, contrato HTTP, banco, fotos, IA e deploy da jornada cliente; endpoints legados são classificados e mantidos fora do aceite do MVP | A jornada vigente não possui papel de engenheiro; o código legado continua isolado por compatibilidade. | Confirmado pelo usuário em 2026-10-08 |
| Estratégia de teste | Híbrida: unitários/slices rápidos, integração real em H2 e Oracle Free, E2E via nginx | Equilibra repetibilidade com comprovação de integração e dialeto. | Aprovado em 2026-10-08 |
| Recuperação de senha | Implementar a trilha T37–T41; fechar contrato técnico antes do código | Não há fluxo implementado; o usuário citou explicitamente esse caso. | Sim, “pode prosseguir com tudo” |
| Email à construtora e cartões de perfil | Auditar promessa/efeito, propor correção de mensagem ou feature separada | Código atual não fornece entrega externa nem ações nesses cartões. | Aprovado em 2026-10-08 |
| Fotos | Provar durabilidade local antes de substituir por Object Storage | A migração não deve ocultar risco de perda na implantação atual. | Aprovado em 2026-10-08 |
| Ambientes | Local/CI descartáveis; smoke real separado e restrito | Não usar Oracle ADMIN e dados dos usuários como fixtures de CI. | Sim, contrato backend |
| CI | Preferir runner de qualidade isolado do runner de produção; host GitHub se disponível no plano, ou self-hosted dedicado | O runner atual fica dentro da VM de produção. | Disponibilidade/custo a conferir em T6 |
| Critério quantitativo | 100% de endpoints e fluxos com classificação; zero P0/P1 abertos para release; limiar de cobertura de código só após baseline | Percentual arbitrário não prova o caminho correto. | Aprovado em 2026-10-08 |
| Dependências e ações externas | Playwright/módulo Oracle e commits locais aprovados; publicação/deploy separados | Aprovação explícita do plano em 2026-10-08. | Sim, pedido atual |

**Open questions:** none sem registro — as decisões pendentes estão explicitadas
como propostas e como bloqueios das tarefas correspondentes.

## User Stories

### P1: Conferir a aplicação com evidências

Como responsável pelo projeto, quero um diagnóstico reproduzível para saber
o que funciona, o que falha e o que ainda não existe.

**Acceptance Criteria:**

1. WHEN o inventário é atualizado THEN a matriz SHALL incluir as combinações método/rota da jornada MVP, com autenticação, cenários, teste e resultado ou lacuna explícita, e SHALL classificar endpoints legados fora do aceite. **QA-01**
2. WHEN a suíte baseline é executada THEN o relatório SHALL registrar commit, ambiente, comandos, quantidade aprovada/falha/ignorada e impedimentos sem tratar teste não executado como sucesso. **QA-02**
3. WHEN um bug é corrigido THEN a tarefa SHALL conter reprodução anterior, teste do resultado esperado e evidência de aprovação posterior sem enfraquecer/remover testes válidos. **QA-03**

### P1: Acesso confiável e isolamento entre clientes

Como cliente, quero entrar e acessar somente as minhas vistorias.

**Acceptance Criteria:**

1. WHEN a requisição vem de `https://vistoria-app.com` com configuração gerada pelo deploy THEN a API SHALL aceitar seu CORS e devolver o contrato da rota, incluindo `401 application/problem+json` para credencial inválida. **QA-04**
2. WHEN uma conta válida autentica por senha ou Google verificado THEN a integração SHALL devolver um JWT utilizável em uma rota protegida e dados que correspondem à conta persistida. **QA-05**
3. IF um cliente tenta acessar vistoria, foto, análise ou PDF de outro cliente THEN a API SHALL negar o acesso com `403` sem retornar conteúdo do recurso. **QA-06**
4. WHEN o cliente HTTP usa base relativa `/api` e recebe endpoint já prefixado por `/api/` THEN a requisição SHALL alcançar a API sem `TypeError: Invalid URL` e preservar Bearer/bytes do contrato. **QA-07**

### P1: Fotografar, analisar e concluir a vistoria

Como cliente, quero completar a vistoria preservando fotos e resultados.

**Acceptance Criteria:**

1. WHEN um upload válido é concluído THEN a integração SHALL persistir a relação correta entre vistoria, ambiente e imagem e permitir recuperar os mesmos bytes. **QA-08**
2. IF a gravação de banco falha após armazenamento THEN o fluxo SHALL compensar o arquivo ou registrar uma falha recuperável sem declarar upload concluído. **QA-09**
3. WHEN o container é recriado em ambiente isolado com configuração equivalente ao deploy THEN o sistema SHALL manter disponíveis as fotos gravadas antes da recriação. **QA-10**
4. WHEN a análise termina ou falha THEN o banco SHALL registrar respectivamente `REVISAO_PENDENTE` ou `FALHA_IA`, com observações ligadas às imagens e sem sucesso fictício. **QA-11**
5. WHEN o usuário manifesta uma decisão ou reabre a vistoria THEN a aplicação SHALL preservar as fotos e aplicar somente as alterações previstas no contrato: manifestações separadas da análise original na revisão; limpeza de análise/manifestações na reabertura para rascunho. **QA-12**
6. WHEN o relatório é formalizado e baixado THEN a integração SHALL provar a transição para `RELATORIO_DISPONIVEL` e um PDF legível com os achados, fotos e marcações esperados. **QA-13**

### P1: Comprovar o banco real e a jornada no navegador

**Acceptance Criteria:**

1. WHEN Flyway/JPA executam contra Oracle Free isolado THEN os testes SHALL validar migrations da configuração Oracle, mappings, constraints, CLOB, identidade, consultas e controle de versão sem usar H2 como prova de Oracle. **QA-14**
2. WHEN a suíte E2E executa THEN os testes SHALL percorrer cadastro/login, imóvel, roteiro, upload, análise, revisão, reabertura e PDF com frontend compilado, backend e proxy reais. **QA-15**
3. WHEN uma página ou ação visível é inventariada THEN o relatório SHALL classificá-la como implementada, falha reproduzida, ausente ou decisão pendente, abrangendo as 14 páginas atuais. **QA-16**

### P1: Impedir regressões no release

**Acceptance Criteria:**

1. IF algum gate obrigatório falha no commit que seria implantado THEN o pipeline SHALL bloquear seu deploy. **QA-17**
2. WHEN os testes automatizados comuns executam THEN a suíte SHALL usar dados/armazenamento descartáveis e zero chamadas reais de inferência, Google ou email. **QA-18**
3. WHEN o verificador independente encerra a validação THEN o relatório SHALL apresentar evidência por critério e detectar falhas injetadas de CORS, ownership, persistência e transição de estado em cópia temporária. **QA-19**
4. WHEN a release é avaliada THEN o relatório SHALL separar aprovação local/CI da validação real Oracle wallet, Google e OCI autorizada, com limitações e itens não executados. **QA-20**

### P1 condicional: Recuperar acesso por senha

**Acceptance Criteria:**

1. WHERE a entrega de recuperação for aprovada THEN uma subespecificação SHALL fixar endpoints, email/provider, expiração, uso único, política de JWT antigos, conta Google e limites de tentativa antes do código. **QA-21**
2. WHERE a recuperação estiver implementada THEN a jornada SHALL provar solicitação, recebimento em caixa de email de teste, uso único, rejeição por expiração e login com nova senha, sem enumerar contas nem aceitar a senha anterior. **QA-22**

## Edge Cases

- Autenticação: JSON inválido, DTO inválido, senha incorreta, JWT expirado, perfil inválido, Google sem config/email não verificado, conta repetida.
- Fotos: vazia, MIME/signature divergentes, 7 MiB e limite+1, ambiente alheio, arquivo ausente, falha storage/banco, repetição e concorrência.
- IA: timeout, throttling, JSON/schema inválido, saída sem imagem correspondente, submit concorrente, callback após rollback e restart com análise pendente.
- Jornada: reload, clique repetido, sessão expirando no upload/polling/PDF, navegação interrompida, teclado, viewport móvel, falta de câmera/permissão.
- Dados: criação e atualização em Oracle, versões concorrentes e leitura após commit.
- Deploy: variáveis ausentes, base de API relativa, wallet inválida, mismatch de commit, persistência de fotos.

Dimensões cobertas: validação, falha parcial, idempotência, autenticação,
concorrência, ciclo de vida, observabilidade, dependência externa e transições.
Limites de recuperação ficam na subespecificação condicional, sem inventar
uma política de produção nesta proposta.

## Requirement Traceability

| Requirement ID | Story | Phase | Status |
| --- | --- | --- | --- |
| QA-01 | Inventário | T2, T7–T31 | T2/T7–T12 concluídas localmente; T13–T19/T45/T46 e T20–T24 concluídas; T25/T26 classificados como legado fora do aceite do MVP; demais tarefas seguem por fase |
| QA-02 | Baseline | T1, T2 | T1/T2 concluídas |
| QA-03 | Correção com prova | Todas as correções | T3/T4/T5/T8/T12/T14/T15/T17/T19/T24/T45 com RED→GREEN; evidências nos registros de execução |
| QA-04 | CORS | T3, T12 | T3/T12 concluídas localmente; implantação real pendente |
| QA-05 | Acesso | T8–T11, T33 | T8–T11 concluídas localmente com app/banco/JWT reais; T33 pendente |
| QA-06 | Isolamento | T12, T16, T18, T19, T24, T42 | T12/T16/T18/T19/T24 perfil/owner e recursos específicos comprovados localmente; T42 pendente |
| QA-07 | Cliente HTTP | T4, T34 | T4 concluída; T34 pendente |
| QA-08 | Upload | T17, T18, T34 | T17/T18 HTTP/storage/JPA concluídas localmente; T34 pendente |
| QA-09 | Compensação | T17, T28 | T17 flush/rollback real comprovados; T28 pendente |
| QA-10 | Durabilidade | T5, T32 | T5 concluída localmente; T32 pendente |
| QA-11 | Análise | T19, T20, T28, T29, T35 | T19 análise individual/schema/association/falha e T20 submissão real comprovados localmente; gate integrado e T28/T29/T35 pendentes |
| QA-12 | Revisão/reabertura | T21, T23, T35 | T21/T23 concluídas localmente; T35 pendente |
| QA-13 | Relatório | T22, T24, T35 | T22/T24 concluídas localmente; T35 pendente |
| QA-14 | Oracle | T27 | Pending |
| QA-15 | E2E | T32–T35 | 54/54 execuções locais; UAT externa separada |
| QA-16 | UI/promessas | T36 | 14 rotas × 2 projetos locais; UAT de foco/leitor de tela pendente |
| QA-17 | CI/release | T6, T44 | T6 local concluída; bloqueio remoto/SHA pendente |
| QA-18 | Isolamento dos testes | T27–T35, T38–T41 | Pending |
| QA-19 | Verificação independente | T44 | Pending |
| QA-20 | Validação real separada | T43, T44 | Pending |
| QA-21 | Contrato de recuperação | T37 | Pending |
| QA-22 | Recuperação completa | T38–T41 | Pending |

## Success Criteria

- Todas as rotas/ações classificadas; nenhuma funcionalidade ausente marcada como testada.
- Cenários obrigatórios passam nas camadas correspondentes; testes não executados permanecem pendências.
- Nenhum P0/P1 confirmado aberto para release; P2 aceito somente com responsável e plano.
- CI aprova exatamente o commit implantado, com relatórios e traces acessíveis.
- Verificação independente aprovada; smoke real documentado quando autorizado.

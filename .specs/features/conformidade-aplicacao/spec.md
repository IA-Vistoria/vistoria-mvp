# Conformidade funcional da aplicação

**Status:** Implementação, remoção do legado e commit/push aprovados pelo usuário em 2026-10-08, incluindo recuperação de senha.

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
| Alterar dados de produção manualmente ou inferência paga em massa | Commit e push autorizados em 2026-10-08; a entrega continua sujeita aos gates e aos limites do smoke real. |
| Reescrever arquitetura, trocar cloud/banco ou atualizar frameworks em massa | Não há necessidade comprovada para a validação. |
| Implantar recursos estáticos de perfil, email à construtora e Object Storage automaticamente | Classificar contratos e decidir novas entregas antes de implementar; testes não devem tornar um placeholder em requisito silencioso. |
| Inferência paga e uso de conta Google real dentro do CI comum | Fluxos determinísticos usam somente dublês nas bordas externas; smoke real é separado e autorizado. |
| DAST/carga destrutiva em produção | Ambiente isolado é o alvo para testes de falha, concorrência e segurança. |
| Certificação ou garantia absoluta por cobertura percentual | Conclusão depende de cenários, evidências e limitações registradas. |
| Homologação profissional e novas features de engenharia | O usuário determinou a remoção do legado. A jornada vigente é cliente → captura → análise IA → verificação → relatório. |

## Assumptions & Open Questions

| Assumption / decision | Chosen default | Rationale | Confirmed? |
| --- | --- | --- | --- |
| Escopo | Backend, frontend, contrato HTTP, banco, fotos, IA e deploy da jornada cliente; remover engenharia do modelo ativo e arquivar dados antigos | A jornada vigente não possui papel de engenheiro; remoção explícita aprovada e dados antigos preservados por migration. | Confirmado pelo usuário em 2026-10-08 |
| Estratégia de teste | Híbrida: unitários/slices rápidos, integração real em H2 e Oracle Free, E2E via nginx | Equilibra repetibilidade com comprovação de integração e dialeto. | Aprovado em 2026-10-08 |
| Recuperação de senha | Implementar a trilha T37–T41; fechar contrato técnico antes do código | Não há fluxo implementado; o usuário citou explicitamente esse caso. | Sim, “pode prosseguir com tudo” |
| Email à construtora e cartões de perfil | Auditar promessa/efeito, propor correção de mensagem ou feature separada | Código atual não fornece entrega externa nem ações nesses cartões. | Aprovado em 2026-10-08 |
| Fotos | Provar durabilidade local antes de substituir por Object Storage | A migração não deve ocultar risco de perda na implantação atual. | Aprovado em 2026-10-08 |
| Ambientes | Local/CI descartáveis; smoke real separado e restrito | Não usar Oracle ADMIN e dados dos usuários como fixtures de CI. | Sim, contrato backend |
| CI | Preferir runner de qualidade isolado do runner de produção; host GitHub se disponível no plano, ou self-hosted dedicado | O runner atual fica dentro da VM de produção. | Disponibilidade/custo a conferir em T6 |
| Critério quantitativo | 100% de endpoints e fluxos com classificação; zero P0/P1 abertos para release; limiar de cobertura de código só após baseline | Percentual arbitrário não prova o caminho correto. | Aprovado em 2026-10-08 |
| Dependências e ações externas | Playwright/módulo Oracle, commits e push aprovados; CI deve aprovar o SHA publicado | Aprovação explícita do plano em 2026-10-08. | Sim, pedido atual |

**Open questions:** none sem registro — as decisões pendentes estão explicitadas
como propostas e como bloqueios das tarefas correspondentes.

## User Stories

### P1: Conferir a aplicação com evidências

Como responsável pelo projeto, quero um diagnóstico reproduzível para saber
o que funciona, o que falha e o que ainda não existe.

**Acceptance Criteria:**

1. WHEN o inventário é atualizado THEN a matriz SHALL incluir as combinações método/rota da jornada MVP, com autenticação, cenários, teste e resultado ou lacuna explícita, e SHALL classificar as rotas legadas removidas e os resultados reais da suíte. **QA-01**
2. WHEN a suíte baseline é executada THEN o relatório SHALL registrar commit, ambiente, comandos, quantidade aprovada/falha/ignorada e impedimentos sem tratar teste não executado como sucesso. **QA-02**
3. WHEN um bug é corrigido THEN a tarefa SHALL conter reprodução anterior, teste do resultado esperado e evidência de aprovação posterior sem enfraquecer/remover testes válidos. **QA-03**

### P1: Acesso confiável e isolamento entre clientes

Como cliente, quero entrar e acessar somente as minhas vistorias.

**Acceptance Criteria:**

1. WHEN a requisição vem de `https://vistoria-app.com` ou `https://www.vistoria-app.com` com configuração gerada pelo deploy THEN a API SHALL aceitar seu CORS e devolver o contrato da rota, incluindo `401 application/problem+json` para credencial inválida. **QA-04**
2. WHEN uma conta válida autentica pelo seu provider (senha local ou Google verificado) THEN a integração SHALL devolver um JWT utilizável em uma rota protegida e dados que correspondem à conta persistida. **QA-05**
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
3. WHEN uma página ou ação visível é inventariada THEN o relatório SHALL classificá-la como implementada, falha reproduzida, ausente ou decisão pendente, abrangendo as 16 páginas atuais, incluindo recuperação. **QA-16**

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

### P1: Retirar engenharia do modelo ativo

**Acceptance Criteria:**

1. WHEN o cliente se cadastra THEN a API SHALL aceitar nome, email e senha e criar somente `ROLE_CLIENTE`, mesmo se um payload antigo informar um perfil profissional. **QA-23**
2. WHEN o modelo ativo é consultado THEN o produto SHALL oferecer somente os cinco estados atuais de vistoria, sem fila, parecer, papel, CREA ou convite de engenheiro; `CONCLUIDA` de análise por imagem SHALL permanecer. **QA-24**
3. WHEN a migration V14 é aplicada sobre dados antigos THEN ela SHALL arquivar perfil/CREA/vínculo/parecer/status original, converter espera/devolução em `REVISAO_PENDENTE` e `CONCLUIDA` em `RELATORIO_DISPONIVEL`, remover colunas ativas legadas e preservar conta, dono, fotos e análise original; H2 e Oracle SHALL comprovar o upgrade. **QA-25**

### P1: Processar imagens e recuperação com limites explícitos

**Acceptance Criteria:**

1. WHEN uma imagem é enviada THEN o backend SHALL inspecionar metadados de JPEG/PNG/WebP e rejeitar dimensões inválidas, eixo acima de 10.000 ou produto acima de 25.000.000 pixels antes de decodificar ou gravar; IF imagem histórica excede o limite THEN o PDF SHALL omiti-la antes de decodificar, fechar o stream e continuar legível. **QA-26**
2. WHEN a solicitação de recuperação chega THEN a resposta SHALL independer de consulta de conta e entrega SMTP, usando a mesma fila limitada para todos os emails; saturação SHALL preservar a resposta neutra e SMTP SHALL executar fora da transação, invalidando token após falha; defaults SHALL exigir STARTTLS, autenticação, identidade do servidor e timeouts de 5 segundos. **QA-27**

### P1: Respeitar o provider e desativar a conta pública de demonstração

**Acceptance Criteria:**

1. WHEN uma identidade Google verificada tem email de conta LOCAL existente THEN a API SHALL responder `409 application/problem+json`, sem JWT e sem alterar conta, senha, provider ou dono; SHALL orientar acesso por senha/recuperação. Conta Google nova ou repetida SHALL continuar no contrato 200; providers SHALL não ser associados silenciosamente. **QA-28** _Substituído em 2026-10-09 por AD-010 quando o e-mail é exatamente o mesmo: o login Google assume a conta, invalida a senha e revoga sessões (`.specs/features/vinculo-google-seguro/`)._
2. WHEN `APP_DEMO_MODE=false` em base com conta demo persistida THEN login por senha/demo e JWT anterior da conta demo SHALL receber `401`; cliente comum SHALL continuar funcionando e dados SHALL ser preservados. O endereço reservado de demo SHALL não criar uma conta local via cadastro público. **QA-29**
3. WHEN um reset de senha conclui THEN todos os links de recuperação emitidos antes desse reset para a mesma conta SHALL perder a capacidade de alterar a senha, mesmo dentro do TTL; links de outra conta SHALL permanecer independentes e uma solicitação posterior SHALL funcionar. Tokens legados sem versão de emissão SHALL ser invalidados durante o upgrade, preservando registros e conta. **QA-30**

### P1: Compilar e entregar a tipografia sem dependência externa

**Acceptance Criteria:**

1. WHEN a compilação de produção executa após instalar dependências THEN ela SHALL concluir com rede desativada, mantendo Next 16.3.8/Turbopack, Inter original com licença OFL, variável `--font-inter`, pesos 400/500/600/700/800 e `display: swap`; WHEN páginas são abertas no desktop ou móvel THEN elas SHALL usar a fonte Inter carregada do mesmo domínio em WOFF2 válido, preservar `lang=pt-BR` e o eixo óptico original 14, sem substituição por fonte do sistema ou redesenho. **QA-31**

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
| QA-01 | Inventário | T2, T7–T31 | Inventário atual20rotas/16páginas com assertions e lacunas explícitas; legado removido. inventario.md |
| QA-02 | Baseline | T1, T2 | Baseline e gates históricos preservados; execução atualquality4/backend625/624+1skip. |
| QA-03 | Correção com prova | Todas as correções | RED→GREEN nas correções, incluindoT55links/T57Clocknano,T58fixtureUIDLinux eT59seletoresalertasNext. T63 certificados e T64 WWW também seguem RED→GREEN. T56diagnóstico inconclusivo preservado, sem atribuir correção. |
| QA-04 | CORS | T3, T12, T64 | Defaults com apex e WWW; integração HTTP nas duas origens e terceiro rejeitado. Smoke da nova correção após deploy pendente. |
| QA-05 | Acesso | T8–T11, T33 | App/banco/JWT reais e browser5; Google externo controlado, conta realprod não atestada. |
| QA-06 | Isolamento | T12, T16, T18, T19, T24, T42 | Owner/recursos negados porHTTP; revisãosegurança parcialT42concluída com cincoP2/plano. |
| QA-07 | Cliente HTTP | T4, T34 | Bases absoluta e/api63testescada; browser5 compilado/proxy real. |
| QA-08 | Upload | T17, T18, T34 | HTTP/storage/JPA e browser5:bytes/associações/negativos. |
| QA-09 | Compensação | T17, T28 | Rollback/flush/compensação e AFTER_COMMIT8verificados. |
| QA-10 | Durabilidade | T5, T32 | Recreate/mount uploads emDockerisolado, infra33. |
| QA-11 | Análise | T19, T20, T28, T29, T35 | H2/aftercommit/OCItransportcontrolado; browser5sucesso+falhaIA. |
| QA-12 | Revisão/reabertura | T21, T23, T35 | Revisão/reabertura e browser5verdes; T56ocorrência409anterior causa inconclusiva em acompanhamento. |
| QA-13 | Relatório | T22, T24, T35 | Formalização/PDF/concorrência eClocknanoT57 RED→GREEN local; CI2backend625 passou; PR11 e qualidade da main9e27aed aprovadas; novo CI das correções Google/WWW pendente. |
| QA-14 | Oracle | T27 | Oracle3:17 ITs aprovados, V14/V15 e novo contrato de timestamp HTTP/JPA real. |
| QA-15 | E2E | T32–T35 | Browser5últimogate62/62:54comum+2falhaIA+6Google, sem substituir UAT externa. |
| QA-16 | UI/promessas | T36 | 16páginas classificadas; cartões/recursos ausentes sinalizados. Foco/leitor/câmera físicos não atestados. |
| QA-17 | CI/release | T6, T44 | BarreiraSHA/checkout/readiness com33infra; CI1falhouTimestamp/CI2fixtureUID e bloquearam; T58infra33Ubuntu e17OracleCI4 passaram; CI4browser52/1fail/1flaky bloqueou. T59local62GREEN; PR11CI37768230180 e main37769744159 passaram com62browser/0flaky. Novo CI Google/WWW obrigatório. |
| QA-18 | Isolamento dos testes | T27–T35, T38–T41 | H2/Oracle/dados/volumes descartáveis; dublês somente nas bordas externas; nenhuminferênciapaga. |
| QA-19 | Verificação independente | T44 | T60fresh bbcfe98 PASSlocal:30QA,gatepróprio625/63cada/33,sensor5/5mortos,387fontespreservadas;validate_state exit0. |
| QA-20 | Validação real separada | T43, T44 | RunbookT43 e evidências separamlocal/CI/prod; smokes externospodem permanecer pendentes. |
| QA-21 | Contrato de recuperação | T37 | Subspec aprovada, endpoints/TTL/hash/proxy/SMTP/limites definidos antes da implementação. |
| QA-22 | Recuperação completa | T38–T41 | HTTP/JPA/JWT/caixalocal e browser5recuperação; SMTPprod desativado atéconfigurar. |
| QA-23 | Cadastro cliente único | T47 | T47cadastro clienteúnico, payloadlegado não concede papel. |
| QA-24 | Modelo vigente sem engenharia | T47 | T47modeloativo cincoestados/semengenharia; análiseCONCLUIDApreservada. |
| QA-25 | Upgrade legado sem perda | T47 | T47V14arquivae converte preservandoconta/dono/fotos/IA; H2/Oracleverdes. |
| QA-26 | Dimensões e decodificação | T49 | T49metadados antesdecode/store ePDFomissãohistorical; gatequality4. |
| QA-27 | Recuperação assíncrona e SMTP | T50 | T50mesmafila anteslookup/SMTPforaTX/resposta/timeouts/TLS, gatequality4. |
| QA-28 | Providers sem associação silenciosa | T51 | T51LOCAL×Google409semJWT/mutação; browser5Googleincluiconflito. |
| QA-29 | Demo desligada com base persistente | T52 | T52demopersistido401quandooff/dadospreservados/clientefunciona; quality4. |
| QA-30 | Revogação de links anteriores | T55 | T55linksirmãos/corrida/novolink/outrocliente/V15preservação, H2/Oracle2verdes. |
| QA-31 | Tipografia e compilação sem rede | T72, T73 | T72 local: Docker frio com RUN sem rede, fonte real no navegador, 15 amostras DOM sem diferença e 64browser/0flaky. T73 independente PASS local: 65front por base,53infra,64browser/0flaky,5sensores mortos/5controles PASS. CI/main/deploy pendentes; execucao-fontes.md. |

## Success Criteria

- Todas as rotas/ações classificadas; nenhuma funcionalidade ausente marcada como testada.
- Cenários obrigatórios passam nas camadas correspondentes; testes não executados permanecem pendências.
- Nenhum P0/P1 confirmado aberto para release; P2 aceito somente com responsável e plano.
- CI aprova exatamente o commit implantado, com relatórios e traces acessíveis.
- Verificação independente aprovada; smoke real documentado quando autorizado.

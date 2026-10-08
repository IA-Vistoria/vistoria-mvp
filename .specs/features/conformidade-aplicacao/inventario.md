# Inventário e evidências de conformidade

Data: 2026-10-08. Matriz vigente conferida no checkout principal: **20 rotas**
(6 autenticação/recuperação, 12 vistoria, 1 config e 1 health IA condicional) e
**16 páginas** `page.tsx`. EP18/EP19 são rotas removidas, fora dessa contagem.
As seções HISTÓRICAS ao final conservam os resultados das versões anteriores;
não descrevem o comportamento vigente nem substituem os gates atuais.

## Última validação local após a correção de precisão

Em 2026-10-08, quality4 passou: backend625 (624 aprovados,1skip histórico),
frontend63 por base absoluta e /api, infra33, lint/tipos/build. Browser5 passou
62/62:54 jornada comum,2 falha IA e6 Google controlado, desktop/mobile.
A ocorrência anterior browser4 é preservada abaixo e em
execucao-revisao-intermitente.md; causa inconclusiva, sem alegação de correção.
ClocknanoT57 reproduziu a divergência da primeira data do relatório versus
banco;25 testes focados passaram depois da normalização de microssegundos.
Oracle3 passou:625Surefire/624aprovados/1skip e17IT; inclui contrato HTTP/JPA/Clock de formalização em Oracle real.
T60fresh após bbcfe98:PASSlocal30QA/5mutantesmortos/gatepróprio625/63cada/33. CI4 passou gatecheckoutUbuntu e17Oracle, mas falhou por dois alertas em seletoresE2E;T59 local62/0flaky após selecionar alerta próprio. CI completo do HEAD final e deploy permanecem pendentes.

## Gates de suporte e falha histórica do browser

| Recorte | Evidência real | Resultado e limite |
| --- | --- | --- |
| Qualidade integrada após T55 | `bash scripts/check-quality.sh`; `/tmp/vistoria-final-quality-3.log`, exit 0 | **PASS local**: backend 624 total/623 aprovados/1 skip histórico PostgreSQL; frontend 63/63 em cada base absoluta e `/api`; infra 33/33; lint, tipos e build verdes; 16 páginas. |
| Oracle completo após T55/T54 | `/tmp/vistoria-final-oracle-2.log`, exit 0 | **PASS local**: 624 Surefire (623 aprovados/1 skip) + 16 Failsafe, 0 falhas/erros. Inclui V15/links irmãos, recuperação Oracle, V14, OracleCompatibility e HTTP health2/AFTER_COMMIT8. Oracle Free descartável; não é banco de produção. |
| Browser4 — HISTÓRICO com falha | `/tmp/vistoria-final-browser-4.log` | **FAIL**: 53/54 na jornada principal; mobile `e2e/relatorio.spec.ts:202` falhou no segundo envio de contexto; diagnóstico inicial informado pelo root: HTTP409 “vistoria já processada ou alterada por outra sessão”. Assertion `:216` esperava 2 manifestações, mas persistiu 1. Suítes separadas de falha IA e Google não rodaram. T56: causa inconclusiva em acompanhamento. Browser5 posterior passou62/62, sem atribuir correção. |
| Browser anterior — HISTÓRICO | `/tmp/vistoria-final-browser-3.log`, exit 0 | **PASS histórico, 62/62**: 54 jornada principal + 2 falha IA + 6 Google controlado, desktop/mobile Chromium. JWT/banco/storage reais e IA/GIS/validação Google externos controlados. Não é o último gate vigente nem comprova Google de produção. |
| Qualidade anterior — HISTÓRICO | `/tmp/vistoria-final-quality-2.log`, exit 0 | Backend621/620 aprovados/1skip; frontend63 cada base; infra33; lint/tipos/build16 páginas. Recorte antes de T55, superado por quality-3. |
| T54 e T55 focados — registros de suporte | `/tmp/vistoria-health-final-green.log`; `execucao-revogacao-links.md` | Health HTTP2 GREEN; T55 scratch15 Surefire +3 ITOracle/package GREEN antes da integração. Root aplicou T55 (versão emitida/V15); quality-3 e Oracle-2 revalidaram o conjunto. Contagens focadas não são somadas aos gates completos. |

Quality-3 e Oracle-2 ainda registraram encerramento forçado do fork Surefire
após 30 s de `System.exit(0)`, embora retornassem BUILD SUCCESS/exit0 e nenhum
teste habilitado falhasse. O evento não é omitido nem tratado como teste skip.
A consolidação final da release aguarda verificador, CI do HEAD e deploy.

## Matriz vigente dos 20 endpoints

Referências Java abaixo relativas a `_backend/src/test/java/br/com/vistoriapredial/`;
classes de vistoria ficam em `vistoria/web/`, classes de autenticação em
`usuario/web/`, salvo prefixo explícito. Cada referência aponta para assertion
atual, não apenas para nome de método. `Q3` é o gate quality-3; `B3 histórico` é o browser anterior; PASS local
significa que as assertions identificadas passaram, sem declarar cobertura
exaustiva de todo erro possível.

**A — segurança transversal vigente:** `config/security/AuthSecurityIntegrationTest.java:52`
exige 401 + `application/problem+json` + status=401; `:69`, `:77` e `:84`
exercitam JWT malformado, outra chave e expirado; `:96` e `:109` exigem 403 para
papel legado/desconhecido. O caminho medido é `/api/vistorias/minhas`.
`SecurityConfig.java:62` exige autenticação nas demais rotas e
`VistoriaController.java:58`/`:68`/`:120` e demais comandos exigem CLIENTE.
Onde a célula menciona A, ela identifica essa prova transversal, sem inventar
um negativo isolado da própria rota. Owner é comprovado no recurso indicado.

| ID / método e rota | Acesso / sucesso com assertion | Bordas e erros com assertion | Auth, ownership e efeitos | Resultado atual |
| --- | --- | --- | --- | --- |
| EP01 GET `/api/config` | Público; `config/PublicConfigIntegrationTest.java:24` → 200; `:25` demoMode=false, `:26` clientId público | `usuario/web/GoogleUnconfiguredIntegrationTest.java:24` → clientId vazio; `config/demo/DemoIntegrationTest.java:55` → demoMode=true; `config/PublicConfigIntegrationTest.java:29` → exatamente 2 campos e `:30` sem jwtSecret | Requisição sem JWT aceita; ownership não se aplica. `PasswordRecoveryUnavailableContextTest.java:29` → config continua 200 sem SMTP | **PASS local Q3; B3 histórico** (`e2e/smoke.spec.ts:6`, status=200) |
| EP02 POST `/api/auth/register` | Público; `RegisterIntegrationTest.java:51` → 201, `:53` ROLE_CLIENTE; `:63` hash `$2` diferente da senha e `:64` BCrypt corresponde | `:72` JSON400; `:78` DTO422/pointer `#/senha`; `:86` duplicado409; `:120` corrida=1 criação201 e `:121`=5 conflitos409 | `:59` ID persistido=usuarioId e `:66` JWT consulta próprias vistorias200; `:97` payload de perfil legado continua CLIENTE. `config/demo/DemoDisabledPersistentIntegrationTest.java:137` endereço reservado409/sem token; `:139` count constante | **PASS local Q3; B3 histórico** (`e2e/auth.spec.ts:31`, onboarding) |
| EP03 POST `/api/auth/login` | Público; `LoginIntegrationTest.java:44` → 200, `:45` ID da conta; `:52` JWT GET minhas200/content vazio | `:59` senha errada401/sem token; `:66` ausente401; `:74` GOOGLE sem senha401; `:82` DTO422; `:90` JSON400. `config/demo/DemoDisabledPersistentIntegrationTest.java:108` demo persistido desligado401 | `LoginIntegrationTest.java:53` hash preservado; identidade do JWT corresponde à conta. `config/demo/DemoDisabledPersistentIntegrationTest.java:127` cliente comum login200 e `:130` GET200 | **PASS local Q3; B3 histórico** (`e2e/auth.spec.ts:42`, home; `:51`, alerta de erro) |
| EP04 POST `/api/auth/google` | Público; `GoogleLoginIntegrationTest.java:69` nova conta200/criadoAgora=true; `:101` repetida200/criadoAgora=false e `:103` mesmo ID; `:104` uma conta | `:111` colisão LOCAL409 RFC9457/`:114` sem JWT; `:117` hash e `:120` provider LOCAL preservados. `:195` não verificado401; `:205` inválido401; `:213` DTO422; `:220` JSON400; `GoogleUnconfiguredIntegrationTest.java:26` sem config401 | `GoogleLoginIntegrationTest.java:93` JWT lê imóvel próprio200; `:94` owner=usuário; `:157` sem sessão401 e `:160` id_token externo não autentica recurso. Fronteiras associadas: demo desligado/JWT401 em EP05; recuperação async202/SMTP503 em EP21; irmãos T55 integrado GREEN Q3/Oracle-2 em EP22; browser-4 falhou antes da suíte Google | **PASS local Q3; B3 histórico**: `e2e/auth-google.spec.ts:22` protegida200, `:27` mesmo ID; `:55` LOCAL409/`:57` sem token/`:62` sessão null. GIS e porta Google são doubles externos; Google real permanece fora desta prova |
| EP05 POST `/api/auth/demo-login` | Público condicionado à flag; `config/demo/DemoIntegrationTest.java:59` → 200, `:62` CLIENTE, `:67` JWT acessa exemplo200 | `:105` flagtrue sem conta401/sem token; `config/demo/DemoDisabledPersistentIntegrationTest.java:112` flagfalse com conta persistida401; `:118` JWT anterior GET listagem/leitura401 sem dados | Mesmo teste `:97` email/hash preservados, `:99` authVersion=0, `:101` vistoria EM_RASCUNHO, `:102` imagem retida e `:103` bytes iguais; `DemoIntegrationTest.java:92` seeder repetido não duplica conta e `:95` duas fotos | **PASS local Q3**; B3 não contém cenário específico de botão/login demo; os dois casos adicionais são falha IA, não demo-off |
| EP06 POST `/api/vistorias` | Cliente; `CriacaoVistoriaIntegrationTest.java:39` leitura posterior200; `:33` EM_RASCUNHO, `:34` versão0, `:47` dois ambientes | `:59` obrigatórios422/sem persistir; `:68` aninhado422/pointer ambiente; `:79` enum/JSON400 | `:28` clienteId=dono e `:30` owner no banco; `:87` sem JWT401/count constante. Criação HTTP201 comprovada por `e2e/captura.spec.ts:27` e helper `VistoriaIntegrationSupport.java:49` | **PASS local Q3; B3 histórico** (`e2e/captura.spec.ts:29`, três ambientes) |
| EP07 PUT `/api/vistorias/{id}/roteiro` | Cliente dono; `RoteiroVistoriaIntegrationTest.java:44` → 200; `:45` versão aumenta; `:50` nome atualizado e `:51` ordem0 | `:67` IDs duplicados/alheios/nome duplicado422; `:83` DTO422; `:101` remover ambiente com foto409; `:110` versão antiga409; `:118` fora de rascunho409 | `:125` outro dono403; `:35`/`:37` grafo e versão intactos em rejeição. Auth transversal A; não foi identificado caso isolado sem JWT neste aceite | **PASS local Q3; B3 histórico** (`e2e/captura.spec.ts:86`, avanço do plano para ambientes) |
| EP08 GET `/api/vistorias/minhas` | Cliente; `ListagemVistoriaIntegrationTest.java:39` → 200; `:41` total3/páginas2; `:42`/`:43` ordem de empate por ID; `:57` filtro total1 | `:64` vazia200/content=[]/defaults0,10; `:71` página além do fim vazia com total preservado; `:76` parâmetro inválido400; `PaginacaoLimiteIntegrationTest.java:20` size máximo clamp2000 | `ListagemVistoriaIntegrationTest.java:48` não inclui ID alheio, `:49` clienteId=dono; A comprova JWT401 e papel403 nessa própria rota | **PASS local Q3; B3 histórico** (`e2e/auth.spec.ts:101`, conta B vê lista vazia) |
| EP09 GET `/api/vistorias/{id}` | Cliente dono; `ConsultaVistoriaIntegrationTest.java:26` → 200; `:27` clienteId correto, `:29` foto, `:35` status persistido; `:73` todos estados MVP | `:44` ausente404 RFC9457; `:50` ID inconversível400; `:36` sem url interna e `:40` sem path/hash/token | `:55` sem JWT401 sem endereço; `:61` dono alheio403/sem ambientes; `:64` resposta não vaza dados; `:80` alheio negado em todos estados | **PASS local Q3; B3 histórico** (`e2e/auth.spec.ts:105` isolamento403/`:106` sem endereço privado) |
| EP10 GET `/api/vistorias/{id}/relatorio/pdf` | Cliente dono; `DownloadRelatorioIntegrationTest.java:52` → 200 application/pdf; `:53` attachment nome exato; `:56` PDF parsável/páginas>0; `:57` texto do relatório | `:88` foto indisponível preserva texto/figuras=[]; `:96` estados permitidos documentados; `vistoria/application/report/RelatorioPdfServiceTest.java:347` impede decode, `:351` figuras=[] e `:354` stream fechado para imagem acima do teto | `DownloadRelatorioIntegrationTest.java:116` alheio403/sem endereço; `:118` ausente404; `:119` sem JWT401 e `:120` JWT inválido401; `:63` PDF sem path interno | **PASS local Q3; B3 histórico** (`e2e/relatorio.spec.ts:172`200/`:173`PDF/`:174` `%PDF-`/`:175` bytes>1000) |
| EP11 POST `/api/vistorias/{id}/imagens` | Cliente dono; `UploadVistoriaIntegrationTest.java:41` HTTP real200 JPEG/PNG/WebP; `:44` ambiente correto, `:46` DETALHE; `:56` storage bytes exatos | `:84` exatamente7MiB200; `:107` limite+1/MIME/signature/ambiente/categoria422 sem efeitos; `:75` dimensões/metadados inválidos400 e `:77` mensagem25MP; `:231` falha flush500 compensada; `:249` rollback real não deixa arquivo | `:121` outro dono403/estado409/ausente404; `:122` DB e `:123` arquivos constantes. Auth A; negativo401 isolado de upload não identificado. `:200` segundo upload preserva JSON da análise anterior | **PASS local Q3; B3 histórico** (`e2e/captura.spec.ts:39` upload200/`:46` bytes iguais/`:55` repetição cria quarta imagem) |
| EP12 POST `/api/vistorias/{id}/submeter` | Cliente dono; `SubmissaoVistoriaIntegrationTest.java:18` → 202/AGUARDANDO_IA; `:21` IA observa estado já commitado; `:25` IDs exatos das fotos analisadas | `:31` completa sem ambiente422; `:33` opt-in parcial202; `:44` nenhuma foto422; `:50` repetição202 mesma versão; `:56` corrida202+409; `:63` rollback mantém rascunho/zero chamadasIA | `:72` outro dono403, `:73` ausente404, `:74` sem JWT401; `:75` rascunho preservado | **PASS local Q3; B3 histórico** (`e2e/relatorio.spec.ts:80`422/`:83` parcial202/`:87` pendência visível; `:72` associação fotos) |
| EP13 PUT `/api/vistorias/{id}/revisao` | Cliente dono; `RevisaoVistoriaIntegrationTest.java:31` → 200; `:35` decisão/contexto exatos; `:33` análise original intacta; `:38` versão+1 | `:64` DTO/contexto>1000/decisão inválida422 ou índice/imagem ausente/alheia404; `:72` limite1000 aceito; `:80` rascunho409; `:86` corrida200+409 | `:77` outro dono403, `:78` ausente404, `:79` sem JWT401; `:66` erro preserva revisão/versão/status | **PASS local Q3; B3 histórico** (`e2e/relatorio.spec.ts:199` CONCORDO; `:218` CONTESTO/CONTEXTO_ADICIONAL; `:219` contextos exatos); **B4 mobile FAIL no segundo envio, :216 recebeu1/esperava2** |
| EP14 POST `/api/vistorias/{id}/relatorio` | Cliente dono; `FormalizacaoRelatorioIntegrationTest.java:22` → 200/RELATORIO_DISPONIVEL; `:24` data no intervalo; `:25` IA/revisão preservadas | `:33` repetição mesmo response/data; `:34` mesma versão; `:40` estado indevido409; `:53` concorrência200+409 | `:46` outro dono403, `:47` ausente404, `:48` sem JWT401; `:49` sem transição em rejeição. Efeito é formalização local, sem email/envio externo | **PASS local Q3; B3 histórico** (`e2e/relatorio.spec.ts:169` botão desabilitado/`:170` estado persistido; `:186` sessão inválida401) |
| EP15 POST `/api/vistorias/{id}/reabrir` | Cliente dono; `ReaberturaVistoriaIntegrationTest.java:27` → 200/EM_RASCUNHO; `:29` limpa IA/revisão/data; `:32` preserva imagem/path e `:36` bytes iguais | `:43` inelegível409, `:44` estado/versão/foto intactos; `:56` corrida200+409; `:71` reanálise gera documento novo | `:49` alheio403; `:50` ausente404 e sem JWT401; `:52` rejeição preserva análise/versão | **PASS local Q3; B3 histórico** (`e2e/relatorio.spec.ts:152`rascunho/`:153`IA null/`:154` manifestações=[]/`:155` mesmos IDs) |
| EP16 GET `/api/vistorias/{vistoriaId}/imagens/{imagemId}/conteudo` | Cliente dono; `ConteudoFotoIntegrationTest.java:40` → 200; `:41` bytes iguais, `:42` MIME exato, `:43` tamanho exato, `:44` private/no-store | `:55` mismatch404; `:63` imagem/vistoria/arquivo ausente404; `:71` ID inválido400; `:76` path interno404; `:83` traversal persistido400 | `:49` alheio403 e `:50` não devolve bytes; `:67` sem JWT401; helper `:31` exige status exato e `:34` não vaza path/hash | **PASS local Q3; B3 histórico** (`e2e/captura.spec.ts:44`200/`:45`PNG/`:46` Buffer igual) |
| EP17 GET `/api/vistorias/{vistoriaId}/imagens/{imagemId}/analise` | Cliente dono; `AnaliseFotoIntegrationTest.java:54` → 200; `:56` PENDENTE/PROCESSANDO/FALHOU refletem DB; `:57` resumo null/`:58` achados=[]; `:84` CONCLUIDA/`:90` descrição exata | `:119` saída inválida/falha → FALHOU e `:120` JSON null; `:139` resultado corrompido500 sem achados; `:171` mismatch/ausentes404, ID400 ou sem JWT401 | `:156` outro dono403/`:157` sem achados; `:149` resumo associado à segunda foto e `:150` diferente da primeira; `:103` sem storagePath | **PASS local Q3; B3 histórico** (`e2e/relatorio.spec.ts:72` IDs das fotos e `:73` achados reais da porta IA controlada) |
| EP20 GET `/api/health/ia` | Autenticado, bean condicional; `integration/oci/genai/config/OciGenAiHealthHttpIT.java:41` → 200, `:42` provider=oci, `:43` configured=true, `:44` externalCallPerformed=false | `config/ConfigEndpointSecurityTest.java:58` bean ausente com JWT válido404; unidade health no Q2 cobre configuração faltante, sem inferência externa | HTTPIT `:50` sem JWT401; `:54`/`:56` conta CLIENTE persistida/token real. Ownership não se aplica ao diagnóstico | **PASS Q3/Oracle-2**: HTTP focado T54 2/2, incluído entre os 16 IT; sem jornada UI |
| EP21 POST `/api/auth/password-recovery-requests` | Público, neutro; `PasswordRecoveryAcceptanceTest.java:91` → 202; `:94` link absoluto no fragmento; `:99` somente hash64 persistido | `:170`/`:172`/`:174` entrega falha/local/ausente/Google202/corpo vazio; `:185` link de entrega falha400; `:240` burst5×202+3×400; `PasswordRecoveryUnavailableContextTest.java:37` SMTPfalse503 RFC9457/`:39` status503 | Sem JWT requerido; não enumera conta. `PasswordRecoveryAcceptanceTest.java:277` responde202 antes de liberar SMTP; `:306` SMTP fora de transação, `:307` hash já commitado. T55 adiciona versão de emissão: `:347` versões0,0,1, GREEN focado e integrado Q3/Oracle-2 | **PASS local Q3/Oracle-2; B3 histórico** (`e2e/password-recovery.spec.ts:78`202/`:86` email local com link); **T55 integrado GREEN Q3/Oracle-2** |
| EP22 POST `/api/auth/password-resets` | Público por token secreto; `PasswordRecoveryAcceptanceTest.java:131` → 204, `:137` senha nova200 e `:142` JWT novo200 | `:113` TTL30min400, `:120` reuso400; `:258` corrida do mesmo token204+400; `:134` senha anterior401 e `:140` JWT anterior401 | Token associa somente a conta emissora. T55 `:328` resetB204, `:329` irmãoA400, `:341` outro cliente204, `:347` versões0,0,1, `:349` versão2; `:368` tokens distintos204+400 e `:374`/`:375` retries400. V15 invalida links legados sem apagar registros (`support/PasswordTokenMigrationContract.java:52`) | **PASS local Q3/Oracle-2; B3 histórico** (`e2e/password-recovery.spec.ts:24` volta login/`:29` senha antiga negada/`:34` nova home/`:61` reuso alerta); **T55 focado15+Oracle3 e integrado GREEN Q3/Oracle-2** |

Preflight real: `config/security/AuthSecurityIntegrationTest.java:141` → 200,
`:142` origem autorizada, `:143` Authorization/Content-Type e `:144` POST/PUT;
`:152` origem alheia403 sem allow-origin. T3/CORS e T49/storage/dimensões fazem
parte de Q3; smoke no domínio externo permanece pendente.

**Retirada definitiva EP18/EP19 (T47/AD-006):**
`ConsultaVistoriaIntegrationTest.java:99` exige GET `/api/vistorias/pendentes`
**400**, status400 e sem content (a palavra não converte para `{id}`).
`:91` exige POST `/api/vistorias/{id}/analisar` **404**; `:92` estado da vistoria
permanece EM_RASCUNHO. Ambos PASS local Q3. Fila, parecer, cadastro CREA/
convite e estados de engenheiro não são features disponíveis.

## Jornada vigente: 16 páginas e classificação

Referências browser relativas a `_frontend/`. `paginas.spec.ts` conserva um
nome histórico com “14”, mas as 16 páginas atuais são comprovadas pela descoberta
`page.tsx`/build e pelas jornadas de recuperação adicionadas. Navegabilidade
não transforma cartões estáticos em funcionalidades implementadas.

| Página | Classificação vigente | Assertion/evidência e resultado |
| --- | --- | --- |
| `/login` | Implementada: senha/demo/config e erros; aceite browser específico do demo não identificado | `e2e/auth.spec.ts:42` home no login; `:51` alerta sem sair login; `e2e/auth-google.spec.ts:58` conflito sem sessão; **PASS histórico B3** |
| `/register` | Implementada: somente cliente | `e2e/auth.spec.ts:31` onboarding após cadastro; `RegisterIntegrationTest.java:97` perfil=CLIENTE mesmo payload legado; **PASS Q3; B3 histórico** |
| `/onboarding` | Implementada: primeiro uso/pular | `e2e/paginas.spec.ts:24` + `:36` Pular visível; `e2e/auth.spec.ts:33` navega à home; **PASS histórico B3** |
| `/` | Implementada: jornada e imóveis do cliente | `e2e/auth.spec.ts:81`/`:83` sessão preservada no reload; `:101` conta B lista=[]; **PASS histórico B3** |
| `/imovel/novo` | Cadastro do imóvel/ambientes implementado; leitura automática memorial/planta **placeholder/sinalizado** | `e2e/captura.spec.ts:82` navega ao plano e `:90` endereço persistido; `src/features/vistoria/ImovelNovoScreen.tsx:126` opção de arquivo aria-disabled; **PASS histórico fluxo MVP B3**, sem afirmar leitor de planta implementado |
| `/imovel/[id]/plano` | Implementada: roteiro/tipos/ambientes | `e2e/captura.spec.ts:86` avança para ambientes; `RoteiroVistoriaIntegrationTest.java:50` rename persistido/`:51` ordem0; **PASS Q3; B3 histórico** |
| `/imovel/[id]/ambientes` | Implementada: progresso, revisita e reload | `e2e/captura.spec.ts:66`/`:68` URL preservada, `:69` Sala visível, `:71` sem overflow; **PASS histórico B3** |
| `/imovel/[id]/captura/[ambienteId]` | Implementada: upload/preview/categoria; câmera física pendente | `e2e/captura.spec.ts:94` captura, `:96` “1 foto enviada”, `:99` ambienteId correto e `:46` bytes iguais; **PASS histórico B3** pelo controle de arquivo; não prova câmera física |
| `/imovel/[id]/gerando` | Implementada: polling/estado/falha | `e2e/paginas.spec.ts:54` navega ao checklist quando pronto; `e2e/relatorio-falha.spec.ts:44` falha real da borda IA mostra “Não deu certo desta vez”; **PASS histórico B3** |
| `/imovel/[id]/checklist` | Implementada: achados e cobertura parcial | `e2e/paginas.spec.ts:57` checklist visível; `e2e/relatorio.spec.ts:87` “Cozinha ficou sem foto”; `:72` IDs associados às fotos; **PASS histórico B3** |
| `/imovel/[id]/verificacao` | Implementada: concordar/contestar/contexto e formalizar | `e2e/relatorio.spec.ts:199` CONCORDO persistido; `:218` CONTESTO/CONTEXTO_ADICIONAL; `:241` falha mantém verificação e `:242` não inventa sucesso; **PASS histórico B3; último B4 mobile FAIL no segundo envio (:216, 1 em vez de 2 manifestações)** |
| `/imovel/[id]/relatorio` | Implementada: PDF e formalização local | `e2e/relatorio.spec.ts:169` formalizado desabilitado, `:170` estado no DB, `:174` assinatura PDF; `src/features/vistoria/RelatorioScreen.tsx:82` mensagem disponível para baixar; **PASS histórico B3**. Email/envio à construtora não implementado |
| `/relatorios` | Implementada: listagem do cliente/estado vazio | `e2e/paginas.spec.ts:27` + `:36` “Nenhum relatório ainda” visível; **PASS histórico B3** no estado vazio; isolamento da listagem do dono no backend Q3 |
| `/perfil` | Nome/logout implementados; lembretes/garantia/ajuda **placeholder/sinalizado** | `e2e/paginas.spec.ts:26` + `:36` Perfil visível; `e2e/auth.spec.ts:118` login após logout e `:119` sessão null; `src/features/profile/ProfileScreen.tsx:10`/`:11`/`:12` dizem “Ainda não disponível”; **PASS histórico B3** para navegação/logout, sem funcionalidade desses cartões |
| `/recuperar-senha` | Implementada: solicitação neutra/email local de teste | `e2e/password-recovery.spec.ts:78` pedido202, `:86` link recebido no adapter local; **PASS histórico B3**; SMTP de produção exige configuração e fica fora dessa prova |
| `/reset-password` | Implementada: fragmento/reset/reuso/erros | `e2e/password-recovery.spec.ts:24` login após reset; `:45` inválido mantém URL, `:61` reuso mostra alerta; **PASS histórico B3**. Irmãos T55 GREEN Q3/Oracle-2; browser-4 falhou na jornada de revisão |

**Elementos sem funcionalidade:** cartões do perfil são estáticos e sinalizados,
sem lembretes, cálculo de garantia ou atendimento implementados. O antigo email
da construtora era um placeholder; o campo foi retirado da UI vigente, e envio
externo continua **ausente/placeholder histórico sinalizado**, não feature
entregue. Formalização só produz estado/documento local. Download e envio manual
pelo usuário são a jornada do MVP; onboarding diz “pronto para enviar”, não
promete entrega automática.

**Limites de aceite:** A rodada histórica B3 passou em Chromium desktop/mobile emulado; B4
falhou no cenário mobile de duas manifestações, com 53/54 aprovados; `e2e/mobile.spec.ts:10`
exige documento sem overflow. Câmera/permissões e mobile físico, navegação por
teclado/foco e leitor de tela assistidos, Google/OCI/SMTP reais, Actions do commit
publicado, deploy e smoke no domínio externo continuam pendentes quando exigidos
pela release. Gate build16 páginas não substitui essas provas. O worker apenas
atualiza este inventário; root consolida o aceite final com verificador e CI do HEAD. Browser5 posterior passou62/62; T56 continua acompanhamento inconclusivo.

## Registros históricos — versões e contagens anteriores

Referência de entrada: `origin/main` em `2e9229d539482ce4a54f4457805551d9b6df8815`.
Os achados e pendências abaixo pertencem ao momento de cada fase. “Pendente” ou
“não encontrado” em registro histórico não reabre resultado local vigente nem
comprova publicação externa. As matrizes vigentes acima prevalecem para o MVP.

### Baseline inicial verificada — HISTÓRICO

| Item | Resultado | Evidência |
| --- | --- | --- |
| Oracle em produção | Confirmado | Actions `37721652554`: conexão `T4CConnection`, Flyway com Oracle, schema 12, 13 migrations validadas. |
| Login pelo domínio público | Falha confirmada de CORS | Mesma execução: Google, cadastro e login retornam `403`; POST com `Origin: https://vistoria-app.com` reproduziu `Invalid CORS request`. Sem Origin, token inválido devolveu `401` RFC 9457. |
| Frontend, ambiente padrão | 43 testes aprovados, 9 arquivos | `_frontend`: `npm test -- --reporter=dot`, exit 0. |
| Frontend, lint | Aprovado | `_frontend`: `npm run lint`, exit 0. |
| Frontend, TypeScript | Aprovado | `_frontend`: `npx tsc --noEmit`, exit 0. |
| Frontend, build | Aprovado; 14 páginas compiladas | `_frontend`: `npm run build`, exit 0. Não comprova interação no navegador. |
| Frontend, suíte completa com `/api` | 42 testes aprovados, 1 falha | `NEXT_PUBLIC_API_URL=/api npm test -- --reporter=dot`, exit 1; mesma falha do helper de blob. |
| Cliente HTTP com `/api` | 1 falha, 5 aprovados | `NEXT_PUBLIC_API_URL=/api npm test -- src/lib/api.test.ts --reporter=dot`: `Invalid URL` em `api.ts:127`. |
| Backend | Não executado nesta etapa | Java 21 ausente; Docker instalado, daemon indisponível. |
| Arquivos Java com testes | 39; 338 anotações de métodos | Contagem estática de `@Test` e `@ParameterizedTest`, sem expandir parâmetros; não é contagem de testes executados. Inclui classe de contexto. |
| Rotas backend | 20 combinações método/rota | 4 autenticação, 14 vistoria, 1 config, 1 health IA condicional. |
| Páginas frontend | 14 | Arquivos `page.tsx` em `_frontend/src/app`. |
| E2E browser | Não encontrado | Sem Playwright/configuração/script E2E no frontend. |
| Qualidade no CI | Não encontrada nos workflows versionados | `.github/workflows` contém apenas deploy e debug de logs. |

Os testes do frontend na configuração padrão não provaram os caminhos
alcançados pela configuração relativa do deploy. A falha do helper HTTP não
é, por si, prova de que toda tela de fotos esteja quebrada: rastrear seus
chamadores integra a tarefa de correção.

### Achados e hipóteses priorizados na entrada — HISTÓRICO

| ID | Prioridade | Tipo | Evidência | Próxima prova |
| --- | --- | --- | --- | --- |
| B01 | P0 | Bug reproduzido | CORS rejeita origem real; `SecurityConfig.java:76`, `application.properties:39`, workflow sem `CORS_ALLOWED_ORIGINS` | Teste usando `.env` gerado; nova tentativa real após deploy autorizado. |
| B02 | P1 | Bug reproduzido em configuração de produção | `_frontend/src/lib/api.ts:127`; teste de blob falha com base `/api` | Testar base relativa, absoluta e endpoint já prefixado; rastrear usos na UI. |
| R01 | P0 até investigar | Risco de durabilidade | Compose Ansible `:37` monta wallet, não uploads; workflow `:116` recria containers; Dockerfile grava em `/app/uploads` | Ler configuração efetiva da VM e provar persistência por recriação em ambiente isolado. Não foi comprovada perda real de fotos. |
| G01 | P1 | Funcionalidade ausente | `AuthForm.tsx:204`: “Esqueci minha senha” em span, sem ação; nenhum endpoint de reset | Decidir a entrega de recuperação; especificar e testar antes de implementar. |
| G02 | P1 | Lacuna de comprovação | `VistoriaControllerTest.java:65` mocka service e repository; `AuthControllerTest.java:45` mocka service e JWT | Acrescentar fluxos HTTP com aplicação, banco e armazenamento reais. |
| G03 | P1 | Lacuna de dialeto | Teste Postgres desativado; sem equivalente Oracle automatizado | Flyway e JPA em Oracle Free isolado. |
| G04 | P1 | Lacuna de release | Deploy não executa testes; Dockerfile usa `-DskipTests` | Checks de PR e bloqueio de deploy no commit exato que será implantado. |
| G05 | P2 | Divergência entre mensagem e efeito | `RelatorioScreen.tsx:76` diz “enviado à construtora”; `VistoriaService.java:279` apenas altera status | Definir se o MVP formaliza localmente ou exige entrega externa; ajustar promessa ou planejar entrega. |
| G06 | P2 | Elementos sem funcionalidade | `ProfileScreen.tsx:8` e `:58`: lembretes, garantia e ajuda são cartões estáticos | Classificar cada item; implementar somente se entrar no escopo aprovado, caso contrário sinalizar corretamente. |
| G07 | P2 | Documentação desatualizada | README e deploy ainda afirmam H2, sem domínio/HTTPS e env mantido só por Ansible | Corrigir documentação ao consolidar evidências. |


### Baseline executada em T2 (2026-10-08) — HISTÓRICO

SHA de entrada: `c21a1dc` (código de produto inalterado desde `2e9229d`).
Java21.0.12.1/Maven3.9.16, Node24.21.0/npm11.19.0, Docker29.4.0.

| Comando | Resultado real | Exit |
| --- | --- | --- |
| `_backend/./mvnw test` | 348 registrados; 347 aprovados; 0 falhas/erros; 1 ignorado histórico PostgreSQL | 0 |
| `_frontend/npm test -- --reporter=dot` | 43 aprovados, 9 arquivos | 0 |
| `NEXT_PUBLIC_API_URL=/api npm test -- --reporter=dot` | 42 aprovados, 1 falha Invalid URL em api.test.ts, 9 arquivos | 1 |
| `npm run lint` | Aprovado | 0 |
| `npx tsc --noEmit` | Aprovado | 0 |
| `npm run build` | Compilado Next16.3.8, 14 páginas | 0 |

Os 20 cenários principais originais foram enumerados em EP01–EP20; EP18/19 foram retirados depois e EP21/22 adicionados; cada linha
contém cenário positivo e bordas. O gate diagnóstico está completo, com RED
conhecido no helper da base relativa registrado em B02/T4. Isso não aprova
a release. A suíte atual não comprova Oracle, E2E ou integrações externas
reais. Nenhum teste foi alterado, excluído ou desabilitado em T2. O único
ignorado é o teste PostgreSQL já desabilitado antes desta execução.

### Estado após fase 1 local — HISTÓRICO

T3 corrigiu a configuração CORS gerada, T4 corrigiu URL relativa e T5
comprovou/corrigiu persistência de fotos no deploy versionado. As três
correções **não foram implantadas na VM**. Backend atualizado:352
registrados/351 aprovados/1skip histórico. Frontend:51/51 nas duas bases,
lint/tipos/build aprovados. Infra:14/14. quality.yml está pronto localmente;
execução Actions e artefatos remotos aguardam publicação autorizada.

### Estado após fase 2 local — HISTÓRICO

T7–T12 comprovaram EP01–EP05 com app/Flyway/H2/JWT reais. Google foi
substituído somente na porta externa; sem configuração o adapter real nega
antes de acessar rede. Demo usa seeder e arquivos temporários reais.

| Contrato | Cenários comprovados | Evidência e resultado | Ainda pendente |
| --- | --- | --- | --- |
| EP01 | 200 sem JWT, flags, somente campos públicos; UI mantém login quando config falha | PublicConfigIntegrationTest:24–32, ConfigControllerTest, DemoIntegrationTest:55, GoogleUnconfiguredIntegrationTest:24; AuthForm.test.tsx:247–253. Aprovado | E2E T33 |
| EP02 | Persistência, BCrypt, JWT usável; 201/400/422/409; CREA/convite e corrida com 1 criação+5 conflitos | RegisterIntegrationTest:49–137; EmailConstraintErrorTest:22–34. Aprovado | Oracle T27 e E2E T33 |
| EP03 | Dados persistidos e JWT usável; senha errada/conta ausente/GOOGLE exclusivo 401; DTO422/JSON400; UI sem sessão fictícia | LoginIntegrationTest:43–91; AuthForm.test.tsx:266–269. Aprovado | E2E T33 |
| EP04 | Primeira conta, repetição mesmo ID, criadoAgora, local preservado, email não verificado/token inválido/sem config, JWT consulta recurso próprio | GoogleLoginIntegrationTest:52–131; GoogleUnconfiguredIntegrationTest:24–29. Aprovado | Transporte/criptografia T30; Google real autorizado; E2E T33 |
| EP05 | Flag ligada/desligada, 401 sem conta, botão, seeder idempotente sem duplicar fotos/arquivos; bundle sem senhas conhecidas | DemoIntegrationTest:55–97; DemoDisabledIntegrationTest:24–29; AuthForm.test.tsx:281–284; scan 23 bundles. Aprovado | E2E T33 |
| Segurança | JWT válido/ausente/malformado/assinatura diferente/expirado, perfil/dono403, RFC9457, POST/PUT preflight, headers, CORS externo negado, logs sem senha/JWTsecret | AuthSecurityIntegrationTest; ProtectedArea.test.tsx:97–102. Aprovado | Isolamento de foto/análise/PDF nas próximas tarefas |

Novos bugs corrigidos com RED→GREEN:

- Cadastro concorrente retornava500 para constraint de email conhecida. Handler
  traduz somente `uk_tb_usuario_email` para409; desconhecidas permanecem500.
- Expiração na área protegida perdia `motivo=sessao-expirada` por navegação
  concorrente entre efeito e handler. O efeito genérico preserva o destino.

Gate final local: `bash scripts/check-quality.sh`, exit0. Backend399
registrados/398aprovados/1skip históricoPostgreSQL; frontend56aprovados
nas duas bases; lint/tipos/build aprovados; infra14aprovados. Nenhuma
publicação, deploy, chamada Google/IAreal ou validação Oraclewallet foi feita.

T13: integração real aprovada localmente, 407 total backend/1 skip histórico. Evidência, cenários e assertions em `execucao-fase3.md`, T13; Oracle e E2E não inferidos deste gate.

T14: integração real aprovada localmente, 422 total backend/1 skip histórico. Evidência, cenários e assertions em `execucao-fase3.md`, T14; Oracle e E2E não inferidos deste gate.

T15: integração real aprovada localmente, 431 total backend/1 skip histórico. Evidência, cenários e assertions em `execucao-fase3.md`, T15; Oracle e E2E não inferidos deste gate.

T16: integração real aprovada localmente, 444 total backend/1 skip histórico. Evidência, cenários e assertions em `execucao-fase3.md`, T16; Oracle e E2E não inferidos deste gate.

T17: integração real aprovada localmente, 467 total backend/1 skip histórico. Evidência, cenários e assertions em `execucao-fase3.md`, T17; Oracle e E2E não inferidos deste gate.

T18: integração real aprovada localmente, 480 total backend/1 skip histórico. Evidência, cenários e assertions em `execucao-fase3.md`, T18; Oracle e E2E não inferidos deste gate.

T19: integração real aprovada localmente, 499 total backend/1 skip histórico. Evidência, cenários e assertions em `execucao-fase3.md`, T19; Oracle e E2E não inferidos deste gate.

T45: teto2000 preservado com clamp, inclusive inteiro máximo. Focado12 e build final502/501aprovados/1skip; frontend56 em cada base; infra14, lint/tipos/build aprovados. Evidência em execucao-fase3.md.

T46: conferência documental das referências file:line e operadores nas assertions da fase3. Produto/testes inalterados, gate final T45 preservado.

# T72 — Inter local e compilação sem rede

Autor da implementação: Codex principal, em worktree gerenciado corrige-fontes-locais, base a7f685a1a3bf12e37079755ec19df68023f271e8. O agente de diagnóstico fez pesquisa e iniciou spec/tasks e o Docker RED; sua implementação foi interrompida por limite de uso. T73 exige outro verificador, ainda pendente. Nada foi publicado desta correção.

## Ocorrência preservada

PR14 CI37826564148 passou com 629backend/628PASS+1skip,17IT,65frontend por base,53infra e62browser/0flaky. MainCI37828259232 passou gates locais/integração mas falhou antes de Playwright, na compilação Docker: NextFontGoogleFontFileReplacer, next/font/google queries have exactly one entry. A barreira bloqueou o deploy; produção permanece1042b7f, com correções Google já publicadas. Logs e artifacts privados em /tmp/vistoria-smtp-main-ci-complete.log e /tmp/vistoria-smtp-main-ci-artifacts.

Pesquisa primária pinned: https://github.com/vercel/next.js/blob/v16.3.8/crates/next-core/src/next_font/google/mod.rs#L638-L649 mostra falha de query antes do fetch do arquivo. Gatilho específico permanece inconclusivo: as URLs foram truncadas no CI e o CSS virtual não foi retido. Fixture atual com Google/CSS capturado passou, portanto não atribuir a falha ao SMTP, OAuth ou a uma indisponibilidade comprovada do CDN. Prova: /tmp/vistoria-font-diagnostico-proof.json.

## Contrato e menor mudança

QA-31/T72 definidos antes da implementação. O layout usa next/font/local com o arquivo original Inter upstream, licença OFL integral e proveniência fixada, variável --font-inter, pesos400–800 e swap. Nenhuma dependência ou bundler mudou; Next16.3.8/Turbopack mantidos. Somente RUN build no Docker nega rede; npmci ainda tem rede. Backend, workflow e SMTP inalterados.

A fonte original vendorizada tem eixos opsz14–32(default14),wght100–900(default400). A fonte Google original recuperada do trace contém apenas wght. font-optical-sizing:none mantém o default14 no DOM. Metadata inspecionada com o parser já incluído no Next, sem nova dependência: /tmp/vistoria-fontes-t72-metadata.json. Fonte/licença conferidas também contra download próprio do commit353b61b9f4430d5f420d56605a6e7993e0941470; SHA693b77d4f32ee9b8bfc995589b5fad5e99adf2832738661f5402f9978429a8e3,352240bytes. Ver _frontend/src/app/fonts/README.md e OFL.txt.

## RED e GREEN

- Aplicativo original, RUN build semrede: falhou por fetchCSS Inter. /tmp/vistoria-fontes-t72-red.log. Erro distinto da query CI; comprova dependência de rede, não reprodução causal exata.
- Teste novo fontes.spec.ts antes da implementação, aplicativo original compilado/native: dois failures por assertion opticalauto !=none; trace/screenshot em /tmp/vistoria-fontes-t72-red-traces. Esse servidor só cobriu apresentação e foi encerrado; não comprova API ou login.
- Docker builder real com fonte local e RUN semrede: exit0; etapa build não cached, compilação38.3s. /tmp/vistoria-fontes-t72-green-docker.log. Tag própria vistoria-fontes-t72-builder:local.
- E2E focado na stack compilada/API/proxy reais:2PASS. O teste final também espera a tela de login visível, valida família efetivamente usada, cinco pesos, swap, fonte carregada, pt-BR e asset de mesma origem com WOFF2/hash original.
- Gate frontend: lint,typegen,tsc,65Vitest na base absoluta e65 em/api,build PASS. /tmp/vistoria-fontes-t72-frontend-gate.log. Lint/types repetidos somente após acrescentar a assertion de tela visível: /tmp/vistoria-fontes-t72-final-lint-types.log.
- Infra:53PASS, exit0; /tmp/vistoria-fontes-t72-infra.log.
- Browser completo final:56comuns+2falhaIA+6Google=64PASS,0flaky, exit0, retries locais0 e flagfail-on-flaky preservada. /tmp/vistoria-fontes-t72-browser-full.log e quality-results/browser-* do worktree. Bordas Google/IA/email controladas; nenhum loginGoogle ou email real.

## Preservação visual

Comparação DOM com a fonte Google recuperada do trace:15 amostras (3 textos pt-BR ×5pesos),16px, diferença máxima0px. /tmp/vistoria-fontes-dom-metric-comparison.json. Capturas de login antes/depois1280×900 são byte a byte iguais, SHAe8f9017bf1d6f9dce6b70c46f866319a0f7546af747ea040bb2829c0a5a6db49; /tmp/vistoria-fontes-visual-comparison.json. Revisão visual manteve o desenho; isso não comprova todos os tamanhos/glyphs/dispositivos físicos.

Uma medição preliminar em Canvas não aplicava font-optical-sizing:none e teve delta2.895px; não foi usada como prova de regressão/igualdade DOM. Probe opcional de layout no fontkit não suportou a fonte Google subsetada e não integra o gate. Provas de apresentação são DOM/browser reais, sem baseline artificial ou mascaramento.

## Isolamento e limites

Stacks vistoria-fontes-t72, vistoria-fontes-t72-browser e vistoria-fontes-t72-visual foram removidas com seus volumes; servidor native encerrado. Nenhum prune ou alteração de stack alheia. Source/assets/docs no worktree próprio; sujeira AGENTS/CLAUDE/docs do principal preservada. Imagem builder própria será removida após verificação; logs e provas permanecem fora do repo.

T72 PASS local; T73 independente/CI/main/deploy ainda pendentes. Google humano solicitado após deploy1042b7f não confirmado. Debug37830281660 mostrou somente requisições curl controladas no tail100 disponível após deploy, sem substituir tentativa real. SMTPprod/domínio/credenciais/envio, ObjectStorage, demo e validações externas permanecem separados.


# T73 — verificação independente da Inter local

**Veredito: PASS local para QA-31 no candidato `c358f97d482b9819a19dce653bd8c93a2fef7b27`.** Não é aceite de CI, deploy nem dos provedores reais. Verificador diferente do autor T72. Base: `a7f685a1a3bf12e37079755ec19df68023f271e8`. Data: 2026-10-08 (America/Sao_Paulo).

## Escopo e isolamento

- Fonte: `git archive` do SHA candidato para `/tmp/vistoria-fontverify.Lz6F3T`, sem usar a branch antiga da fase 6. `node_modules` foi clonado por APFS (`cp -cR`), sem symlink externo: 33 links relativos, 0 destinos fora da cópia; `npm ls --depth=0` sem problemas. Ambiente: macOS Darwin 27 arm64, Node 24.21.0, npm 11.19.0, Docker 29.4.0.
- O checkout principal permaneceu em `c358f97d482b9819a19dce653bd8c93a2fef7b27`. Hash de `git status --porcelain=v1` antes/depois: `e2a45a57e75fe6c09834cb2fa086213b710b47ec77fd15138dab98d9a23434e8`. Os arquivos fonte alterados apenas no scratch voltaram aos seis hashes de `scratch-baseline-sha256.txt`; `scratch-final-sha256.txt` é idêntico. Nenhum arquivo de `AGENTS`/`CLAUDE`/docs não commitado do principal foi editado.
- Diff candidato limitado a `.specs` de QA-31, `_frontend/Dockerfile`, teste de fontes, layout/CSS e binário/licença/proveniência. Nenhum backend, workflow, SMTP ou dependência de produto mudou.

## QA-31, resultado esperado contra assertions reais

| Resultado exigido | Evidência independente | Resultado |
|---|---|---|
| Compilar sem rede **depois** da instalação, com Next 16.3.8/Turbopack | `_frontend/Dockerfile:4,8` separa `npm ci` de `RUN --network=none npm run build`. `docker-cold.log`: `--no-cache`, compilação na etapa `#10` por 38,2 s, exit 0, versão Next 16.3.8/Turbopack; `sensor-google-network-control-docker.log` repetiu a compilação fria e passou. `_frontend/package-lock.json` fixa Next 16.3.8. | PASS |
| Inter original, licença OFL e origem | `_frontend/src/app/fonts/README.md:3-9` fixa commit upstream `353b61b9f4430d5f420d56605a6e7993e0941470`. Download independente de `docs/font-files/InterVariable.woff2` desse commit: `cmp` idêntico, 352.240 bytes, SHA-256 `693b77d4f32ee9b8bfc995589b5fad5e99adf2832738661f5402f9978429a8e3`. `_frontend/src/app/fonts/OFL.txt:1-8` é byte a byte igual a `LICENSE.txt` do mesmo commit upstream, SHA-256 `262481e844521b326f5ecd053e59b98c8b2da78c8ee1bdbb6e8174305e54935a`. | PASS |
| Variável, cinco pesos e `swap` efetivamente usados | `_frontend/src/app/layout.tsx:5-10` declara arquivo, `--font-inter`, faixa 400–800 e `swap`; `_frontend/src/app/globals.css:45,67` aplica a variável no `body`. `_frontend/e2e/fontes.spec.ts:13-29` lê a família computada e testa os pesos 400/500/600/700/800 em `document.fonts.load`, com face carregada e `display=swap`. O cenário passou em desktop e mobile no gate E2E. | PASS |
| Mesmo domínio, WOFF2 válido e fonte correta | `_frontend/e2e/fontes.spec.ts:5-8,30-39` captura a resposta real do `.woff2`, compara origem com a página, exige HTTP 200, cabeçalho `wOF2` e SHA-256 do original. As duas execuções passaram na stack compilada atrás de nginx/API real. | PASS |
| `lang=pt-BR` e eixo óptico 14 | `_frontend/src/app/layout.tsx:20` mantém `lang`. `_frontend/src/app/globals.css:69` usa `font-optical-sizing:none`; `_frontend/e2e/fontes.spec.ts:25-26` exige `pt-BR` e `none` no DOM. Parser fontkit já incluído no Next leu `opsz {min:14, default:14, max:32}` e `wght {min:100, default:400, max:900}` no binário original. | PASS |
| Sem redesenho perceptível por troca de fonte | O diff não altera outro token/layout. Medição nova no navegador de 15 amostras de texto em cinco pesos deu delta máximo **0 px** contra a referência pré-mudança registrada em T72 (`fresh-font-metrics.json`). Essa comparação usa uma referência produzida pelo autor, não uma nova captura independente do aplicativo antigo; fonte/metadata e CSS foram conferidos diretamente. | PASS local, limite explicitado |

## Gates frescos

| Gate | Resultado | Artefato |
|---|---|---|
| Docker builder frio, `npm ci` seguido de `RUN --network=none npm run build` | exit 0, etapa build executada e não cached | `docker-cold.log` |
| Frontend após restauração final: ESLint, Next typegen, TypeScript, Vitest URL absoluta, Vitest `/api`, build Next | todos exit 0; **65/65** Vitest por base, 12 arquivos cada | `frontend-*-final.log` |
| Infra | **53/53**, exit 0 | `infra.log` |
| Browser via `scripts/check-browser.sh`, projetos/porta próprios, `--fail-on-flaky-tests` e retries locais 0 | **64/64**, 0 falhas, 0 flaky: 56 comuns (inclui 2 fontes), 2 falha IA, 6 Google controlado | `browser-full.log`; `quality-results/browser-*/report-*.zip` |

O total E2E cresceu de 62 para 64 porque `fontes.spec.ts` acrescenta uma execução por projeto. Nenhum teste foi removido, pulado, relaxado ou interceptou API própria. Bordas externas controladas; nenhum login Google real, IA paga, OCI, wallet ou email real.

## Sensores comportamentais, somente no scratch

Todos os testes de mutação foram feitos na cópia, sem `git stash` e sem alterar a árvore principal. Após cada mutação, o arquivo foi restaurado e o controle focado passou novamente.

| Mutação | Detecção causal | Controle |
|---|---|---|
| `--font-inter` trocada por variável CSS inexistente | Playwright exit 1 em `fontes.spec.ts:28`, face esperada ausente (`sensor-wrong-variable-test.log`) | 1/1 PASS |
| Inter trocada por Geist WOFF2 válido | Playwright exit 1 em `fontes.spec.ts:37`, hash recebido `1b5ebf...` diferente do Inter (`sensor-wrong-font-test.log`) | 1/1 PASS |
| Faixa `400 800` reduzida para `400 700` | Playwright exit 1 em `fontes.spec.ts:28`, peso observado `400 700` (`sensor-wrong-weight-test.log`) | 1/1 PASS |
| `font-optical-sizing:none` trocado por `auto` | Playwright exit 1 em `fontes.spec.ts:26`, `auto` contra `none` (`sensor-wrong-optical-test.log`) | 1/1 PASS |
| Retorno de `next/font/google` com pesos originais | Docker `RUN --network=none` exit 1 por `Failed to fetch Inter from Google Fonts` (`sensor-google-network-build.log`), não por erro genérico | Docker frio restaurado exit 0 + Playwright 1/1 PASS |

**Sensor: 5 injetados, 5 mortos, 0 sobreviventes.** Os quatro builds nativos mutados passaram antes da falha de assertion; o quinto morreu no build com rede negada. O gate completo de browser foi executado antes dos sensores; controles após cada restauração e gate frontend final confirmaram o retorno do código.

## Limitações e alertas residuais

- O CI anterior falhou no resolver `NextFontGoogleFontFileReplacer` por query. O sensor offline reproduz **outro** modo de falha (`fetch CSS` sem rede); ele prova a dependência eliminada, não a causa exata do incidente intermitente. CI do SHA, merge, deploy e smoke externos continuam sob responsabilidade do coordenador.
- `npm ci` relatou 5 advisories *high*. `npm audit --omit=dev --json` retornou **0** vulnerabilidades em dependências de produção; o audit completo atribuiu as cinco ao encadeamento de desenvolvimento `eslint-config-next → @next/eslint-plugin-next → fast-glob → micromatch → braces`. Não alterei dependências fora de T73. Responsável: manutenção de dependências do frontend, em tarefa separada; não tratar este relatório como resolução desse alerta.
- A comparação visual foi em Chromium desktop local e usa referência T72. Não atesta todos os glifos/tamanhos, dispositivos físicos ou acessibilidade visual humana. QA-31 automatizada passou; UAT física permanece separada.
- Este verificador não editou `.specs`, `tasks.md` ou `STATE.md` por instrução da coordenação. O coordenador deve anexar esta prova ao contrato e executar seu fechamento determinístico; nenhum `validate_state` foi usado para forçar um PASS no checkout principal.

**Conclusão:** o candidato satisfaz QA-31/T73 nos gates locais independentes e nos cinco sensores. A autorização de publicação ainda depende do CI exato e da decisão do coordenador; este relatório não declara o projeto inteiro pronto.

## Encerramento do scratch

Os três relatórios blob do navegador passaram na verificação de integridade ZIP. `artifact-integrity.log` cruzou contagens, logs dos cinco sensores, cinco controles e hashes restaurados. Nenhum container, volume ou imagem com o prefixo exclusivo `vistoria-fontverify-lz6f3t` permaneceu. O clone de fonte/dependências (cerca de 710 MB) foi movido para `/Users/teste/.Trash/vistoria-fontverify.Lz6F3T`, recuperável pelo Lixo; logs, relatório, JSON, fonte upstream e traces ficam em `/tmp/vistoria-fontverify-evidence.Lz6F3T`. O checkout principal continuou com o mesmo HEAD e hash de porcelain após essa limpeza.

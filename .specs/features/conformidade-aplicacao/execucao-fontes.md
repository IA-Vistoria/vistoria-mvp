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

# Publicação — Gemini na aplicação web

## Estado: PASS

Produção confirmada em `2026-10-13T02:39:22.690Z` (12/10/2026, 23:39 BRT).
SHA de código: `aed28687299849a1c34b9b6e827823e5d7ceebdb`; provider Gemini.

Autorização: AD-015, confirmação explícita do usuário em 2026-10-12.
Canal: CI/CD existente; sem SSH/SCP, bypass, reprovisionamento ou novas migrations.

## Configuração privada

- Somente GEMINI_API_KEY foi extraída em processo do .env local ignorado e enviada
  por stdin ao GitHub Secrets, sem imprimir valor ou usar argumento de comando.
- Secret confirmado apenas por metadata: GEMINI_API_KEY, updatedAt
  `2026-10-12T20:47:31Z`. Nenhuma outra variável local foi transferida.
- Vars não secretas verificadas: APP_IA_PROVIDER=gemini,
  GEMINI_MODEL_ID=gemini-3.8-flash. Banco/JWT/wallet permanecem fora da cópia local.
- Conector GitHub retornou 404 sem criar PR; CLI autenticada confirmou ausência
  de duplicata e criou o PR. Secret/vars também configurados via CLI autenticada.

## Candidato e gates

- PR: https://github.com/IA-Vistoria/vistoria-mvp/pull/24
- Primeiro HEAD: `6f5641fdd0b4c14d88fe9c86eacdcb2ce3bb9bcc`, branch codex/ia-gemini-coerente.
- Base main ao abrir: `ec4be059314b929052023784d84d14112075b46d`.
- CI PR: https://github.com/IA-Vistoria/vistoria-mvp/actions/runs/38306639027
  (failure no gate frontend da segunda base; ver GATE-2 em validation.md).
  HEAD do run coincide com o candidato. Não houve merge/bypass; T6 corrige a
  precondição da fixture e um novo candidato será submetido ao CI.
- Novo HEAD após T6/gate completo: `da3a19256883beb972943da2f80231a52f19e68f`.
- Novo CI PR: https://github.com/IA-Vistoria/vistoria-mvp/actions/runs/38308130114,
  iniciado em `2026-10-12T21:02:42Z`. Gate integrado aprovado em `21:09:35Z`,
  Oracle Free isolado aprovado em `21:16:28Z`; conclusão failure na jornada
  Playwright (162 PASS/6 FAIL do mesmo cenário de captura, ver GATE-3).
- T7 reproduziu o cenário no frontend compilado e completou qualidade da fixture;
  90/90 casos do arquivo afetado, lint/tipos aprovados sem mudar código de produto.
  307/307 unidades frontend também aprovadas. Servidor temporário encerrado;
  ausência de listener em 3181 confirmada. Nenhuma aplicação local para uso humano.
- Candidato após T7: `e7a8a79e2051cff17f87a6545db212f0233a9613`, enviado sem force-push.
- CI final PR: https://github.com/IA-Vistoria/vistoria-mvp/actions/runs/38334756441,
  criado em `2026-10-13T01:59:38Z`, success em `02:17:48Z` (quality 18m7s).
  Backend 866 PASS/1 skip antigo, frontend 307 por base, infra 78, Oracle 17;
  browser common 168, failure 2 e Google stub 6 aprovados, 176 total/0 flaky.
  Log local: `/private/tmp/vistoria-pr24-final-38334756441.log`.
  Runs anteriores reprovados não autorizam merge; gates não foram desativados.
- Merge do PR em `2026-10-13T02:18:55Z`, sem admin/bypass, HEAD esperado conferido:
  `aed28687299849a1c34b9b6e827823e5d7ceebdb`.
  API GitHub e git local confirmam árvore idêntica ao candidato:
  `58c6e213e1046b0a32f76e33951e1afd91c8dcd8`.
- CI main: https://github.com/IA-Vistoria/vistoria-mvp/actions/runs/38336297493,
  criado em `02:18:58Z` para esse SHA, success em `02:35:36Z` (quality 16m35s).
  Backend 866 PASS/1 skip antigo, frontend 307 por base, infra 78, Oracle 17;
  browser common 168, failure 2 e Google stub 6 aprovados, 176 total/0 flaky.
  Log local: `/private/tmp/vistoria-main-final-38336297493.log`.
- Deploy: https://github.com/IA-Vistoria/vistoria-mvp/actions/runs/38337615779,
  criado em `2026-10-13T02:35:39Z`, workflow_run do mesmo SHA; success em
  `02:37:56Z` (deploy 2m14s), readiness aprovado em `02:37:51Z`.

## Confirmação do ambiente publicado — AC-8

Somente duas linhas públicas foram extraídas do log de readiness, sem ler wallet,
imprimir secret, expor .env ou abrir SSH:

```text
2026-10-13T02:37:51.1514287Z Deploy pronto: aed28687299849a1c34b9b6e827823e5d7ceebdb
2026-10-13T02:37:51.1515146Z IA configurada: gemini
```

O probe passou exigindo provider gemini/chave presente, três containers running com
esse SHA, HTTP interno válido e uploads graváveis. Não testa inferência/autenticação
no Google nem copia valores secretos para o recibo. CI main e deploy apontam ao
mesmo SHA aprovado; nenhuma atualização posterior da main foi usada pelo runner.

Smoke público **após** deploy em `2026-10-13T02:39:22.690Z`, exit 0, TLS normal:

- https://vistoria-app.com/login — 200, HTML, valid=true.
- https://vistoria-app.com/api/config — 200, JSON, valid=true.
- https://www.vistoria-app.com/login — 200, HTML, valid=true.
- https://www.vistoria-app.com/api/config — 200, JSON, valid=true.

Config foi validado por tipos dos quatro campos públicos e nenhuma chave adicional;
nenhum valor do corpo foi exibido. AC-8 aprovado; smokes pré-deploy não foram usados
para concluir publicação. Secret, PR CI, main CI, SHA e provider estão rastreáveis.

## Limites

Smoke pré-publicação (não conta como AC-8) em 20:53Z: login/config apex e WWW,
4/4 HTTP 200, TLS normal. Primeiro diagnóstico assumiu apenas dois campos do DTO;
leitura de ConfigController mostrou também recuperacaoSenhaDisponivel/emailSuporte.
Repetição com os quatro campos reais passou, sem mudar backend ou expor valores.
Smoke adicional pré-deploy em `2026-10-13T02:22:15.987Z`: login/config apex e WWW,
4/4 HTTP 200/contrato válido. Main CI ainda rodava; não conta como AC-8 nem prova Gemini.

Testes de modelo usam fixtures/mocks; o agente não enviou fotos nem chamou inferência real.
Readiness comprova configuração do container e disponibilidade, não autenticação,
cota, latência ou acurácia da API Google. Oracle CI é Free isolado, não produção.
Login humano/Google, SMTP e câmera física não foram presumidos pelos smokes.
Wallet local preexistente continua intocado/não versionado. Alerta Dependabot
preexistente fora do escopo do release, sem desativação de gates.
Avisos CI de Actions Node 20 forçado a Node 24 e setup-java v4 obsoleto registrados;
não bloquearam os gates, mas atualização dessas actions é manutenção posterior.

Evidência posterior de publicação fica em commit documental separado na branch
codex/ia-gemini-coerente, sem novo PR/main push: não altera o SHA de código validado/
implantado e não provoca um segundo deploy. O PR24 já mergeado continua anexado ao chat.

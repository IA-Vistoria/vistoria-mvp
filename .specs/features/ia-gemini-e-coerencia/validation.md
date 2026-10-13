# Validation — IA Gemini e coerência

## Validation: PASS

**Result**: PASS para os 14 critérios do escopo local autorizado, em 12/10/2026.
Não significa ativação em produção, superioridade do modelo ou validação de fotos
reais. Candidato de código: `a81005d`, branch `codex/ia-gemini-coerente`, base
`ec4be059314b929052023784d84d14112075b46d`.

## Método e autoridade

Revisão do diff e execução dos testes pelo próprio autor; **não houve verificador
independente**. A regra explícita do usuário proíbe subagentes/worktrees sem
autorização e tem precedência sobre a delegação sugerida pela skill TLC.
O sensor abaixo verifica duas regressões específicas; não substitui revisão
independente nem avaliação visual real. Não foi aberta outra sessão de trabalho.

Testes usam mocks e fixtures determinísticas, sem chamadas Google/OCI. O arquivo
preexistente não rastreado `Wallet_VISTORIADB/` permaneceu intocado e fora dos
commits. Não houve leitura/inserção de chave, alteração de banco, push, PR ou deploy.

## Evidência por critério

Os caminhos abaixo são relativos à raiz do repositório; cada linha identifica a
asserção ou implementação examinada, não apenas o nome de uma suíte.

| Critério | Evidência executada/examinada | Resultado local |
|---|---|---|
| AC-1 | `_backend/src/test/java/br/com/vistoriapredial/config/GeminiConfigurationTest.java:33` seleciona Gemini sem configuração OCI; `_backend/src/test/java/br/com/vistoriapredial/integration/gemini/GeminiIntegrationServiceTest.java:58` exige URL Google fixa e header de chave. | PASS |
| AC-2 | `_backend/src/test/java/br/com/vistoriapredial/config/GeminiConfigurationTest.java:45` falha sem chave; `_backend/src/test/java/br/com/vistoriapredial/integration/gemini/GeminiIntegrationServiceTest.java:95` verifica erro seguro de autenticação; linha 149 verifica timeout sem segredo/causa. Busca por chave/header no frontend sem ocorrências. | PASS |
| AC-3 | `_backend/src/test/java/br/com/vistoriapredial/integration/gemini/GeminiIntegrationServiceTest.java:77` rejeita recusa/truncamento; linha 87 rejeita respostas vazias/inválidas e linha 113 rejeita achado inválido. | PASS |
| AC-4 | `_backend/src/test/java/br/com/vistoriapredial/integration/gemini/GeminiIntegrationServiceTest.java:105` limita 429 a duas chamadas; linhas 95 e 149 exigem uma chamada para autenticação/timeout; linha 158 comprova recuperação após 503. | PASS |
| AC-5 | `_frontend/src/features/vistoria/photo-reply.test.ts:17` não repete diagnóstico contraditório com confiança baixa; linha 40 exige orientação de recaptura para insuficiência. `_frontend/src/features/vistoria/guided-hint.test.ts:25` exclui achado crítico em foto insuficiente. | PASS |
| AC-6 | `_frontend/src/features/vistoria/photo-reply.test.ts:23` e linha 31 exigem texto limitado à área visível, mesmo com texto livre afirmando aprovação. | PASS |
| AC-7 | `_frontend/src/features/vistoria/verification-options.test.ts:31` ignora opções geradas e preserva catálogo; linha 32 exige `CONTESTO` para negação de mancha. | PASS |
| AC-8 | `_backend/src/test/java/br/com/vistoriapredial/integration/oci/genai/OciGenAiIntegrationServiceTest.java:312` exige `IA_INVALID_RESPONSE` para escala desconhecida; o teste na linha 748 impede a instrução de tratar dúvida como integridade. | PASS |
| AC-9 | `_backend/src/test/java/br/com/vistoriapredial/vistoria/application/analysis/ConsolidadorAchadosTest.java:186` preserva confiança BAIXA do representante de gravidade ALTA; linha 281 mantém dois apontamentos para portas com localizações distintas. | PASS |
| AC-10 | `_backend/src/test/java/br/com/vistoriapredial/vistoria/application/analysis/ResultadoAnaliseCalculatorTest.java:89` mantém resultado inconclusivo no conjunto misto; `_backend/src/test/java/br/com/vistoriapredial/vistoria/application/report/RelatorioPdfServiceTest.java:555` explicita insuficiência parcial em vez de ausência de apontamentos. | PASS |
| AC-11 | `_backend/src/test/java/br/com/vistoriapredial/vistoria/application/analysis/ImagemAnaliseServiceTest.java:255` exclui porta de cobertura insuficiente; linha 230 distingue elementos com foto ampla de detalhes; linha 276 exclui hipóteses de baixa confiança da memória. | PASS |
| AC-12 | `_backend/src/test/java/br/com/vistoriapredial/vistoria/application/report/RelatorioPdfServiceTest.java:213` e linha 217 verificam dimensões/pixels exatos das oito orientações; `_backend/src/test/java/br/com/vistoriapredial/storage/ImagemOrientadaTest.java:16` verifica redução após orientação. Consumidores Gemini/OCI/PDF usam o mesmo normalizador nas linhas 193/298/171 dos respectivos serviços. | PASS |
| AC-13 | `scripts/evaluate-vision.test.mjs:11` separa TP/FP/FN, precisão/recall; linha 23 não transforma conjunto vazio em 100%; linha 34 conta duplicação como FP. `docs/architecture/gemini-ai-studio.md:88` declara ausência de chamadas/benchmark real. | PASS |
| AC-14 | Gate integrado terminou com código 0 e os resultados abaixo; limitações de API, câmera e Oracle registradas nesta seção e no guia. | PASS |

## Comandos e resultados finais

Executado da raiz, com `JWT_SECRET` externo neutralizado:

```sh
env -u JWT_SECRET bash scripts/check-quality.sh
node --test scripts/evaluate-vision.test.mjs
git diff --check
```

- Gate integrado: **exit 0**. Log local não versionado:
  `/private/tmp/vistoria-quality-final.log`; saída completa lida na validação.
- Maven `verify`: **867 testes, 0 falhas, 0 erros, 1 ignorado** — 866 aprovados;
  `BUILD SUCCESS` nas linhas 4267/4277 do log.
- O teste ignorado é `PostgreSqlMigrationIntegrationTest`, desativado previamente
  porque PostgreSQL deixou de ser o banco-alvo. Nenhum skip novo foi introduzido.
- Surefire registrou encerramento forçado da JVM de testes após 30s de espera
  (`System.exit(0)`, linha 4263), apesar de testes aprovados e build/exit 0. A causa
  desse aviso de encerramento não foi investigada nesta entrega.
- Frontend: lint, geração de tipos de rotas e `tsc --noEmit` aprovados; **39 arquivos
  e 306 testes aprovados** para cada base `http://localhost:8080/api` e `/api`,
  zero falhas/ignorados; build Next aprovado (linhas 4303/4318/4331).
- Infraestrutura: **65 testes aprovados** (linhas 4369/4371).
- Avaliador offline: **4 testes aprovados**, zero falhas/ignorados. Comando separado;
  não faz parte do gate integrado e não chama nenhuma API.
- `git diff --check`: exit 0. Validators de spec/tasks: zero erros/avisos;
  `validate_state.py ia-gemini-e-coerencia`: zero erros. São verificações dos
  artefatos de especificação, não revisões independentes ou testes de produto.

A primeira execução integrada falhou em uma asserção nova que consultava `height`
em vez do campo público existente `altura`. A asserção foi corrigida para exigir
`largura=0.4` e `altura=0.4`, sem mudar/enfraquecer o contrato; os 18 testes Gemini
e, depois, o gate integrado completo foram reexecutados e passaram.

## Evidência RED → GREEN

- T1: configuração ausente reproduzida antes do adaptador; seleção, transporte e
  falhas testadas novamente no gate final (18 testes Gemini/configuração).
- T2: três falhas adversariais frontend reproduzidas; 28 testes direcionados
  passaram. Parser/prompt OCI: 46 testes aprovados.
- T3: três falhas de certeza sintética/localização/insuficiência reproduzidas;
  22 testes de consolidação/resultado aprovados.
- T4: duas falhas de cobertura/memória reproduzidas; 10 testes aprovados.
- T5: EXIF 5/7, PDF misto e guia em foto insuficiente falharam antes da correção;
  95 testes backend e 43 testes frontend direcionados aprovados.
- T6: quatro casos offline falharam no stub antes da implementação; quatro
  aprovados após ela. Nenhum teste foi apagado para obter aprovação.

## Sensor de discriminação

Executado em cópias temporárias de dois módulos em
`/private/tmp/vistoria-sensor.wtqJiV`, sem alterar a árvore de trabalho.
Node com `--experimental-strip-types`; mesmos controles antes/depois da mutação:

1. Baseline: resposta de confiança BAIXA informa incerteza; opção gerada `Sombra`
   não entra no catálogo. **2/2 controles aprovados**, exit 0.
2. Mutante: retorno precoce de `respostaConversa` antes de tratar confiança.
   O controle detectou `Defeito confirmado` no lugar da incerteza, **exit 1**.
3. Mutante: aceitação das opções geradas antes do catálogo determinístico.
   O controle detectou inclusão de `Sombra`, **exit 1**.

**2/2 mutantes eliminados; zero sobreviventes**. `git status --porcelain` antes e
depois permaneceu idêntico. Cópias temporárias ficaram fora do workspace; não
houve reset, checkout destrutivo ou exclusão de arquivos do usuário.

## Limitações e próximos passos protegidos

- Nenhuma chave foi recebida ou configurada. `.env.example` tem placeholder vazio;
  OCI continua padrão até selecionar Gemini e inserir chave no ambiente do backend.
- Nenhuma foto real foi enviada e nenhum consumo/custo foi medido. Qualidade,
  recall, falsos positivos e latência do Gemini ainda precisam do benchmark com
  fotos consentidas, rótulos adjudicados e orçamento autorizado. Não afirmar que
  é o melhor modelo ou que a leitura real melhorou antes dessa comparação.
- H2/mocks não provam compatibilidade de runtime Oracle; nenhuma migration foi
  criada/executada. Câmera física, WebP no PDF e validação visual real permanecem
  não comprovados.
- Localizações textuais distintas não se fundem, mas documentos legados com a
  mesma localização genérica ainda podem agrupar ocorrências físicas diferentes.
  Identidade física estruturada e planejador único de captura são incrementos
  posteriores; o fluxo guiado atual não foi reescrito para essas capacidades.
- Não houve revisão independente, execução Playwright/câmera ou deploy nesta
  rodada. O gate canônico executado não contém esses testes.
- Publicação e ativação externa exigem autorização específica. Chave deve ser
  inserida localmente, nunca enviada no chat ou versionada.

## Distilação

Sem critério local descoberto como não coberto, mutante sobrevivente ou desvio
material da spec nesta validação. Nenhuma edição manual de `.specs/LESSONS.md`.

## Atualização posterior — ativação web autorizada por AD-015

O relatório acima é histórico do escopo local em `a81005d`. A chave foi depois
configurada privadamente e a ativação publicada pela feature deploy-gemini-web:
PR24/CI PR e main aprovados, deploy38337615779 success, SHA `aed2868`, provider
Gemini confirmado e HTTPS pós-deploy 4/4 em `2026-10-13T02:39:22.690Z`.
Registro completo: `.specs/features/deploy-gemini-web/publication.md`.
Os limites de fotos reais, cota, acurácia e revisão independente permanecem;
nenhum benchmark foi executado nem superioridade do modelo declarada.

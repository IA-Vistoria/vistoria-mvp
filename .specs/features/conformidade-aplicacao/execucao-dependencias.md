# T48: atualização pontual do Playwright

Resultado local: Playwright atualizado para **1.55.1 exata**, com os gates
aprovados. O advisory do Playwright não aparece mais no `npm audit`.
`braces` permanece registrado como risco de ferramentas de desenvolvimento,
sem versão corrigida disponível nesta execução.

Data: 2026-10-08. HEAD de referência: `ccd5203d7e892dae1a4905d3f80f41f718fb11b3`.
Execução na árvore com alterações locais autorizadas de remoção do legado.
Somente `_frontend/package.json`, `_frontend/package-lock.json` e este documento
foram alterados nesta tarefa. Sem commit, push ou mudança nas fontes já verdes.

## Contrato e investigação antes do patch

- Hipótese: o patch oficial `1.55.1` fecha a instalação insegura sem alterar a
  API de testes utilizada pelo projeto.
- Fronteira: download de instaladores de navegador por scripts macOS incluídos
  em `playwright-core`. O atacante precisa interceptar a rede de download;
  a instalação privilegiada poderia executar o pacote substituído.
- Invariante: preservar a verificação TLS dos instaladores; continuar a resolver
  os três pacotes Playwright na mesma versão, com Chromium compatível.
- Reprodução por inspeção, antes da edição: os cinco scripts
  `reinstall_chrome_{beta,stable}_mac.sh` e
  `reinstall_msedge_{dev,beta,stable}_mac.sh` continham `curl -k`.
- Fonte primária: [GHSA-7mvr-c777-76hp](https://github.com/advisories/GHSA-7mvr-c777-76hp)
  identifica versões anteriores a `1.55.1` como afetadas e `1.55.1` como corrigida.

Foi aplicada a skill `codex-security:fix-finding`. Investigação e revisão da
candidata foram passes separados deste worker, sem nova delegação, preservando
o limite da tarefa delegada. Não foi executado um ataque MITM nem um instalador
privilegiado; a prova focada é a versão corrigida, inspeção dos cinco sinks TLS,
auditoria atual e funcionamento do navegador isolado.

## Alteração mínima e revisão da candidata

`npm install --save-dev --save-exact @playwright/test@1.55.1 --package-lock-only`
gerou a nova resolução. Foram preservadas as entradas alheias do lockfile e a
ordem anterior do manifesto; a normalização incidental de metadados bundled
Tailwind foi retirada antes da validação final.

O diff final altera apenas:

- `@playwright/test`: `1.55.0` → `1.55.1`;
- transitivas `playwright` e `playwright-core`: `1.55.0` → `1.55.1`;
- integridades, URLs e relações correspondentes no lockfile.

A inspeção após reinstalar verificou os cinco scripts sem `-k`/`--insecure` e os
três pacotes instalados em `1.55.1`. A busca por outra versão fixada `1.55.0`,
`NODE_TLS_REJECT_UNAUTHORIZED` e bypass explícito `ignoreHTTPSErrors` não encontrou
caminho equivalente em frontend/scripts/workflows relevantes. O workflow usa
`npx playwright install`, que consome a resolução do projeto.

## Validação atual

Todos os comandos de npm abaixo foram executados em `_frontend`.

| Comando ou checagem | Resultado | Exit |
| --- | --- | --- |
| `npm ci` sobre o lockfile mínimo | Instalação aprovada, versões coerentes | 0 |
| `npx playwright install chromium` | Chromium 140.0.7339.186, build 1193, mac-arm64; headless shell instalado | 0 |
| Asserções Node sobre versões e flags dos cinco instaladores | Três pacotes 1.55.1; zero `-k`/`--insecure` | 0 |
| `chromium.launch({headless:true})`, página HTML local e título assertado | Chromium 140.0.7339.186 aberto e fechado normalmente | 0 |
| `npm run lint` | Aprovado | 0 |
| `npx tsc --noEmit` | Aprovado | 0 |
| `npm test` | 63 aprovados, 11 arquivos | 0 |
| `NEXT_PUBLIC_API_URL=/api npm test` | 63 aprovados, 11 arquivos | 0 |
| `NEXT_PUBLIC_API_URL=/api npm run build` | Compilação aprovada | 0 |
| `npx playwright test --list` | 60 cenários encontrados, 9 arquivos, dois projetos | 0 |
| `npm ls @playwright/test playwright playwright-core braces --all` | Playwright trio 1.55.1; braces 3.0.3 na cadeia ESLint | 0 |
| `npm audit --json`, antes | 7 alertas altos, incluindo Playwright | 1 por achados, observado no JSON |
| `npm audit --json`, depois | 5 alertas altos da cadeia braces/ESLint; advisory Playwright ausente | 1 |
| `npm audit --omit=dev --json` | Zero alertas | 0 |
| `git diff --check` nos dois arquivos de dependência | Sem erro de whitespace | 0 |

Uma tentativa de `npm ci` foi invocada na raiz sem `package.json` e não instalou
nada; a invocação foi corrigida para `_frontend`. A reinstalação final e todos os
gates acima passaram. Não houve `npm audit fix`, overrides nem downgrade.
Os avisos npm sobre scripts de instalação não aprovados não impediram os gates.

## Reachability e risco remanescente de braces

A [fonte primária GHSA-vfj7-8cjw-p6xm](https://github.com/advisories/GHSA-vfj7-8cjw-p6xm)
informa estouro de pilha com padrões de chaves profundamente aninhados, afetando
`braces <=3.0.3`, sem patch disponível. Não foi marcada como corrigida.

Evidência local:

- `npm ls` mostra `eslint-config-next@16.3.5 → @next/eslint-plugin-next@16.3.5 →
  fast-glob@3.3.1 → micromatch@4.0.8 → braces@3.0.3`.
- `node_modules/@next/eslint-plugin-next/dist/utils/get-root-dirs.js:15` passa
  `rootDir` ao glob; `:23–29` deriva esse valor da configuração ESLint.
- `node_modules/fast-glob/out/utils/pattern.js:137` chama `micromatch.braces`;
  `node_modules/micromatch/index.js:4` importa `braces`.
- `eslint.config.mjs:5–16` usa configurações locais e ignores literais.
  A busca nas fontes `src/` e `e2e/` não encontrou import dessa cadeia nem
  consumo de padrões enviados por usuários da aplicação.
- A auditoria sem dependências de desenvolvimento retornou zero achados.

Conclusão de reachability: não foi localizado um caminho de entrada HTTP/UI
até o parser vulnerável. O risco remanescente é indisponibilidade do processo
Node de tooling caso padrões maliciosos entrem na configuração/CLI ou em um
uso futuro da cadeia. Isso não torna a dependência segura; permanece necessário
acompanhar uma correção oficial. A cadeia de desenvolvimento foi mantida,
sem downgrade incompatível ou override artificial que ocultasse o advisory.

## Limites e handoff

Os 60 cenários foram descobertos, não executados nesta tarefa. O root fará a
execução browser da stack e o commit T48 depois da integração das demais mudanças.
Não foi feita afirmação de validação da aplicação pelo smoke HTML local.
Auditoria de pacote não substitui revisão de código nem garante ausência de
outros problemas. Mudanças concorrentes fora destes três arquivos preservadas.

## Gate integrado posterior

`bash scripts/check-browser.sh` em `/tmp/vistoria-final-browser-3.log`:62/62 aprovados (54comuns+2falhaIA+6Google), exit0. São dois cenários extras de conflito Google posteriores à coleta histórica de60. `bash scripts/check-quality.sh` em `/tmp/vistoria-final-quality-2.log`:frontend63 em cada base, lint/tipos/build16páginas e infra33 aprovados, exit0. Backend621/620aprovados/1skip histórico. CI remoto e produção ainda não atestados.

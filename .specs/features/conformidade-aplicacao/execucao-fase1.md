# Evidências da fase 1

## T1: ambiente restaurado, gate diagnóstico aprovado

- Base: `2e9229d539482ce4a54f4457805551d9b6df8815`, branch `codex/corrige-cors-producao`.
- `brew install openjdk@21`: exit 0, instalação local aprovada.
- `java --version` com PATH do JDK: exit 0, OpenJDK 21.0.12.1.
- `JAVA_HOME=... PATH=... ./mvnw --version`: exit 0, Maven 3.9.16/Java 21.0.12.1.
- `orbctl start`, `orbctl status`: exit 0, Running.
- `docker info --format '{{.ServerVersion}}'`: exit 0, 29.4.0.
- `node --version`, `npm --version`: exit 0, v24.21.0/11.19.0.

| Critério / checagem | Evidência e resultado esperado | Coberto |
| --- | --- | --- |
| JDK21 e wrapper | `docs/architecture/ambiente-dev.md:12`: comandos acima retornam Java21/Maven3.9.16 | Sim |
| Docker disponível | `docs/architecture/ambiente-dev.md:17`: docker info retorna Server29.4.0 | Sim |
| Node/npm registrados | este relatório: versões v24.21.0/11.19.0 e exit0 | Sim |

Adequação: checks operacionais necessários a QA-02; não foram criados testes documentais ou asserções tautológicas. Essas evidências confirmam runtime, não sucesso da aplicação.

## T2: baseline registrada, gate diagnóstico aprovado com RED conhecido

Arquivos: inventario.md, tasks.md, spec.md. Pressuposto: a primeira execução
deve medir o código existente; nenhuma correção ou teste novo pertence ao
baseline. Sucesso: contagem/SHA/ambiente/resultados e 20 endpoints classificados.

| Critério | Evidência e expressão do resultado | Coberto |
| --- | --- | --- |
| Backend sem alterações | Surefire total: `tests=348, failures=0, errors=0, skipped=1` | Sim |
| Frontend nas duas bases | Vitest: `43 passed`; `/api:42 passed,1 failed` | Sim |
| Todos endpoints enumerados | `inventario.md:57` até EP20: matriz contém 20 método/rota e cenários | Sim |
| Compilação e estática | lint/types/build exit0 | Sim |

Adequação: diagnóstico documental/operacional ancorado em QA-01/QA-02;
nenhum novo teste de conteúdo documental. A falha legítima de URL será
corrigida em T4, sem reduzir a cobertura.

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

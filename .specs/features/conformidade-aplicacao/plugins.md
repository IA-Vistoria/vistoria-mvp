# Pesquisa de plugins e ferramentas

Pesquisa realizada em 2026-10-08 pelo catálogo de plugins disponível nesta
sessão. Consultas: testes/QA Java Spring Boot; Playwright/browser E2E;
code review/debugging/Context7; buscas exatas por Playwright e TestSprite.
As duas buscas exatas não retornaram plugins. O catálogo não é exaustivo.

## Recursos recomendados

| Recurso | Disponibilidade verificada | Uso neste projeto | Limite |
| --- | --- | --- | --- |
| TLC Spec Driven | Fonte oficial carregada; bundle em `/tmp/vistoria-tlc-spec-driven`, sem instalação persistente | Requisitos, desenho, tarefas atômicas, evidências por critério e verificador independente | Organiza e verifica o trabalho; não executa suítes por conta própria. |
| Superpowers | Instalado | `systematic-debugging`, TDD, revisão de código e verificação antes de declarar conclusão | Complementa TLC em uma tarefa; não duplicar o processo de planejamento. |
| Context7 | Instalado; consulta feita a Playwright e Testcontainers | Conferir APIs e exemplos da versão compatível com Spring Boot 3.2.3 e Next instalado | Documentação não comprova comportamento da aplicação. |
| Codex Security | Instalado | Avaliar autorização por recurso, JWT, uploads, recuperação de senha e configuração de deploy | Auditoria de segurança complementa testes funcionais; achados precisam de validação. |
| GitHub | Instalado; CLI `gh` disponível | Conferir checks, logs, revisão e evidência do commit realmente implantado | Workflow verde só comprova os passos executados. Hoje não há suíte de qualidade no workflow. |
| Controle de navegador da sessão | Disponível | Exploração dirigida, coleta de evidências e validação assistida com o usuário | Não substitui uma suíte reproduzível no CI. |

**Recomendação:** começar com esses recursos já disponíveis. Não é necessário
instalar um plugin novo para construir a base de testes. O TLC continua sendo
o fluxo principal solicitado pelo usuário.

## Ferramentas de teste propostas para o repositório

| Ferramenta | Estado | Aplicação |
| --- | --- | --- |
| JUnit 5, Mockito, MockMvc, Spring Test | Já presentes | Domínio, casos de uso, contratos HTTP e filtros. |
| Testcontainers Oracle Free | Módulo Oracle ainda ausente; infraestrutura Testcontainers já presente | Flyway/JPA/constraints em Oracle descartável. Confirmar artefato compatível com a versão 1.21.4 atual, sem atualizar toda a stack. |
| Vitest + Testing Library | Já presentes | Componentes, sessão, cliente HTTP e tratamento de erro. |
| Playwright Test | Ausente | Jornadas com navegador, frontend compilado, nginx e backend reais; relatórios e traces. |
| Relatórios de cobertura | Sem JaCoCo/configuração de limiar encontrada | Apoiar análise de lacunas; não usar percentual como substituto dos cenários. Adição depende da aprovação do plano. |

Playwright permite iniciar múltiplos servidores e executar testes em CI.
Fontes oficiais: [servidores](https://playwright.dev/docs/test-webserver) e
[CI](https://playwright.dev/docs/ci). A documentação da versão local do Next
também recomenda testes E2E sobre o build de produção:
`_frontend/node_modules/next/dist/docs/01-app/02-guides/testing/playwright.md`.

Oracle Free fornece um módulo de integração no Testcontainers. Ele não
comprova wallet, rede ou IAM da Autonomous Database. Fontes:
[módulo Oracle](https://java.testcontainers.org/modules/databases/oraclefree/)
e [fonte da versão 1.21.4](https://github.com/testcontainers/testcontainers-java/tree/1.21.4/modules/oracle-free).

## Recursos pesquisados sem necessidade imediata

PostHog apareceu no catálogo e pode ajudar posteriormente com erros e
telemetria de produção. Não está instalado. Sua adoção exigiria definir conta,
dados coletados e integração. Não é pré-requisito deste plano.

Vanta, Floot, Replit, Vercel e conectores de navegação apareceram nas buscas
amplas, mas não resolvem uma lacuna específica da suíte desta stack. Não há
recomendação de migração de plataforma ou instalação desses recursos.

## Fontes do processo

- [TLC](https://agent-skills.techleads.club/tlc-spec-driven/), versão da skill carregada: 3.3.0.
- Skills locais de Superpowers e Codex Security, disponibilizadas nesta sessão.
- Catálogo de plugins da sessão, com indicação `installed` por resultado.
- [Spring Boot 3.2.3: testes](https://docs.spring.io/spring-boot/docs/3.2.3/reference/html/features.html#features.testing).

Nenhum plugin foi instalado, removido ou reconfigurado durante a pesquisa.

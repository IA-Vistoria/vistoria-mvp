# Desenho da validação

**Status:** Abordagem aprovada para execução local em 2026-10-08.
**Spec:** `spec.md`. Estado e convenções: `.specs/STATE.md`, `_backend/AGENTS.md`
e `_frontend/AGENTS.md`. A abordagem híbrida foi aprovada em AD-001; alterações preservam a arquitetura atual.

## Architecture Overview

Recomendação: ampliar a suíte existente em camadas, com integração de verdade
e uma pequena suíte crítica de navegador. O alvo é encontrar falhas nos limites
entre componentes, além dos erros locais de regra.

| Abordagem | Benefício | Limitação | Recomendação |
| --- | --- | --- | --- |
| Híbrida, isolamento local/CI e smoke real separado | Unitários rápidos; prova de persistência; dialeto Oracle; jornada por proxy; operação externa verificável | Requer Java, Docker, fixtures e um runner de qualidade | Recomendada. |
| Ampliar apenas unitários e HTTP com mocks | Setup pequeno e diagnóstico rápido | Continua sem comprovar banco, eventos depois do commit, durabilidade e deploy | Insuficiente para o objetivo completo. |
| Executar toda suíte contra os serviços de produção | Ambiente externo real | Dados compartilhados, custo de IA, falhas externas e difícil reprodução | Reservar a smoke dirigida e autorizada. |

```mermaid
flowchart TD
    SPEC[Contratos e cenários] --> UNIT[JUnit e Vitest]
    SPEC --> HTTP[HTTP com filtros e aplicação reais]
    HTTP --> H2[H2 descartável, testes rápidos]
    HTTP --> ORACLE[Oracle Free descartável, Flyway e JPA]
    HTTP --> FILES[Arquivos temporários reais]
    HTTP --> BORDAS[Dublês somente Google, IA e email]
    SPEC --> E2E[Playwright, frontend compilado e nginx]
    E2E --> HTTP
    UNIT --> CI[Checks do commit exato]
    ORACLE --> CI
    E2E --> CI
    CI --> VER[Verificador independente e mutações]
    VER --> RELEASE[Decisão de release]
    RELEASE --> SMOKE[Smoke real autorizada]
```

## Code Reuse Analysis

| Componente existente | Uso |
| --- | --- |
| JUnit/Mockito/MockMvc, DTO tests e testes de domínio | Ampliar cenários realmente faltantes; preservar cobertura útil. |
| JwtService, handlers RFC 9457, SecurityConfig | Usar implementação real nos fluxos HTTP; JWT real na chamada protegida seguinte. |
| Flyway e JPA, migrations Oracle/H2 | Testar as duas seleções de migrations; não editar migration aplicada. |
| StorageService/LocalStorageService | Arquivos reais em `@TempDir`; falhas de I/O controladas. |
| GoogleTokenVerifier e IaIntegrationService | Isolar chamadas externas sem mockar o caso de uso inteiro. |
| Fixtures de IA e testes do parser/calculador/PDF | Dados válidos e inválidos conhecidos; manter associações entre foto, achado e ambiente. |
| Vitest/Testing Library/apiFetch | Testar ambos os valores de base API e estados de erro/expiração. |
| Docker Compose/nginx existentes | Montar configuração equivalente em stack descartável, com nomes/portas/volumes próprios. |

## Components

1. **Manifesto de contratos e cobertura:** matriz endpoint/ação → requisito → cenário → teste → resultado. Um inventário extraído do código detecta rota nova ainda sem classificação. Não exige gerar OpenAPI como dependência da primeira fase.
2. **Integração HTTP completa:** Spring Boot e filtros reais, repositórios reais, banco isolado e JWT válido. Não usar `WithMockUser` como única prova de login; mantê-lo onde testa somente autorização de um slice.
3. **Oracle isolado:** Testcontainers compatível com 1.21.4, imagem com versão fixada, Flyway Oracle e `ddl-auto=validate`; usuário de teste. Validar disponibilidade de imagem na arquitetura do Mac/CI antes de fixar o plano de execução. Se local não suportar, usar executor isolado compatível, nunca trocar silenciosamente para H2.
4. **Eventos e transações:** testar `AFTER_COMMIT` com commit real. Métodos de teste com rollback automático não podem impedir eventos e ainda simular sucesso. Usar polling de estado com deadline, sem sleeps arbitrários. Falha e repetição devem ser persistidas e observáveis.
5. **Integrações externas controladas:** fake/stub de IA com sucesso, timeout, throttling, JSON inválido e falha permanente; tokens Google/certificados de teste para assinatura e audiência, com transporte de rede controlado; email em caixa local de teste quando a recuperação for aprovada. Nenhum bypass ativo em produção.
6. **E2E de produção local:** Next compilado com base `/api`, nginx real, backend real e banco/volume descartáveis. Testes não interceptam as próprias rotas do app para fabricar sucesso. Dublês ficam apenas nas integrações externas. Contas únicas por teste/worker; traces em falha, screenshots e console/rede relevantes sem tokens.
7. **Qualidade e deploy:** pipeline de qualidade distinto do runner que acessa produção. Os checks abrangem o SHA que o deploy utilizará; o workflow deve fazer checkout desse SHA, pois hoje um fetch da main pode obter outro commit. Não basta testar o commit A e publicar o B. Verificar checks obrigatórios e políticas remotas somente após autorização.

## Error Handling Strategy

| Situação | Resultado a verificar |
| --- | --- |
| JSON malformado | 400, mensagem segura e contrato RFC 9457. |
| Bean Validation | 422, campos e pointers corretos. |
| Falta/expiração de JWT | 401 também no filtro; cliente limpa sessão nas chamadas autenticadas. |
| Perfil/dono inválido | 403; nenhuma foto/relatório/dado de outro cliente. |
| Não encontrado | 404 conforme exceção de recurso. |
| Conflito/versão/estado | 409 somente para conflitos conhecidos. |
| CORS externo negado | Negar; confirmar que o frontend trata resposta não JSON sem expor conteúdo interno. |
| IA falha | Estado de falha real; retry limitado conforme contrato; nenhum relatório fabricado. |
| Banco/storage falha | Operação não declarada concluída; compensação/recuperação verificável. |
| Photo/PDF missing | Contrato explícito; PDF tolerante a foto indisponível quando já previsto e testado. |

## Risks & Concerns

| Concern | Location | Impact | Mitigation |
| --- | --- | --- | --- |
| Origem de produção ausente | `application.properties:39`, `.github/workflows/deploy.yml:84` | Bloqueia acesso no navegador | T3 usa configuração efetivamente gerada. |
| Base API relativa | `_frontend/src/lib/api.ts:127` | Helper de blob lança Invalid URL | T4 reproduz e testa os dois ambientes. |
| Uploads sem mount no template | `_infra/ansible/roles/app/templates/docker-compose.yml.j2:37` | Risco de perda por recriação | T5 confirma montagem efetiva; prova em stack local antes de qualquer mudança remota. |
| Falso sentido de integração | `VistoriaControllerTest.java:65` | App/banco/async podem falhar com testes HTTP verdes | Endpoints recebem testes com aplicação e dados reais. |
| Falta de Oracle automatizado | `PostgreSqlMigrationIntegrationTest.java:24` | H2 não comprova mapping/dialeto | T27 suite Oracle sem reviver teste de dialeto abandonado. |
| Build ignora testes e deploy segue main móvel | `_backend/Dockerfile:7`, `.github/workflows/deploy.yml:43` | Deploy pode implantar regressão ou SHA não verificado | T6/T44 checks e deploy no SHA exato. |
| Recuperação inexistente | `AuthForm.tsx:204` | Usuário sem acesso não tem caminho funcional | T37 fecha contrato antes da implementação condicional. |
| Promessa de entrega externa | `RelatorioScreen.tsx:82`, `VistoriaService.java:279` | Usuário acredita em envio que o código não prova | T36 resolve a semântica com o produto. |
| Produção no mesmo host do runner | `.github/workflows/deploy.yml:16` | Testes pesados/falhas afetam serviço real | Runner de qualidade isolado, sem wallet/secrets de produção. |
| Debug sem histórico estruturado | `.github/workflows/debug-logs.yml:24` | Difícil comparar falhas ponta a ponta | Evidência com request/correlação, status e SHA; sem payload sensível. |

## Recuperação de senha, trilha condicional

Se o usuário optar por incluí-la, T37 produz subespecificação e resolve antes
de T38: provider de email, remetente/domínio, URLs públicas, TTL, uso único,
limites de solicitação, conta Google exclusiva, revogação dos JWT anteriores
e falha de entrega. As escolhas precisam de aprovação; não escolher um
provider pago nesta etapa.

Proposta para discussão: token aleatório de alta entropia armazenado como
hash, validade de 30 minutos, consumo atômico uma vez, mesma resposta pública
para email existente/inexistente, nova senha BCrypt e retorno ao login.
Expiração/concorrência usam Clock nos testes. A política de JWT anteriores
precisa de desenho próprio, pois o JWT atual é stateless e não há mecanismo
de revogação a reaproveitar confirmado no código lido.

Todos os detalhes acima são propostas, não contratos aprovados. A suíte de
email local prova o fluxo; entrega real pelo provider só entra em smoke
autorizada. Google exclusivo deve manter recuperação pelo Google, sem
transformar a conta em LOCAL silenciosamente.

## Tech Decisions

- Manter Java 21, Spring Boot 3.2.3 e o Next instalado; conferir APIs no código/docs locais e Context7.
- Camada rápida com H2; Oracle é obrigatório para afirmar compatibilidade com o banco-alvo.
- Chromium para gate crítico inicial; WebKit/viewport móvel para regressão; Firefox em execução completa conforme orçamento de runner. Câmera física depende de UAT em dispositivo real.
- Usar relatórios de cobertura para orientar análise, e mutações dirigidas para comprovar que testes detectam falhas críticas.
- Não definir um percentual arbitrário antes do baseline; cobrir critérios, bordas e caminhos de falha de cada tarefa.

## Evidência e aceite

Cada problema terá reprodução, causa confirmada ou hipótese explícita,
severidade, requisito, correção pequena e evidência da regressão. Resultados
usam `passou`, `falhou`, `não executado`, `ausente` ou `pendente de decisão`.

Na entrega: mapa dos 20 endpoints, jornadas das 16 páginas (incluindo recuperação), resultado Oracle,
relatórios de CI/E2E, diff dos commits e verificação independente. Smoke
real não é substituída por mock, e execução real não substitui suíte isolada.

## Remoção de engenharia (AD-006)

O modelo ativo usa somente ROLE_CLIENTE e cinco estados de vistoria. Cadastro
recebe nome/email/senha; campos extras de payload antigo são ignorados e não
concedem privilégio. V14 usa SQL compartilhado: primeiro arquiva os campos
originais, depois converte os estados e remove as colunas. As tabelas de
histórico não possuem entidade/API. Um rollback de aplicação antiga requer
backup ou migration corretiva, pois o schema ativo mudou. T47 valida upgrade
real de V13 em H2 e Oracle, além de indisponibilidade das rotas antigas.

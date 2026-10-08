# Autenticação pelo domínio de produção

## Problem Statement

O login Google, o login com senha e o cadastro recebem `403 Invalid CORS request`
ao serem enviados pelo navegador em `https://vistoria-app.com`. O filtro CORS
rejeita a origem antes do controller porque a configuração de produção não
inclui o domínio público. Sem o cabeçalho `Origin`, a mesma rota Google devolve
`401 application/problem+json` para um token inválido, confirmando a fronteira.

Evidência: GitHub Actions, execução `37721652554`, e reprodução HTTP em
2026-10-08. A mesma execução confirma Oracle real, schema na versão 12 e
13 migrations validadas. O PR #10 já está mergeado.

## Goals

- Corrigir a origem permitida no deploy real pelo runner self-hosted.
- Preservar a restrição de origem e os contratos de autenticação existentes.
- Impedir que um futuro deploy via Ansible reintroduza a falha.

## Out of Scope

| Feature | Reason |
| --- | --- |
| Object Storage real | Próxima feature do handoff; será tratada após validar o login em produção. |
| Desligar modo demo | Depende do momento de uso do produto; não corrige CORS. |
| Rate limiting e novo contrato de rejeição CORS | Trabalhos próprios; a correção mantém a política atual para origens externas. |
| Mudança em JWT, verificação Google, banco ou dependências | Não há evidência de falha nesses componentes para o erro reproduzido. |
| Publicação e novo deploy nesta aprovação | A aprovação desta especificação cobre implementação e commits locais; publicação precisa de autorização explícita. |

## Assumptions & Open Questions

| Assumption / decision | Chosen default | Rationale | Confirmed? |
| --- | --- | --- | --- |
| Origem de produção | `https://vistoria-app.com` | Domínio informado pelo usuário e presente nos logs reais. | Sim, handoff |
| Configuração do runner | Gravar `CORS_ALLOWED_ORIGINS` no `.env` da VM com esse domínio como padrão; aceitar `vars.CORS_ALLOWED_ORIGINS` quando preenchida. | O workflow é o mecanismo de produção atual e já atualiza Google e Oracle nesse arquivo. | Proposto |
| Configuração Ansible | Acrescentar `app_cors_allowed_origins` com o mesmo padrão e renderizar no `.env`. | Mantém as duas formas de deploy coerentes. | Proposto |
| Rejeição de outras origens | Manter `403` sem `Access-Control-Allow-Origin`. | Preserva a fronteira atual sem liberar wildcard. | Sim, contrato existente |
| Validação Google automatizada | Usar verificador fake nos testes, mantendo aplicação, persistência e filtros reais. | Os testes não enviam credenciais ao Google nem usam Oracle real. | Sim, AGENTS.md |
| Confirmação em produção | Repetir tentativa real Google após deploy autorizado. | A correção local não comprova o sucesso da autenticação externa em produção. | Proposto |

**Open questions:** none — decisões restantes registradas como propostas acima.

## User Stories

### P1: Autenticar pelo domínio público

Como cliente, quero entrar ou me cadastrar pelo site para acessar minhas
vistorias. Prioridade P1 porque a falha impede o uso do app.

**Acceptance Criteria:**

1. WHEN o runner executa o passo que gera o `.env` sem variável de origem definida THEN o deploy SHALL gravar `CORS_ALLOWED_ORIGINS=https://vistoria-app.com` exatamente uma vez. **CORS-01**
2. WHEN o runner repete esse passo com uma origem explicitamente configurada THEN o deploy SHALL substituir a linha anterior pelo valor informado e preservar as demais configurações do arquivo. **CORS-02**
3. WHEN o Ansible gera o `.env` com seus valores padrão THEN o template SHALL incluir `CORS_ALLOWED_ORIGINS=https://vistoria-app.com`. **CORS-03**
4. WHEN uma requisição Google tem origem `https://vistoria-app.com` e identidade verificada válida THEN a API SHALL devolver `200`, token JWT verificável e o identificador da conta persistida. **CORS-04**
5. IF o token Google recebido dessa origem for inválido THEN a API SHALL devolver `401 application/problem+json` com `type=urn:vistoria:problem:unauthorized`. **CORS-05**
6. WHEN um preflight dessa origem solicita POST nas rotas `/api/auth/google`, `/api/auth/login` ou `/api/auth/register` THEN a API SHALL devolver `200` e `Access-Control-Allow-Origin=https://vistoria-app.com`. **CORS-06**
7. IF a origem for `https://origem-nao-permitida.test` THEN a API SHALL devolver `403` sem `Access-Control-Allow-Origin`. **CORS-07**

**Independent Test:** executar o passo do workflow em diretório temporário com
valores fictícios, alimentar a configuração resultante nos testes Spring e
verificar HTTP, JWT e conta persistida. Conferir também a renderização Ansible.

## Edge Cases

Os critérios CORS-01, CORS-02, CORS-05 e CORS-07 cobrem variável ausente,
redeploy, token inválido e origem não permitida. Dimensões presentes: validação
de entrada, falha de autenticação, fronteira de acesso e idempotência do deploy.
Demais dimensões não se aplicam a esta correção de configuração.

## Requirement Traceability

| Requirement ID | Story | Phase | Status |
| --- | --- | --- | --- |
| CORS-01 | P1: Autenticar pelo domínio público | Specify | Pending |
| CORS-02 | P1: Autenticar pelo domínio público | Specify | Pending |
| CORS-03 | P1: Autenticar pelo domínio público | Specify | Pending |
| CORS-04 | P1: Autenticar pelo domínio público | Specify | Pending |
| CORS-05 | P1: Autenticar pelo domínio público | Specify | Pending |
| CORS-06 | P1: Autenticar pelo domínio público | Specify | Pending |
| CORS-07 | P1: Autenticar pelo domínio público | Specify | Pending |

## Success Criteria

- Configuração gerada permite somente as origens definidas.
- Testes detectam a remoção da origem de produção e a liberação de origem externa.
- Verificador independente aprova os critérios com evidências `arquivo:linha`.
- Validação real do Google em produção permanece pendente até deploy autorizado.

## Execução prevista

Escopo médio, sem arquitetura nova. Design e Tasks formais dispensados.

1. Corrigir configuração do runner e Ansible; incluir regressão baseada no `.env` gerado e testes HTTP com filtros e persistência reais; gate: suíte Maven.
2. Atualizar as afirmações de produção no README e na documentação de deploy; gate: revisão contra os logs e configuração final.
3. Executar verificação independente com mutações em cópia temporária e registrar o resultado.

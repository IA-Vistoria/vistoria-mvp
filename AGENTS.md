# Contrato raiz dos agentes — Vistoria MVP

Este arquivo coordena todo o repositório. Regras mais próximas do arquivo alterado
complementam este contrato; não anulam decisões vigentes em `.specs/`.

## Ordem de precedência

1. Pedido explícito e atual do usuário.
2. Spec da feature e decisões vigentes em `.specs/STATE.md`.
3. `AGENTS.md` mais próximo do arquivo alterado.
4. Skills aplicáveis à tarefa.
5. Convenções gerais da linguagem ou framework.

Se duas fontes divergirem, siga a de maior precedência e registre a decisão na spec
ou no handoff. Não transforme silêncio de uma fonte em autorização para ampliar o
escopo.

## Protocolo inicial

Antes de editar:

1. Leia o pedido e confira `git status --short --branch`.
2. Leia este arquivo e o `AGENTS.md` mais próximo.
3. Leia `.specs/STATE.md` e a feature relevante em `.specs/features/`.
4. Trate `.specs/` como fonte de verdade de escopo, critérios e decisões.
5. Carregue somente a coordenadora e os complementos necessários da matriz abaixo.
6. Preserve mudanças existentes ou simultâneas; pare apenas se houver sobreposição
   real no mesmo arquivo ou decisão incompatível.

Não edite `.specs/LESSONS.md` manualmente. Lições são registradas pelo fluxo TLC.

## Matriz de ativação

| Situação | Coordenadora | Complementos quando necessários |
|---|---|---|
| Início de conversa | `using-superpowers` | — |
| Feature ou decisão arquitetural | `brainstorming` e `tlc-spec-driven` | `writing-plans`, depois `executing-plans` |
| Bug, teste falhando ou comportamento inesperado | `systematic-debugging` | `test-driven-development` |
| Backend Java/Spring/JPA/SQL/Flyway | `pipeline-revisao-backend` | `revisor-spring-sql` |
| Frontend React/Next.js/TypeScript | `pipeline-revisao-frontend` | `frontend-design`, `vercel-react-best-practices` |
| README do backend | `readme-java` | — |
| Antes de declarar conclusão | `verification-before-completion` | — |

Use uma única coordenadora por domínio. Skills complementares acrescentam uma
especialidade; não criam um segundo fluxo de TDD, especificação, depuração ou review.

## Fluxo governado por `.specs/`

Mudança funcional ou arquitetural relevante segue:

`brainstorming → tlc-spec-driven → spec.md → design.md → tasks.md → execução → validation.md`

- Critérios de aceite devem ser observáveis e rastreáveis para tarefas e testes.
- `tasks.md` define dependências, RED, GREEN e gates.
- Alteração de escopo durante a execução volta à spec antes do código.
- Evidência real entra em `validation.md`; intenção ou leitura do diff não é prova.
- Não marque item concluído sem executar o comando que o comprova.

## Autonomia local contínua

Depois que o usuário define e autoriza o objetivo, o agente deve seguir de forma
contínua pelas fases locais sem pedir nova aprovação para cada spec, plano, edição,
teste ou commit local, desde que o escopo não mude materialmente.

Estão incluídos nessa autorização local:

- leitura e edição dentro do workspace;
- criação e atualização de artefatos em `.specs/`;
- instalação já prevista pelo plano dentro do projeto;
- comandos de build, lint, typecheck e testes;
- commits locais, depois dos respectivos gates.

Uma nova confirmação só é necessária para mudança material de escopo ou para os
efeitos externos e destrutivos listados adiante. Não use perguntas de rotina como
substituto de uma decisão técnica reversível.

## Backend, banco e migrations

Dentro de `_backend/`, siga também `_backend/AGENTS.md`.

- No macOS, prefira `./mvnw`; use `mvn` apenas se o wrapper realmente não puder ser
  obtido e registre a limitação.
- Antes de testes backend, neutralize `JWT_SECRET` externo quando o contrato de teste
  exigir: `env -u JWT_SECRET ./mvnw ...`.
- Migration aplicada nunca é reescrita; correção usa nova versão.
- H2 com `MODE=Oracle` é feedback local, não prova compatibilidade com Oracle.
- SQL específico deve permanecer nas pastas por fornecedor já adotadas pelo projeto.
- Testes nunca chamam OCI real; use provider mock e fixtures determinísticas.
- Nunca execute migration ou comando mutável em banco de produção sem autorização
  explícita e específica para o ambiente e o comando.

## Frontend

Dentro de `_frontend/`, siga também `_frontend/AGENTS.md` e a documentação da versão
instalada em `_frontend/node_modules/next/dist/docs/` antes de assumir APIs do Next.js.

- Preserve a referência visual em `prototipo/v1/` e os contratos de acessibilidade.
- Mudança visual usa `frontend-design`; código React/Next usa também
  `vercel-react-best-practices`.
- Não introduza shadcn ou outra biblioteca de componentes sem uma decisão explícita;
  o projeto atual não possui `components.json`.

## TDD, depuração e qualidade

- Mudança de comportamento começa com teste que falha pela razão esperada.
- Corrija a causa raiz; não enfraqueça, apague ou torne o teste menos discriminante.
- Use testes direcionados durante RED/GREEN e rode o gate proporcional ao alcance.
- O gate integrado canônico é `bash scripts/check-quality.sh`.
- Para mudança somente de configuração de agentes, use o verificador próprio e os
  testes de infraestrutura; não alegue que o gate de produto rodou quando não rodou.
- Antes de concluir, use `verification-before-completion` e leia a saída completa dos
  comandos relevantes.

## Operações que continuam protegidas

O preset local mais autônomo não concede autorização para:

- `git push`, criação ou merge de PR, release ou publicação;
- deploy, acesso SSH/SCP, OCI ou alteração de infraestrutura externa;
- migration, DDL/DML ou manutenção em banco de produção;
- force-push, `git reset --hard`, `git clean`, exclusão recursiva ampla ou `sudo`;
- leitura ou escrita de credenciais, chaves, wallets ou arquivos fora do escopo;
- contornar CI, TLS, controles de segurança ou testes obrigatórios.

Essas ações exigem autorização explícita no momento apropriado ou ficam bloqueadas
pela política do AntiGravity. Autorizações históricas em `.specs/STATE.md` valem
somente nos limites escritos na própria decisão.

## Paralelização e preservação

- Não crie subagente, chat paralelo ou novo worktree sem autorização explícita do
  usuário.
- Quando autorizado, dê a cada executor base conhecida, arquivos sem sobreposição e
  critérios verificáveis; o coordenador revisa conflitos e revalida o conjunto.
- Nunca descarte, reverta, sobrescreva ou inclua em commit mudanças alheias.
- Antes de cada commit, confira o diff e adicione somente arquivos da entrega lógica.

## Evidência de conclusão

Uma entrega só pode ser chamada de pronta quando:

1. os critérios aplicáveis possuem evidência;
2. os testes e gates correspondentes foram executados e passaram;
3. limitações e verificações não executadas estão declaradas;
4. o diff não contém trabalho alheio;
5. nenhuma ação externa foi inferida a partir de autorização local.

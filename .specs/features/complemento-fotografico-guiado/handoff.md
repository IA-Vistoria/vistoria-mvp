# Handoff — complemento fotográfico e clareza

Data: 14/10/2026. Entrega local preservada; publicação/deploy agora autorizados
por pedido posterior do usuário nesta retomada. Ver publication.md.

## Onde continuar

- Branch: `claude/complemento-fotografico`.
- Worktree: `.claude/worktrees/handoff-ia-vistoria-recovery-717587` dentro do
  checkout principal. Não executar a retomada na branch principal por engano.
- Base recuperada `12d59ae`: C01–C12/U01–U04 já commitadas pelo Claude.
- Correções finais `b3a0959`: alvo do achado, ciência da comparação, modais,
  ciclo de vida Oracle e contratos E2E. Commit documental seguinte fecha C13/U05
  no escopo local, com pendências manuais expressas (usar `git log -3`).
- Ler `validation.md`, `execution.md`, `tasks.md` e
  `../clareza-jornada-cliente/validation.md`. Não repetir tarefas de código.

## Resultado comprovado

Gate canônico exit0: backend 1010 contabilizados/1 skip/0 falhas, Vitest 582×2,
lint/typegen/tsc/build, infra78. Oracle local: 18 ITs pass e fork encerra limpo.
Browser completo: 237 pass/1 skip em desktop/mobile, falha e Google controlados.
Inspeção manual do detalhe vinculado e fechamento parcial; PDF16 páginas conferidas.
Detalhamento e logs temporários em validation.md; não são métricas de precisão real.

## Próximo passo real

Não falta implementar novamente C01–C12/U01–U04. U05 mantém item manual parcialmente
aberto: leitor de tela, zoom200%, câmera física e casos manuais listados na validação.
Combinar homologação com o usuário. Push/PR e deploy pelo CI/CD foram autorizados
posteriormente nesta sessão; antes de usar provider real ou ativar flag, obter
autorização específica. Não contornar gates para cumprir o pedido de deploy.
Default de complemento permanece false. Política continua rascunho, sem revisão legal.

## Preservação

Checkout principal tem mudanças alheias e permanece intocado. Sem push/deploy,
provider pago, wallets/credenciais lidos, novos agentes ou worktrees.
node_modules/ raiz preexistente e graphify-out/ continuam untracked e fora de commits.
Grafo deste branch atualizado por AST; SQL/Terraform e fontes semânticas não cobertos.
Não remover o worktree do Claude: os commits e documentos locais devem continuar aqui.
Stacks locais 8180/8181 preexistentes preservadas; stacks próprias do gate são
descartáveis, não são ambiente publicado.

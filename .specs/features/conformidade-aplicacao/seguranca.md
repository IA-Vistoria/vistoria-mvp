# T42: segurança do MVP e riscos residuais

Revisão Codex Security concluída em 2026-10-08, scan
`28982d24-5844-4956-9fc7-59a046cad9fc`. O relatório nativo é o artefato
canônico; este documento registra o resultado e os planos para o projeto.

[Relatório nativo](/Users/teste/.codex/state/plugins/codex-security/scans/vistoria-mvp/ccd5203d7e892dae1a4905d3f80f41f718fb11b3_20261008T052024Z_mvmgx4ps/report.md).
Manifesto, cobertura, modelo e evidências ficam no mesmo diretório.
O artefato é local; não se presume disponível em outra máquina.

## Cobertura e limites

Baseline independente:105 arquivos integralmente revistos; investigador
focado:64; união117, sem somar sobreposições. Arquitetura91 arquivos/485
âncoras descreve fronteiras e não conta como auditoria integral. Inventário
552 no checkpoint e435 restantes listados em `artifacts/remaining-coverage.json`.
Cobertura **parcial**, sem alegação de zero vulnerabilidades ou revisão
exaustiva. Snapshot inicial `ccd5203`; a árvore mudou e os controles
T49–T55 foram reconciliados por fonte e regressão até `8f1af6e`.
O host registra esse HEAD mutável; não é um scan imutável do SHA final da PR.

Sem requests de ataque em produção, carga/OOM, tentativa de senha, leitura
de wallet/env/segredo, SMTP externo ou inferência paga. TLS/firewall da
origem, cotas externas e configuração produtiva não foram inspecionados.
HTTPS público via Cloudflare informado pelo usuário foi conservado como
contraprova; o relatório não afirma que esse HTTPS esteja quebrado.

## Controles conferidos

1. JWT exige assinatura/TTL e conta persistida, email e authVersion atuais;
   token ausente/inválido/antigo rejeitado, ProblemDetail nos filtros.
2. Vistoria, foto, ambiente, categoria, análise e PDF exigem cliente/dono;
   consultas e mutações negam recursos de outro cliente.
3. CORS rejeita origem não permitida; configuração produtiva é gerada pelo
   workflow/updater, sem wildcard com credenciais.
4. Upload limita7MiB, assinatura e dimensões antes de gravar/decodificar;
   rollback/flush falho compensa bytes, eventos são pós-commit.
5. Google valida assinatura, issuer, audience, expiração e email verificado;
   conta LOCAL com mesmo email recebe409 sem associação/JWT (T51).
6. Demo desligado nega senha/JWT mesmo em banco persistido, sem apagar
   contas/fotos; endereço reservado não pode ser registrado (T52).
7. Recuperação usa SecureRandom/hash/TTL/consumo atômico; SMTP ocorre fora
   da transação/resposta e a mesma fila precede lookup de todos os emails.
8. T55 fixa authVersion de emissão: reset vencedor revoga irmãos/JWT/senha
   antiga; outro cliente e novo link funcionam; V15 preserva registros.
9. Release confere gate/checkout/container do SHA aprovado, readiness e
   durabilidade. CI/VM reais permanecem gates separados antes do aceite.

Evidência funcional integrada: `bash scripts/check-quality.sh` exit0,
624 backend/623 aprovados/1skip histórico, frontend63 em cada base,
lint/tipos/build, infra33; `./mvnw -Poracle-it verify` exit0, mesmos624
e16IT verdes. Logsquality3/oracle2 descritos em execucao-integracao-final.md.
`PasswordRecoveryAcceptanceTest.java:329` exige400 no link irmão e
`:334` exige401 para JWT anterior; `:369` exige204/400 na corrida.
Browser4 histórico falhou no envio de contexto de revisão, sem relação demonstrada com os controles acima. Browser5 posterior passou62/62;T56 permanece inconclusivo em acompanhamento, sem alegação de correção. Quality4/Oracle3 posteriores passaram625/624+1skip e17IT. Verificador fresh ce046c1 PASS local com5mutantesmortos; CI/deploy finais são gates separados.

## Achados residuais e plano

Não há P0/P1 confirmado nas superfícies revisadas. Cinco achados P2/medium
permanecem, com contraprovas e alcance condicionais no relatório canônico.
Responsável pelos cinco: mantenedor do Vistoria MVP. A sequência abaixo
define implementação/validação posterior, sem declarar correções concluídas.

| Achado | Controle ausente e plano | Validação necessária |
| --- | --- | --- |
| HTTP na origem fornecida | Confirmar TLS Cloudflare→origem, restringir ingresso aos proxies autorizados e impedir transporte direto de credenciais por HTTP | Configuração efetiva de TLS/firewall/redirect e requests benignos sem credenciais; não usar apenas existência de domínio HTTPS como prova |
| Tentativas de login sem quota | Orçamento por conta/IP confiável com atraso/janela, respostas neutras e sem bloqueio permanente acionável por terceiro | Repetição, concorrência, expiração e recuperação da janela, dois clientes e headers de proxy forjados |
| Fotos/análises sem quota total | Reservar atomicamente orçamento por conta/global de arquivos/bytes/análises antes de gravar; limitar reanálise e preservar resultado inalterado | Concorrência, limite ultrapassado sem efeitos parciais, falha/rollback, orçamento do provedor efetivo |
| PDF com memória acumulada | Conferir quantidade/bytes antes de carregar, ler somente fotos necessárias e limitar retenção por relatório | Entradas pequenas que excedem orçamento lógico, fallback e concorrência; sem provocar OOM |
| POC lê upload antes do limite | Se reativada, leitura streaming limitada e porta interna/proxy autenticado; não se presume ativa no MVP | Corpo limitado, recusa antes do consumo integral, autenticação e ingresso efetivos |

Dependabot/npm audit também aponta `braces` no tooling ESLint; advisory
GHSA-vfj7-8cjw-p6xm sem versão corrigida no gate T48. Runtime omit-dev não
tem advisory aberto nessa execução. Plano: manter entradas de tooling
confiáveis e acompanhar correção upstream; nenhum audit-fix/override ou
downgrade do Next foi aplicado. A vulnerabilidade de instalação Playwright
foi corrigida em1.55.1 e o navegador passou antes do conflito atual.

Gate desta tarefa: revisão/evidência/preservação de candidatos e relatório
nativo concluídos; achados P2 têm responsável/plano. Aceite global depende
do verificador independente, E2E final, CI e deploy do SHA correto.

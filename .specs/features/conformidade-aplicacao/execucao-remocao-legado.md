# T47 — remover engenharia do MVP sem perder dados

Data: 2026-10-08. Remoção explicitamente aprovada pelo usuário (AD-006).
A jornada vigente é cliente, captura, IA, verificação e relatório. Cadastro
recebe nome/email/senha e cria somente ROLE_CLIENTE. Papel, CREA, convite,
parecer, fila e os três estados profissionais saem do modelo ativo.
CONCLUIDA da análise individual continua existindo.

## Prova funcional e de dados

- `RegisterIntegrationTest`: payloads antigos ROLE_ENGENHEIRO/ROLE_ADMIN não
  concedem privilégio; 201/422/400/409 e corrida de unicidade preservados.
- `ConsultaVistoriaIntegrationTest`: cinco estados atuais acessíveis somente
  pelo dono; outro cliente recebe403; token legado profissional recebe403.
- POST `/api/vistorias/{id}/analisar` recebe404 sem alteração; GET pendentes
  colide com ID e recebe400; filtros de estados retirados recebem400.
- V14 cria arquivos tb_usuario_legado/tb_vistoria_legado sem entidade/API,
  preserva perfil/CREA/dono/vínculo/parecer/status original e CLOB longos.
  Converte espera/devolução para REVISAO_PENDENTE e CONCLUIDA para
  RELATORIO_DISPONIVEL antes de retirar colunas. Fotos e IA são preservadas.
- `LegacyEngineerMigrationContract.java:32`: upgrade executa uma migration
  e termina na14; `:43` dono preservado; `:44` IA original preservada;
  `:45` URL da foto igual; `:48` CREA arquivado; `:54` parecer longo igual;
  `:75` nova execução aplica zero migrations. H2 e Oracle usam o mesmo contrato.

## Gates executados

| Comando/ambiente | Resultado |
| --- | --- |
| Focado autenticação/modelo/V14H2, `/tmp/vistoria-legacy-auth-gate.log` | 46/46; exit0 |
| Oracle Free real, V14upgrade+compatibilidade, `/tmp/vistoria-legacy-oracle.log` | 4/4; exit0; 14migrations e JPA validate |
| `bash scripts/check-quality.sh`, `/tmp/vistoria-final-quality-2.log` | 621backend total/620aprovados/1skip históricoPostgreSQL; frontend63 por base absoluta e/api; lint/tipos/build16páginas; infra33; exit0 |
| `bash scripts/check-browser.sh`, `/tmp/vistoria-final-browser-3.log` | 54comuns+2falhaIA+6Google =62/62 desktop/mobile; exit0 |

O gate conjunto contém também T48–T54 já integradas na árvore local; cada uma
mantém evidência própria. O warning de encerramento do fork Surefire no macOS
permanece explícito: thread dump Tomcat Acceptor/ShutdownHook aguardando socket,
sem falha das assertions; não é prova de shutdown limpo.

## Preservação e revisão

Foram retirados somente testes exclusivos da funcionalidade cancelada e
atualizados construtores/enum/DTO. Contratos de cliente, owner, storage,
concorrência, JSON e estados atuais permanecem e ganharam contraprovas do
legado. O IT pós-commit tinha fixture no schema antigo de observação IA e
storagePath fixo: foi alinhado ao contrato real mantendo assertions de
commit/rollback/retry/batch101; RED8/7falhas→GREEN8/8, log
`/tmp/vistoria-after-commit-green.log`.

Antes de aplicar V14 em produção, guardar backup do Oracle e das fotos e
verificar o runbook. Oracle DDL faz commit implícito; não prometer rollback
transacional. Recuperação exige backup ou migration corretiva que leia os
arquivos históricos. Esta execução usou bancos descartáveis, sem wallet ou
modificação manual da produção. Evidência local não atesta o deploy real.

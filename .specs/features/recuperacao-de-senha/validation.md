# Validação da preparação SMTP

PASS local independente T4 em2026-10-08, HEAD52d8b2687da25a90b845d97f91c7255b369569ab. Verificador distinto do autor; gate próprio629backend/628PASS+1skip histórico,65Vitest porbase,lint/types/build e53infra. Três mutantes mortos por assertions;17casos de controle aprovados após cada restauração. Dois probes adicionais para todas as12chaves/ausência de env aprovados.

Relatório completo em [execucao-smtp.md](execucao-smtp.md), seçãoT4. Hashes dos600arquivos/prefixo preservados; scratch removido. Provas próprias /tmp/vistoria-smtp-t4-fresh-kje3yau_/proof-summary.json,quality.log,sensor-results.json,cleanup.json.

Preparação local concluída. Ausência de CLIAnsible limita a prova a render/helper/consumerCompose, sem playbookreal. CI publicado ainda pendente. SMTP de produção não foi ativado nem testado; quota, domínio, credenciais, proxies e recebimento humano permanecem condições externas. Nenhuma alegação de Google/OCI/envio real ou de gratuidade da tenancy.

Evidência versionada: `_infra/tests/test_smtp_deploy.py:49` verifica os valores no container; `:64` preserva SMTP manual; `:73` e `:85` recusam ativação incompleta/insegura; `:153` verifica secrets no workflow; `:172` e `:181` verificam render e preservação Ansible; `:205` verifica senha literal. O parecer independente com gate e sensores está em `.specs/features/recuperacao-de-senha/execucao-smtp.md:97` e `:147`.

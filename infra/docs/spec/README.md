# Specs — o que ainda falta construir

Diferente de [`../architecture/`](../architecture/) (como o ambiente **está**
hoje), esta pasta guarda specs de trabalho **ainda não implementado**.

| Arquivo | Conteúdo | Status |
|---|---|---|
| [ansible.md](ansible.md) | Configuração da VM via Ansible (Docker, deploy do app, systemd) | Não iniciado — VM existe, mas está "pelada" |
| [backend.md](backend.md) | Implementação real do backend (`OciObjectStorageService`, `OciGenAiIntegrationService`, troca de Postgres por Autonomous DB) | Não iniciado — escopo do time de aplicação (`app/`) |

Quando um desses itens for implementado e validado no ambiente real, o
documento correspondente deve ser revisado e movido para
`../architecture/`, igual já aconteceu com `terraform.md`,
`ambiente-dev.md` e `protecao-de-custo.md`.

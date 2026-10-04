# Specs — o que ainda falta construir

Diferente de [`../architecture/`](../architecture/) (como o ambiente **está**
hoje), esta pasta guarda specs de trabalho **ainda não implementado ou em
andamento** — uma subpasta por pessoa, pra cada um poder propor uma spec
diferente sem conflitar com a dos outros.

| Pasta | De quem | Conteúdo |
|---|---|---|
| [joao/](joao/) | João (RM376236) | Infra: configuração da VM via Ansible, especificação do backend/frontend real |
| [vini/](vini/) | Vinícius (RM371636) | Interface "Lente Operacional" (direção visual, fluxo adaptativo de captura) |
| [cleivin/](cleivin/) | Cleivin (RM376917) | Vazia por enquanto |

Quando uma spec for implementada e validada no ambiente real, o documento
correspondente deve ser revisado e movido para `../architecture/`, igual já
aconteceu com `terraform.md`, `ambiente-dev.md` e `protecao-de-custo.md`.

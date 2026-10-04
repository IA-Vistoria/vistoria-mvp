# Documentação — Vistoria

Documentação única do monorepo, pra todo mundo usar o mesmo lugar. Único
`README.md` desta árvore — as subpastas não têm um próprio.

| Pasta | Conteúdo |
|---|---|
| [architecture/](architecture/) | Como o ambiente/produto **está** hoje (as-built): infra provisionada, proteção de custo, ambiente de dev, custos |
| [spec/joao/](spec/joao/) | Specs do João: Ansible, especificação do backend real |
| [spec/vini/](spec/vini/) | Specs do Vini: interface "Lente Operacional" (design, handoff do Figma, planos) |
| [spec/cleivin/](spec/cleivin/) | Vazia por enquanto |

`spec/` guarda trabalho ainda não implementado ou em andamento — uma
subpasta por pessoa, pra cada um propor uma spec diferente sem conflitar
com a dos outros. Quando uma spec for implementada e validada no ambiente
real, o documento correspondente deve ser revisado e movido para
`architecture/`, igual já aconteceu com `terraform.md`, `ambiente-dev.md` e
`protecao-de-custo.md`.

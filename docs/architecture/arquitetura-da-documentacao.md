# Arquitetura da documentação — Vistoria

Documentação única do monorepo, pra todo mundo usar o mesmo lugar. Explica
como esta árvore (`docs/`) está organizada.

| Pasta | Conteúdo |
|---|---|
| [./](./) (esta pasta) | Como o ambiente/produto **está** hoje (as-built): infra provisionada, proteção de custo, ambiente de dev, custos |
| [../spec/joao/](../spec/joao/) | Specs do João |
| [../spec/vini/](../spec/vini/) | Specs do Vini |
| [../spec/cleivin/](../spec/cleivin/) | Specs do Cleivin |
| [../screenshots/](../screenshots/) | Imagens usadas nos READMEs |

`../spec/` guarda trabalho ainda não implementado ou em andamento — uma
subpasta por pessoa, pra cada um propor uma spec diferente sem conflitar
com a dos outros. Quando uma spec for implementada e validada no ambiente
real, o documento correspondente deve ser revisado e movido pra cá, igual
já aconteceu com `terraform.md`, `ambiente-dev.md` e `protecao-de-custo.md`.

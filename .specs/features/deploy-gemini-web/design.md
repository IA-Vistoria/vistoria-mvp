# Design — deploy Gemini web

Mudança limitada no fluxo existente, sem novo subsistema de deploy.

## Componentes e reutilização

- deploy.yml encaminha vars APP_IA_PROVIDER/GEMINI_MODEL_ID e secret GEMINI_API_KEY
  ao update-deploy-env.py. Mesmo mecanismo já usado para SMTP/Oracle.
- O atualizador mescla só valores Gemini não vazios, valida configuração efetiva
  antes da escrita atômica e preserva linhas privadas não gerenciadas.
- Readiness consulta apenas provider e boolean de presença da chave no container;
  a chave nunca é impressa ou incorporada ao recibo. EXPECTED_IA_PROVIDER vem da
  variável do workflow, não é inferida da página web.
- Release mantém gates PR → main → deploy do SHA aprovado; HTTPS externo é smoke
  de disponibilidade, não teste do modelo.
- Bloqueador encontrado no gate: CapturaScreen invalida sincronamente consultas
  antigas por revisão da foto ao solicitar retry. Assim uma resposta antiga não
  torna a nova tentativa terminal antes do efeito React reiniciar o polling.

## Alternativas

Copiar o .env inteiro sobrescreveria banco/JWT; SSH manual bypassaria rastreabilidade
do runner. Ambos descartados. GitHub Secrets é o canal autorizado pelo usuário.

## Riscos e mitigação

- update-deploy-env.py não gerencia Gemini: novas regressões cobrem secret vazio,
  chave ausente, entrada inválida, idempotência e valor literal no container.
- HTTP 200 não prova qual IA foi carregada: readiness exige provider/chave quando
  a expectativa estiver definida. Sem expectativa, comportamento legado preservado.
- Templates Ansible ainda presumem OCI: não executar reprovisionamento nesta entrega;
  o workflow gerencia a configuração Gemini em cada release.
- Gemini configurado não comprova chave válida/cota/precisão: inferência real não
  executada; essas limitações serão explícitas no relatório final.

## Limites

Sem novas dependências, API pública, banco, wallet ou credenciais no frontend.
Documentos de publicação registram somente nomes, SHA, status e URLs públicas.

# Plano de verificação e estabilização do Vistoria MVP

**Execução local aprovada em 2026-10-08; agentes por fase aprovados.**

A prioridade é comprovar os fluxos e corrigir as falhas com regressão
reproduzível. A aplicação já tem testes úteis; precisamos fechar o caminho
real entre interface, configuração de deploy, filtros, aplicação, banco e fotos.

## Material para revisão

- [Pesquisa de plugins](plugins.md): recomendações, disponibilidade e limites.
- [Inventário](inventario.md): 20 endpoints, 14 páginas, bugs, hipóteses e testes executados.
- [Especificação](spec.md): 22 requisitos e critérios de aceite.
- [Desenho](design.md): camadas, isolamento, Oracle, browser e CI.
- [Tarefas](tasks.md): entregas, dependências, testes e gates.

## Ordem proposta

| Fase | Entrega | Saída verificável |
| --- | --- | --- |
| 1. Base e falhas já confirmadas | Ambiente de teste reproduzível; baseline; CORS; helper API; durabilidade de fotos; CI inicial | Comandos e resultados reais, dois bugs reproduzidos/corrigidos, prova de montagem/persistência sem tocar dados reais. |
| 2. Autenticação | Cadastro, senha, Google, demo, configuração, JWT e autorização | HTTP com app/banco reais, senha hash e JWT utilizável; limites entre clientes. |
| 3. Imóvel e fotos | Criação/roteiro/listagem, upload, conteúdo e análise por imagem | Banco e bytes corretos; limites e compensação; ownership em todas as leituras. |
| 4. Checklist e relatório | Submissão parcial/completa, revisão, reabertura, PDF e endpoints de engenharia | Estados persistidos, análise original preservada durante revisão, fotos recuperáveis, PDF validado. |
| 5. Oracle e integrações | Schema/JPA Oracle; commit/evento/async; adapters Google/OCI; health | Prova de dialeto e persistência; testes determinísticos de falha, sem chamadas externas reais. |
| 6. Jornada no navegador | Stack compilada com nginx; acesso; câmera/upload; checklist/revisão/relatório; todas as páginas | Playwright sem fabricar respostas do app; traces e cenários móveis; lacunas de produto explicitadas. |
| 7. Recuperação, condicional | Contrato, tokens, email, endpoints e UI | Conta local recuperada; token expirado/reusado negado; caixa de email de teste; política de JWT definida. |
| 8. Revisão e release | Segurança, verificador independente, smoke dirigida e bloqueio de deploy | Evidência por critério; mutações detectadas; SHA implantado igual ao aprovado; pendências declaradas. |

São 44 tarefas propostas, das quais 5 pertencem à recuperação condicional.
Os cenários precisam ser enumerados e os números reais de testes registrados
por tarefa no baseline; a contagem estática atual não será usada como meta
artificial de testes. Bugs adicionais geram tarefas pequenas e rastreáveis,
sem misturar refatoração, feature e correção num mesmo commit.

## Critérios de conclusão

1. Todos os endpoints e ações têm classificação e cenários rastreáveis. “Existe teste” não basta: deve haver asserção do resultado e execução atual.
2. Cenários críticos passam em integração e navegador; Oracle tem prova própria; fotos sobrevivem à recriação local equivalente ao deploy.
3. Não há falha P0/P1 conhecida em aberto para a release. Ausências de produto permanecem explícitas até implementadas ou retiradas do escopo pelo usuário.
4. CI bloqueia a implantação de commit não aprovado. A validação refere-se ao SHA realmente implantado.
5. Revisão independente confirma os resultados e que testes detectam falhas injetadas de autorização, persistência, estados e configuração.
6. Validações Google real, wallet Oracle, OCI e celular físico têm registro separado. Se não forem executadas, não há afirmação de validação ponta a ponta nesses ambientes.

## Decisões de execução

- Abordagem híbrida e ordem das fases aprovadas.
- Recuperação de senha incluída pelo usuário; T37 fecha o contrato técnico.
- Conferir onde os checks pesados serão executados; não usar o runner de produção para Oracle/browser e testes de falha.
- Dependências de teste e commits locais autorizados.

A aprovação do plano não publica código nem altera produção. Publicação,
políticas remotas, deploy, testes reais com credenciais e migração dos dados
exigem autorização própria, respeitando o fluxo TLC e os contratos do repo.

Não há prazo fechado sem executar o baseline do backend e medir Oracle/E2E.
Cada fase terá revisão de resultado antes da seguinte. A correção CORS
anterior foi incorporada como T3; sua especificação original foi preservada.

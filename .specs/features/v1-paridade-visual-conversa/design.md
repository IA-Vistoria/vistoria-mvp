# Desenho — paridade visual V1 e conversa guiada

## Escolha

Evoluir os componentes Next.js existentes por tela, sem substituir o App
Router nem o serviço HTTP. Referência visual é `prototipo/v1/`; estado e
permissões vêm da API real. O HTML navegável é uma demonstração com dados e
ações simulados, não um contrato funcional a copiar literalmente.

## Partes independentes

1. **Shell e assets.** Usar logos/avatar V1 no app; manter `screen__body`
   como área rolável sem permitir que cartões de conteúdo encolham ou sejam
   recortados por `overflow:hidden`. Cada tela decide seu conteúdo; tokens
   continuam centralizados em `globals.css`.
2. **Cadastro e roteiro.** A criação conserva `endereco`, `tipoImovel` e
   `ambientes`. Roteiro mantém `PUT /api/vistorias/{id}/roteiro`; texto de
   orientação distingue lista gerada pelas respostas do usuário de lista
   extraída de documento (a segunda não existe ainda).
3. **Ambientes.** Derivar percentual de fotos de visão geral existentes;
   status de análise por foto apenas quando disponível. O card do V1 não
   recebe altura menor que seu conteúdo. Anel é posicionado dentro do card.
4. **Captura.** Separar seleção de orientação da renderização. A tela busca
   a vistoria, identifica todas as fotos de visão geral do ambiente e
   consulta `GET /api/vistorias/{v}/imagens/{i}/analise`. A UI mostra
   análise em andamento sem bloquear câmera/galeria; usa `mensagemGuiada`
   somente para achado confiável. Ao retomar, refaz a consulta. Falhas e
   timeout mantêm instrução neutra e permitem tentar novamente; polling
   tardio não acrescenta mensagens após desmontagem/troca de ambiente.
5. **Verificação.** `mensagemGuiada`, `localizacao` e `areaMarcada` formam
   perguntas e opções estruturadas. Escolhas persistem via
   `PUT /api/vistorias/{id}/revisao` com `CONCORDO`, `CONTESTO` ou
   `CONTEXTO_ADICIONAL`; texto contextual acompanha a decisão.

## Compatibilidade e estados

- Nenhum campo novo é enviado ao backend nesta fatia.
- Falha de análise por imagem não impede foto adicional ou revisão posterior.
- Área marcada nula não cria marcação fictícia; imagem indisponível mostra
  estado recuperável, não bolha vazia.
- Recursos de câmera dependentes de hardware são progressivos: onde a API
  do browser não suportar, usa-se input nativo e galeria. Uma tela que
  replica o V1 não deve prometer flash/zoom sem capacidade detectada.

## Prova de aceitação

Testes de estado/componente em Vitest; rotas e integração em Playwright
com backend de teste/fakes de fronteira, nunca OCI paga. Capturas e medidas
em 390×844, 768×1024 e 1440×900 incluem telas autenticadas, em especial
07, 08, 09, 10, 15 e 17. A validação final compara referência e resultado
sem considerar o contorno ilustrativo do celular como parte da UI web.

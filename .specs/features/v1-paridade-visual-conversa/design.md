# Desenho — paridade visual V1 e conversa guiada

## Escolha

Evoluir os componentes Next.js existentes por tela, sem substituir o App
Router nem o serviço HTTP. Referência visual é `prototipo/v1/`; estado e
permissões vêm da API real. O HTML navegável é uma demonstração com dados e
ações simulados, não um contrato funcional a copiar literalmente.

O pedido de 2026-10-08 elimina a seleção duplicada de cômodos na tela 07.
Por exigir ao menos um ambiente no `POST /vistorias`, a criação envia um
roteiro inicial simples; só a tela 08 o apresenta e edita. Apartamento/casa
começam com sala, cozinha, quarto, banheiro e hall; outros tipos começam
com um ambiente principal. Os atalhos da tela 08 incluem os tipos comuns e
numeram quartos/banheiros repetidos. Nenhuma rota ou migration muda.

## Partes independentes

1. **Shell e assets.** Usar logos/avatar V1 no app; manter `screen__body`
   como área rolável sem permitir que cartões de conteúdo encolham ou sejam
   recortados por `overflow:hidden`. Cada tela decide seu conteúdo; tokens
   continuam centralizados em `globals.css`.
2. **Cadastro e roteiro.** A criação conserva `endereco`, `tipoImovel` e
   `ambientes`, mas os últimos não são escolhidos na tela 07. Roteiro mantém
   `PUT /api/vistorias/{id}/roteiro`; o texto explica que a lista é inicial,
   não gerada por respostas do usuário nem extraída de documento.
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
6. **Qualidade e visibilidade.** O DTO aditivo da análise por imagem expõe
   qualidade e `orientacaoNovaCaptura` já produzidas pela IA. A captura usa
   a orientação de refazer só quando a evidência for insuficiente; o
   carregamento tardio da miniatura reposiciona o fim da conversa.
7. **Datas.** A criação agora preenche `LocalDateTime` com o `Clock` UTC do
   serviço; o callback JPA usa UTC como fallback e não sobrescreve o valor
   já informado. Interpretar os valores novos como UTC e converter para
   `America/Sao_Paulo` na UI e no PDF. Registros anteriores sem offset são
   ambíguos se foram gravados sob uma JVM em outro fuso; não regravá-los
   automaticamente.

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

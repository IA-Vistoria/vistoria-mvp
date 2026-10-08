# Conformidade do frontend com o protótipo v1

## Objetivo

Atualizar o frontend real em `_frontend/` para seguir o protótipo oficial em
`prototipo/v1/`, preservando o fluxo funcional cliente → captura → análise →
verificação → relatório e os contratos já validados do backend.

O protótipo v1 é a referência visual e de interação para as 17 telas do fluxo
principal. Esta feature não reintroduz engenheiro, CREA, homologação
profissional, protocolo fixo de 12 itens ou a interface escura "Lente
Operacional".

## Fonte de verdade e prioridade

1. Solicitação atual do usuário.
2. Código e testes executados.
3. Esta especificação e o `design.md` desta feature.
4. `prototipo/v1/GUIA-HANDOFF-DEV.md` e os artefatos visuais em
   `prototipo/v1/`.
5. Documentos históricos, somente quando não contradisserem os itens acima.

## Contrato funcional preservado

- O único perfil ativo é `ROLE_CLIENTE`.
- O cadastro envia nome, e-mail e senha; não há seleção de perfil.
- A criação da vistoria usa endereço, tipo do imóvel e ambientes adaptativos.
- O roteiro pode ser atualizado por `PUT /api/vistorias/{id}/roteiro`.
- Fotos são enviadas por ambiente e categoria através de
  `POST /api/vistorias/{id}/imagens`.
- A análise de cada imagem possui status independente e pode estar pendente,
  processando, concluída ou falhar.
- A revisão dos achados usa `PUT /api/vistorias/{id}/revisao` e permanece
  human-in-the-loop.
- A formalização usa `POST /api/vistorias/{id}/relatorio` e o PDF usa
  `GET /api/vistorias/{id}/relatorio/pdf`.
- A vistoria pode ser reaberta para novas fotos sem perder as evidências
  existentes.
- Nenhuma alteração de rota, payload, status HTTP, banco ou migration faz
  parte desta feature.

## Critérios de aceitação

### Visual e interação

- [ ] As 17 telas do v1 possuem correspondência documentada com o componente
      real e não há diferença P1/P2 aberta após a validação.
- [ ] A paleta adotada no CSS é decidida uma única vez e documentada; não há
      cópia de tokens tela a tela.
- [ ] O frontend segue a linguagem clara, técnica e mobile-first do v1.
- [ ] Ícones funcionais usam a biblioteca já instalada (`lucide-react`) ou
      elementos semânticos adequados; emojis não são ícones de interface.
- [ ] O fluxo não depende de dashboard genérico, engenheiro ou aprovação
      profissional.

### Estados e confiança

- [ ] Upload, processamento, análise parcial, falha, revisão e relatório
      possuem estados distintos e recuperáveis.
- [ ] A interface deixa claro que a IA produz indícios visuais, não diagnóstico,
      laudo técnico, homologação ou certificação.
- [ ] O achado mantém vínculo visível com a foto, ambiente, contexto e ação de
      revisão correspondente.

### Acessibilidade e responsividade

- [ ] Cada rota possui título/h1 descritivo e mensagens assíncronas relevantes
      são anunciáveis.
- [ ] Controles acionáveis têm alvo mínimo de 44px, foco visível e rótulo ou
      nome acessível.
- [ ] Cor não é o único indicador de estado e os pares usados passam por WCAG
      AA.
- [ ] Não há overflow horizontal em 390px, 768px ou 1440px.
- [ ] `prefers-reduced-motion` desativa ou reduz animações não essenciais.

### Validação

- [ ] Testes focados passam antes do gate completo.
- [ ] `npm run lint`, `npm test` e `npm run build` passam no frontend.
- [ ] O `design-qa-v1.md` registra medidas, achados, correções e evidências.
- [ ] Uma revisão independente confere as telas contra o v1 antes de marcar a
      feature como concluída.

## Fora do escopo

- PWA, service worker e fila offline em IndexedDB.
- Alterações no backend, banco, migrations ou contratos HTTP.
- Reintrodução de fluxo de engenheiro ou perfil profissional.
- Mudanças de produto nas telas de perfil e relatórios além da consistência
  visual necessária; essas telas não aparecem nas 17 referências do v1.
- Instalação automática de skills ou plugins externos.

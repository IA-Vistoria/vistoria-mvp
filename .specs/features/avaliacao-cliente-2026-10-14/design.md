# Design proposto

## Jornada de captura

```text
alvo e dica → fotografar → upload → análise → resultado da própria foto
                                                │
                    insuficiente/falha ←─────────┼────────→ suficiente
                          │                     │               │
                     repetir/retry        continuar opcional    ▼
                                                          próximo alvo
```

“Continuar fotografando” não significa que a foto anterior foi aceita. O botão
principal após captura recomenda acompanhar o resultado; a opção secundária mantém
a eficiência da análise incremental. Evitar bloquear a sessão inteira por uma foto.

## Orçamento vertical e identidade

Manter tokens/cores/fontes de `prototipo/v1` e componentes próprios. Não redesenhar
login/home em outra estética. Cabeçalho compacto, conversa dominante, footer com
uma ação principal e secundárias proporcionais.

```text
┌──────────────────────────────┐
│ Sala                 voltar  │
│ 4/6 registrados · ver lista  │
├──────────────────────────────┤
│ Foto + resultado factual     │
│                              │
│ Próximo: janela              │
│ Dica contextual              │
│          conversa rolável    │
├──────────────────────────────┤
│ Fotografar janela            │
│ Galeria · ambientes          │
└──────────────────────────────┘
```

Medir geometria em navegador, não apenas assert de classe CSS. Painel de checklist
usa diálogo com nome, foco inicial/restaurado, Escape e rolagem própria. No desktop,
limitar largura de leitura da conversa e distribuir ações sem CTA de 1400px.

## Estado e contratos

- `roteiro-captura.ts` continua fonte de fase/alvo/estado por item.
- `photo-reply.ts` recebe somente contexto estável da foto; a instrução viva vem de
  `instrucaoGuia`. Não guardar snapshots duplicados apenas para um “Próximo” histórico.
- Novo módulo puro `resumo-evidencias.ts` resume quantidade, qualidade, análise em
  andamento e cobertura por ambiente. Consumidores não recalculam “feito” por foto qualquer.
- Revisão usa pergunta local por categoria e observação do provider em bloco distinto.
  “Não consigo avaliar” precisa rótulo semântico próprio, não “confirmado”. Inicialmente
  preservar valor persistido `CONTEXTO_ADICIONAL`, distinguindo a opção controlada por
  contexto legado exato; registrar a limitação. Não migrar JSON antigo silenciosamente.
- Se for necessário distinguir de forma estrutural novas decisões, desenhar contrato
  aditivo/versionado em spec própria antes de criar enum/campo e provas de compatibilidade.
- Guard de estado reutilizável não é guarda de autorização. API permanece autoridade
  de dono/status; erros 401/403/404/409/422 seguem ProblemDetail.
- Contagens paginadas e próxima agendada devem vir de consultas do backend com
  mesmo dono/filtros; não contar parcialmente no cliente.

## PDF

Separar modelo de apresentação, composição HTML e tratamento de imagens somente
na medida necessária para testar. Preservar `StorageService`, formalização única e
bytes persistidos. PDFs já formalizados não são regenerados ao baixar após atualização.

Documento novo: identificação da vistoria + data de formalização, resumo de cobertura,
apontamentos A01…, decisões humanas, limitações e atlas F01… com fotos integrais.
Cada achado referencia as fotos e marca região aproximada quando existente. Recorte
adicional é identificado; foto completa contém o contexto.

Usar recursos já disponíveis do OpenHTMLtoPDF/PDFBox para paginação/texto/retângulos;
renderizar páginas para revisão real. Testar textos longos e várias fotos. Embutir fonte
redistribuível local apenas após confirmar licença; não baixar asset em runtime.

Não prometer PDF acessível/PDF-A apenas por haver texto selecionável. Metadados,
fontes e ordem de leitura são incrementos verificáveis; certificação é outro escopo.
Hash final continua calculado sobre bytes finais e exposto separadamente. Não imprimir
o hash final dentro do próprio PDF nem chamar hash de assinatura/código verificável
publicamente sem mecanismo correspondente.

## Prazos, envio e privacidade

Suspender cálculo de prazo personalizado sem data de entrega confirmada; manter
ajuda geral com fontes e limites. Agendamento não prova entrega. Futuro campo
`dataEntregaEfetiva` será opcional e próprio, não reaproveitamento de `dataVistoria`.

Exportar é baixar/copiar/preparar compartilhamento, não notificar a construtora.
Preview é editável; cancelamento não gera toast de sucesso; falhas são independentes.
Sem destinatário inferido e sem envio externo automático.

Privacidade requer inventário de configuração/retenção/storage/backups/fornecedores
e validação humana operacional/jurídica. Não alterar configuração real para fazer
o documento “ficar verdadeiro”.

## Compatibilidade e implantação futura

Sem nova biblioteca de UI e sem migration prevista para T01–T17. Não reescrever
V19/V20. Se um contrato exigir coluna nova, voltar à spec e reservar a próxima versão
livre (atualmente após V20), respeitando SQL por fornecedor. Teste H2 não prova Oracle.
Esta auditoria não autoriza deploy, push, PR ou migration de produção.

## Contrato aditivo da listagem (T15)

`GET /api/vistorias/minhas?grupo=ANDAMENTO|AGENDADA&page=&size=` (cliente autenticado):

- `AGENDADA`: `EM_RASCUNHO`, sem fotos e com `dataVistoria` posterior ao instante da
  consulta (um único `agora` por requisição, `Clock` UTC). Ordem `dataVistoria` asc, `id` asc.
- `ANDAMENTO`: não formalizadas que não são agendadas (complemento exato). Ordem
  `dataCriacao` desc, `id` desc.
- `totalElementos`/`totalPaginas` contados no servidor (JPQL com `countQuery`).
- Combinar `grupo` com `status` ou `ativas` → 400 `application/problem+json`; valor
  inválido de `grupo` → 400 `application/problem+json`.
- `ativas=true` e `status=` mantêm o comportamento anterior (compatibilidade).
- Sem índice novo: consultas filtram por `cliente` e usam `exists` em `IMAGEM_VISTORIA`;
  plano de execução em Oracle não foi medido. Índice, se necessário, exige spec e
  migration próprias.

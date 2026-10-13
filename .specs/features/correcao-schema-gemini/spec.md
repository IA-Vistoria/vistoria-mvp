# Correção do schema Gemini em produção

## Problema e objetivo

Em 13/10/2026, chamadas `generateContent` da foto do quarto chegaram ao modelo
`gemini-3.8-flash`, mas retornaram HTTP 400 `INVALID_ARGUMENT`: o schema de saída
gerou uma restrição de tamanho 8627, acima do máximo 5888. A chave, o provider e
o modelo foram aceitos; a foto ficou em `FALHOU` sem análise.

Corrigir o contrato de resposta sem remover o modo JSON estruturado ou permitir
que uma observação incompleta seja tratada como aprovação. Preservar o provedor
OCI, o documento v2, o banco e as decisões de revisão da aplicação.

## Critérios de aceite

- AC-1: a API recebe `responseMimeType=application/json` sem o `responseSchema`
  complexo que ela rejeita; o prompt descreve os seis campos raiz e os dez
  campos essenciais do achado. `box_2d` e códigos auxiliares são opcionais,
  evitando obrigar o modelo a inventar localização ou classificação.
- AC-2: uma resposta com achado completo, porém sem caixa/códigos, é aceita; uma
  resposta com campos essenciais inválidos é rejeitada, sem falso sucesso.
- AC-3: a requisição corrigida é aceita pela API real do Gemini com imagem
  sintética, sem segredo em logs ou no repositório. Isso testa protocolo, não
  precisão visual.
- AC-4: testes direcionados e gate integrado passam; PR passa no CI obrigatório,
  merge e deploy usam o mesmo código validado; smoke público pós-deploy confirma
  disponibilidade e provider configurado. A análise de foto real depende de nova
  tentativa consentida pelo usuário e não é presumida.
- AC-5: branches antigas só são removidas após comprovar que seus commits estão
  alcançáveis pela `main`; alterações locais alheias permanecem intocadas.

## Limites

Sem migração de banco, SSH, mudança de chave, envio de foto pessoal pelo agente,
benchmark pago ou bypass de CI. Autorização para correção, testes, PR e deploy:
pedido atual “prossiga”, em resposta à proposta de corrigir backend, testar,
abrir PR e publicar. Limpeza de branches foi pedida anteriormente e continua
limitada às branches já integradas.

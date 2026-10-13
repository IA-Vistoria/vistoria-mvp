# Design — contrato Gemini reduzido

Manter `responseMimeType=application/json`, mas omitir `responseSchema` da chamada
REST. O prompt passa a descrever explicitamente os seis campos raiz e os dez
campos essenciais de cada achado: oito textos (`criterio`, `area`, `tipo`,
`descricao`, `evidencia`, `impacto`, `recomendacao`, `localizacao`) e
`gravidade`/`confianca`. A caixa e os três códigos continuam opcionais. O parser
e as validações de domínio seguem rejeitando respostas incompletas ou inválidas.

Sondagens com imagem sintética: reduzir apenas `required`, retirar códigos,
encurtar chaves e deixar item de achado aberto ainda retornou HTTP 400 ou `{}`;
JSON sem schema retornou HTTP 200 e os dez campos de um achado solicitado para
teste. O teste mockado inspeciona a requisição real montada pelo serviço e os
casos adversariais garantem que o backend não transforme JSON inválido em
sucesso. Essa opção troca garantia estrutural do provedor por validação local
estrita; por isso a versão do prompt muda e os limites serão registrados.

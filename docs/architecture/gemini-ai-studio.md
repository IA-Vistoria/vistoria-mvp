# Google AI Studio — integração segura e avaliação visual

O backend aceita `APP_IA_PROVIDER=gemini` sem credenciais da OCI Generative AI.
O banco Oracle, autenticação dos clientes e armazenamento não mudam. OCI continua
como padrão e pode ser selecionado novamente com `APP_IA_PROVIDER=oci`.

## Inserir sua chave sem enviá-la no chat

1. Crie/acesse a chave no [Google AI Studio](https://aistudio.google.com/api-keys).
   Consulte as [restrições de chave atuais](https://ai.google.dev/gemini-api/docs/api-key).
2. Crie um `.env` na raiz a partir de `.env.example`, se ainda não existir.
   Não sobrescreva o `.env` existente: edite apenas as variáveis Gemini.
3. No editor local, preencha `GEMINI_API_KEY` e selecione `APP_IA_PROVIDER=gemini`.
   Não cole a chave no chat, commit, frontend ou variável `NEXT_PUBLIC_*`.
4. O Docker Compose encaminha essas variáveis somente ao backend. Não use
   `docker compose config` em saída compartilhada: ele pode expandir segredos.
5. Para execução Java sem Docker, exporte as variáveis no processo do backend;
   Spring não lê automaticamente o `.env` do Compose. Não use comandos com a
   chave literal no histórico do terminal.

Na VM Oracle, o Compose do Ansible já usa `env_file: .env` no backend. As mesmas
variáveis podem ser adicionadas nesse arquivo após autorização específica de
deploy. O script de atualização preserva chaves não gerenciadas, mas o template
de provisão deve ser revisado antes de reprovisionar. Não altere variáveis do
banco ou leia o wallet para trocar apenas o provedor de IA.

Configuração não secreta:

```dotenv
APP_IA_PROVIDER=gemini
GEMINI_MODEL_ID=gemini-3.8-flash
GEMINI_CONNECT_TIMEOUT_MS=5000
GEMINI_READ_TIMEOUT_MS=30000
GEMINI_MAX_ATTEMPTS=2
GEMINI_RETRY_DELAY_MS=500
```

O modelo é configurável. A documentação consultada em 12/10/2026 lista
[Gemini 3.8 Flash](https://ai.google.dev/gemini-api/docs/models/gemini-3.8-flash)
como estável, com entrada de imagem e saída estruturada. Isso não comprova
superioridade em vistoria. Modelo indisponível/restrição da conta produz falha,
nunca fallback silencioso para OCI ou mock. A aplicação usa header de chave,
endpoint HTTPS fixo e não segue redirects.

## O que foi protegido

Respostas bloqueadas/truncadas e achados inválidos falham. Timeout/autenticação
não repetem a chamada; 429/5xx têm até duas tentativas. JSON é validado antes de
persistir. A conversa informa certeza e escopo visual pela aplicação, não pelo
texto livre da IA. Opções de revisão são um catálogo determinístico.

JPEG/PNG são orientados por EXIF e preparados até 1920px, com JPEG 88%, sem alterar
o arquivo original. WebP é encaminhado nativamente após validar dimensões;
renderização PDF desse formato conserva a limitação existente do decoder Java.

## Benchmark antes de afirmar que a IA melhorou

Separe pelo menos 100–150 fotos consentidas, incluindo sombras, textura, sujeira,
reflexos, defeitos pequenos e baixa iluminação. Dois revisores rotulam categorias,
qualidade e caixas; divergências são adjudicadas. Separe calibração e teste por
imóvel, não por foto, para evitar vazamento entre enquadramentos semelhantes.
Execute OCI e Gemini com o mesmo conjunto e registre modelo, prompt, latência,
uso de tokens, custo real e erros. Nunca invente preço ou qualidade de saída.

O avaliador offline NÃO chama API. Entrada:

```json
{"cases":[{"id":"foto-001","expected":[{"category":"TRINCA"}],
"predicted":[{"category":"TRINCA"}],"latencyMs":1200,"costUsd":0.001}]}
```

```sh
node scripts/evaluate-vision.mjs caminho/avaliacao.json
node --test scripts/evaluate-vision.test.mjs
```

`box` opcional usa `{x,y,width,height}` normalizados. Havendo caixa de referência,
o acerto exige mesma categoria e IoU ≥ 0,5; sem caixa, mede somente identificação
de categoria na foto, não localização. Matching é um-para-um, guloso por melhor
IoU para cada previsão; use ordem fixa nas comparações. Duplicatas contam como
falso positivo. Denominador vazio retorna null, nunca 100%. Custo/latência total
ficam null se houver dados ausentes. Compare métricas por categoria/ambiente e
gravidade, sobretudo falso positivo em fotos sem defeito e recall de defeitos
importantes. O script é apoio inicial, não certificação do modelo.

## Limites e próximos testes

Nenhuma chamada real ou ativação foi feita nesta entrega. O teste real precisa de
chave local, consentimento para as fotos e autorização de orçamento. Antes disso,
não podemos afirmar que o modelo lê melhor suas imagens. Não há prova de Oracle
real ou câmera física; testes locais são H2/mocks. Localizações textuais iguais
em documentos antigos ainda podem agrupar ocorrências distintas: identidade
física estruturada e um planejador único de captura são próximos incrementos,
não capacidades entregues aqui.

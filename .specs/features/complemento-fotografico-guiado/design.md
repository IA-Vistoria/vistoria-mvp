# Complemento fotográfico guiado — desenho

Estado: implementado localmente. Ler spec.md e validation.md para contratos,
evidências e limites; não confundir implementação com ativação em produção.

## Alternativas e escolha

1. Botão que envia outra foto comum: barato, mas não preserva alvo nem compara o par.
   Não atende ao pedido principal.
2. Registro de complemento ancorado no achado original e worker especializado:
   recomendado. Reaproveita storage, eventos, análise incremental e revisão; separa
   histórico comparativo da observação de cada foto.
3. Registro global novo de todos os defeitos + reanálise do imóvel: custo e migração
   maiores, sem evidência de necessidade nesta entrega. Adiado.

Não usar Apontamento.id como FK: ConsolidadorAchados escolhe representante por
gravidade/confiança/área/categoria e o ID atual muda junto dele. O comentário “ID
estável” em VerificacaoScreen não é garantia do backend.

## Fonte de identidade e persistência

Novo record application/analysis/ReferenciaAchado.java:
~~~java
public record ReferenciaAchado(long imagemId, int indiceAchado, String analiseHash) {}
~~~
analiseHash: SHA-256 hexadecimal de imagemId + indiceAchado + projeção canônica da
ObservacaoImagem persistida em ImagemVistoria.analiseJson, normalizada pelo backend.
Não usar execucao.identificadorAnalise do pré-laudo: muda na reconsolidação. Tampouco
rehash de campos transformados do DTO ou JSON arbitrário enviado pelo cliente.
ReferenciaAchadoFactory sempre usa a análise individual persistida como autoridade,
mesmo quando invocada pelo mapper do pré-laudo; teste fixa campos/ordem/nulls.
DTO devolve a referência pronta. O cliente a transporta; nunca escolhe storagePath,
proprietário ou ambiente da origem.

Novo domain/ComplementoFotografico.java, tabela tb_complemento_foto:
- id UUID textual (36), solicitacao_id UUID textual; único (vistoria_id, solicitacao_id).
- vistoria_id, ambiente_id, imagem_origem_id, indice_achado, analise_hash (64).
- imagem_detalhe_id FK única para tb_imagem_vistoria.
- origem_snapshot e manifestacoes_anteriores CLOB, criados antes da reabertura.
- status usa StatusAnaliseImagem; resultado_json CLOB; data_criacao/data_conclusao.
- tentativas conforme retry existente; tentativa_token UUID para fencing de worker.
- fingerprint_upload (SHA-256 arquivo normalizado + referência) para detectar reuso
  de chave com outro conteúdo; não armazenar hash em log público.

FKs impedem remoção das fotos referenciadas enquanto o complemento existir.
As relações cliente/ambiente pertencente são verificadas na aplicação em transação.
Bloquear DELETE isolado de original/detalhe vinculado com 409 e mensagem explicativa.
Exclusão explícita da vistoria/conta remove filhos antes de imagens e limpa storage
após commit conforme fluxo existente; preserva política já vigente de exclusão.
Não acrescentar cascata ampla sem teste de isolamento entre vistorias.

Usar V21__create_complemento_foto.sql em migration-h2 e migration-oracle (DDL específico
de identity/timestamp/CLOB e índices conforme fornecedor). Reconfirmar próxima versão
antes de editar. Nada de backfill mutável de imagens ou PDFs existentes.

## Contratos HTTP novos/aditivos

Endpoints sob /api/vistorias (apiFetch já prefixa /api):
- POST /{vistoriaId}/complementos: multipart file e campos ambienteId, imagemOrigemId,
  indiceAchado, analiseHash, version, solicitacaoId. Servidor define DETALHE e alvo
  pelo catálogo da origem; OUTRO não inventa elemento. 201 criação, 200 replay.
- GET /{vistoriaId}/complementos: lista ordenada por criação/id.
- GET /{vistoriaId}/complementos/{id}: estado/resultado, leitura sem disparar análise.
- POST /{vistoriaId}/complementos/{id}/reanalise: só FALHOU, mesmo retry limitado.
- GET /{vistoriaId}/capacidades: { complementoFotografico: boolean } a partir de
  feature flag e capacidade real do provider; sem segredos/configuração privada.

Novo command/RegistrarComplementoCommand.java:
~~~java
public record RegistrarComplementoCommand(
    Long ambienteId, ReferenciaAchado origem, Long version, java.util.UUID solicitacaoId) {}
~~~
Novo application/ComplementoFotograficoService:
~~~java
ComplementoResponseDto enviar(Long vistoriaId, Usuario cliente,
    RegistrarComplementoCommand command, MultipartFile file);
List<ComplementoResponseDto> listar(Long vistoriaId, Usuario cliente);
ComplementoResponseDto consultar(Long vistoriaId, java.util.UUID id, Usuario cliente);
ComplementoResponseDto reanalisar(Long vistoriaId, java.util.UUID id, Usuario cliente);
~~~
Novo web/ComplementoResponseDto: id, solicitacaoId, imagemDetalheId, ambienteId, origem,
statusAnalise, resultadoComparacao nullable, correspondencia nullable, qualidade
nullable, indicesAchadosRelacionados[], limitacoes[], versaoPrompt, modelo,
dataCriacao, dataConclusao, dispensadoEm. Envio/replay retorna também vistoriaVersion e
vistoriaStatus atuais. Nunca retornar path interno, snapshot bruto ou credenciais.

Adicionar referenciaComplemento nullable em AchadoResponseDto incremental e
ApontamentoResponseDto. Apontamentos consolidados selecionam origem canônica entre
membros originais (menor imagemId/indice), não o representante. Após primeiro vínculo,
preservar a origem registrada. Acrescentar complementos à resposta da vistoria com
consulta explícita no mapper/service, sem carregar uma coleção lazy em cada linha
da listagem: a listagem pode omitir detalhamento opcional; buscar detalhe o inclui.

Erros pelo ProblemDetail existente: 400 sintaxe; 422 arquivo/alvo/referência inválida;
403 não proprietário conforme contrato existente; 404 recurso inexistente;
409 estado/hash/version desatualizados, chave com payload diferente, origem já ativa,
imagem vinculada ou provider sem capacidade. Cotas preservam status atual do projeto.
Validar estado/proprietário antes de storage/provider; não mapear tudo para 400.

## Envio e estados da vistoria

EM_RASCUNHO: validar análise individual concluída + índice/hash; upload normal não muda.
REVISAO_PENDENTE: validar origem no pré-laudo e salvar snapshots; no MESMO commit de
foto+complemento executar reabrirParaNovasFotos. Falha não limpa pré-laudo/revisões.
FALHA_IA: retomar pelo fluxo já existente de reabertura; novo endpoint não aceita
referência não verificada do pré-laudo ausente.
AGUARDANDO_IA/RELATORIO_DISPONIVEL: 409 sem salvar arquivo, evento ou chamada.
Na leitura, finalizado continua permitindo consultar histórico, não criar/retentar.

Reutilizar EvidenceFileValidator, cotas e compensação de storage. Extrair apenas
helpers necessários de VistoriaService para evitar duas validações divergentes.
Idempotência: replay idêntico retorna foto existente sem reabrir de novo, mesmo após
mudança de version; não aceitar mutação em estado proibido. Restrição de origem ativa
é protegida por serialização/lock da mesma vistoria e teste concorrente, não só UI.
Não manter transação JDBC aberta durante chamada de IA.

## Contrato de comparação e providers

Nova porta separada application/ia/ComparacaoEvidenciasIa.java:
~~~java
default boolean suportaComparacao() { return false; }
default ResultadoComparacaoIa comparar(SolicitacaoComparacaoIa solicitacao) {
    throw new UnsupportedOperationException("Comparação indisponível");
}
~~~
SolicitacaoComparacaoIa: vistoriaId, complementoId UUID, origem ReferenciaAchado,
original EvidenciaAnaliseIa, detalhe EvidenciaAnaliseIa, achadoOriginal
ObservacaoAchado. Validar duas imagens distintas, mesmo ambiente/vistoria.
ResultadoComparacaoIa: complementoId, origem, observacaoDetalhe ObservacaoImagem,
correspondencia enum MESMA_REGIAO/OUTRA_REGIAO/INCERTA, resultadoComparacao enum
REFORCA_INDICIO/NAO_SUSTENTA_INDICIO/INCONCLUSIVO,
indicesAchadosRelacionados List<Integer>, limitacoes List<String>, modelo, versaoPrompt.

Validar IDs/hash, qualidade/limites, índices únicos dentro de achados do detalhe,
áreas normalizadas, comprimento de strings e coerência entre enum/qualidade/região.
Qualidade INSUFICIENTE ou região diferente/incerta => INCONCLUSIVO, sem junção de
achados. Não permitir que uma confiança ALTA inventada contradiga esses limites.
NAO_SUSTENTA_INDICIO não apaga observação original nem prova inexistência do defeito.
A validação tipada antecede persistência; provider não escolhe alvo ou grupo.

GeminiIntegrationService e OciGenAiIntegrationService: uma chamada com duas imagens
rotuladas ORIGINAL e DETALHE, contexto do ponto e prompt comparativo versionado.
Não implementar comparar chamando analisar duas vezes. Reusar carregamento seguro,
orientação EXIF, limites de pixels/bytes, timeout e categorias de falha existentes.
Os quatro serviços implementam IaIntegrationService e ComparacaoEvidenciasIa, evitando
bean ausente na inicialização com qualquer provider. MockIaIntegrationService gera
cenários definidos por fixture, não pelo número mágico de uploads.
VlmIntegrationService anuncia false; nenhuma falsa comparação textual.
Flag app.captura.complemento.enabled false por padrão; ativação de produção depende
de homologação/autorização separada. Testes/mock ativam explicitamente.

## Worker e documento consolidado

ImagemAnaliseService identifica imagem vinculada e encaminha a
ComplementoAnaliseService.processar(UUID id); não executa também a análise comum.
Reivindicação atômica apenas PENDENTE -> PROCESSANDO; gera tentativa_token.
Retry explícito converte FALHOU -> PENDENTE e incrementa contador antes do evento.
Evento duplicado após falha não inicia uma segunda chamada sem ação da pessoa.
Provider fora da transação; conclusão compara status/token e existência antes de
persistir resultado e observacaoDetalhe no analise_json da imagem, na mesma transação.
Espelhar status na imagem para polling/obterResultado existentes; atualizar via
repositórios de filhos, nunca resalvar agregado Vistoria. Exclusão/retry/resposta
tardia não recria registro nem muda tentativa nova. Recuperação pós-restart integra
AnalysisRecovery e mantém o princípio de não reiniciar job ainda ativo; não recuperar
PROCESSANDO só porque uma chamada demorou. A topologia/ownership dos jobs precisa
ser conferida antes de permitir recuperação entre múltiplas instâncias.
Não prometer exactly-once de cobrança externa após crash: uma requisição enviada
antes da queda pode ter sido cobrada sem resposta persistida. A garantia local é
reivindicação única por tentativa e descarte de resposta obsoleta, com custo auditável.
Preservar o limite de ImagemVistoria.registrarReanalise: três reanálises; quarta
tentativa rejeitada pelo status já adotado para AnalysisRetryLimitException.

VistoriaAnalysisProcessor continua reutilizando análises. Adicionar snapshots de
comparações concluídas ao documento por overload da DocumentFactory; version 3,
PreLaudoParser lê v1/v2/v3, ausência => lista vazia. Comparação concluída inconclusiva
é resultado válido, não falha técnica. Falha não pode impedir eternamente fechamento:
retry existente ou opção explícita “Continuar sem este esclarecimento” registra
limitação no snapshot; nunca chamar tudo de suficiente. Essa opção NÃO remove foto
e exige um campo persistido dispensadoEm no complemento e endpoint
PUT /{vistoriaId}/complementos/{id}/dispensa com corpo { version } e resposta DTO;
permitido somente FALHOU, sem worker ativo, em rascunho. Documento usa observação
insuficiente controlada para esse detalhe, sem inventar achados. C01 inclui esse campo.

## Consolidação, respostas e histórico

ConsolidadorAchados usa vínculos validados da version 3 para unir só índices
relacionados ao ponto de origem; acrescenta fotos mesmo quando a comparação não
sustenta o indício. Achados novos/sem vínculo seguem regras atuais. Não unir dois
defeitos porque têm o mesmo elemento. Em OUTRA_REGIAO/INCERTA, preservar fotos como
tentativa de esclarecimento, mas sem fundir achados.

Adicionar UUID complementoId nullable a RevisaoAchado, RevisarAchadoCommand e
RevisarLoteCommand. Compatibilidade dos construtores/JSON antigos.
Resposta nova referencia a última comparação concluída não dispensada; servidor
rejeita resposta sobre versão ultrapassada com 409. Sem complemento, regra atual.
Consolidação com complemento novo marca respondido=false até ciência/resposta da
pessoa para a comparação atual; não apagar a manifestação anterior. Preservá-la no
snapshot do complemento; ao responder, revisar todos os membros conforme lote atual.
Essa mudança também atende comparação com zero achados no detalhe.
Formalização verifica ausência de complemento ativo e resposta atual; dispensa
técnica explícita permanece limitação, não confirmação. Falhas/insuficiência são
visíveis no resumo de parcialidade. Não obrigar outro detalhe para concluir.

## Interface e módulos puros

Novo complemento-captura.ts separa intenção:
~~~typescript
type IntencaoCaptura =
  | { tipo: "ROTEIRO" }
  | { tipo: "COMPLEMENTO"; origem: ReferenciaAchado; retorno: "CAPTURA" | "CHECKLIST" | "VERIFICACAO" };
type EstadoEsclarecimento =
  | "sem_complemento" | "em_analise" | "reforcado" | "nao_sustentado" | "inconclusivo" | "falhou";
function estadoEsclarecimento(complementos: readonly ComplementoFotografico[]): EstadoEsclarecimento;
function respostaDoComplemento(complemento: ComplementoFotografico): string;
~~~
roteiro-captura.ts continua único dono de etapa/alvo/cobertura (quatro estados atuais).
Não inserir “esclarecido” em EstadoElemento nem marcar origem coberta pelo envio
insuficiente. Intenção temporária de detalhe suspende, não sobrescreve o roteiro.

Novo ComplementoCaptureSheet reaproveita EvidenceViewer e input de câmera/galeria;
usado por CapturaScreen e VerificacaoScreen. Mostra original, título, localização,
dica contextual, cancelar e uma ação principal. Não adiciona biblioteca.
Seleção de arquivo única; contexto fica ligado ao arquivo/request, não variável
global que outro upload pode mudar. Não transportar bytes/base64 em URL.
Depois de enviar pela revisão: navegar à captura com complementoId validado e
retorno enum; retomar via GET, nunca via prosa ou URL do provider. Ao voltar à revisão,
submeter/reconsolidar pelo fluxo atual e só então abrir origem correta; não chamar
formalização. Links antigos por apontamento continuam com fallback seguro.
No checklist: “Itens registrados” e “Pontos a esclarecer” separados.
Não há rolagem automática que roube contexto enquanto pessoa lê foto antiga.

## PDF e publicação

RelatorioPdfService consome mesmo snapshot v3/consolidação da revisão.
Bloco “Evidências deste ponto”: original + detalhe integral, data/protocolo, recorte
somente na imagem que contém a área, resultado comparativo e limites, manifestação
anterior rotulada e resposta atual. Preservar hierarquia/legibilidade existente,
não comprimir pares grandes em miniaturas ilegíveis; paginar com referência ao ponto.
PDF antigo é arquivo persistido: manter download/hash exatamente iguais.
Publicar backend aditivo com flag desligada, depois frontend compatível; só habilitar
após gates e homologação. Este plano não autoriza essas ações externas.
Flag desligada bloqueia novos envios, não oculta evidências/histórico já registrados.
Rollback: desligar flag, preservar dados/leituras/migrations; não dropar tabelas.


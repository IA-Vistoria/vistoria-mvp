package br.com.vistoriapredial.vistoria.application.analysis;

import br.com.vistoriapredial.vistoria.application.IaIntegrationService;
import br.com.vistoriapredial.vistoria.application.ia.EvidenciaAnaliseIa;
import br.com.vistoriapredial.vistoria.domain.AmbienteVistoria;
import br.com.vistoriapredial.vistoria.domain.CategoriaEvidencia;
import br.com.vistoriapredial.vistoria.domain.ElementoInspecao;
import br.com.vistoriapredial.vistoria.domain.ImagemVistoria;
import br.com.vistoriapredial.vistoria.domain.StatusAnaliseImagem;
import br.com.vistoriapredial.vistoria.domain.TipoDefeito;
import br.com.vistoriapredial.vistoria.domain.TipoImovel;
import br.com.vistoriapredial.vistoria.domain.Vistoria;
import br.com.vistoriapredial.vistoria.persistence.ImagemVistoriaRepository;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.Objects;

/**
 * Processa a análise de IA de uma imagem isolada (uma chamada ao provedor
 * por imagem), de forma independente do restante da vistoria. Usado tanto
 * pelo gatilho assíncrono disparado no upload (ver {@link ImagemAnalysisListener})
 * quanto pela montagem final em {@link VistoriaAnalysisProcessor}, que
 * reaproveita o resultado já calculado em vez de reprocessar tudo de novo.
 *
 * Atualiza {@link ImagemVistoria} direto pelo seu próprio repositório (nunca
 * resalvando o agregado {@code Vistoria} inteiro), para não disputar o
 * {@code @Version} otimista da vistoria com o que o usuário estiver fazendo
 * ao mesmo tempo (ex: enviando a próxima foto).
 */
@Service
public class ImagemAnaliseService {

    private static final Logger LOGGER = LoggerFactory.getLogger(ImagemAnaliseService.class);
    // Confirmado em produção contra o Gemini de verdade: uma única chamada
    // pode levar de 5 a quase 30 segundos. Um teto de 20s (o valor anterior)
    // fazia a vistoria inteira falhar por impaciência mesmo quando a chamada
    // em andamento ia terminar com sucesso 1-2 segundos depois.
    private static final int MAX_TENTATIVAS_ESPERA = 90;
    private static final long INTERVALO_ESPERA_MS = 1000;

    private final ImagemVistoriaRepository imagemRepository;
    private final IaIntegrationService iaIntegrationService;
    private final ObjectMapper objectMapper;
    private final TransactionTemplate transactionTemplate;
    /** Resolvido sob demanda: o worker do complemento depende deste serviço para montar as evidências. */
    private ObjectProvider<ComplementoAnaliseService> complementoAnalise;

    @Autowired(required = false)
    void setComplementoAnalise(ObjectProvider<ComplementoAnaliseService> complementoAnalise) {
        this.complementoAnalise = complementoAnalise;
    }

    private ComplementoAnaliseService complementoAnalise() {
        return complementoAnalise == null ? null : complementoAnalise.getIfAvailable();
    }

    public ImagemAnaliseService(
            ImagemVistoriaRepository imagemRepository,
            IaIntegrationService iaIntegrationService,
            ObjectMapper objectMapper,
            TransactionTemplate transactionTemplate) {
        this.imagemRepository = imagemRepository;
        this.iaIntegrationService = iaIntegrationService;
        this.objectMapper = objectMapper;
        this.transactionTemplate = transactionTemplate;
    }

    /**
     * Ponto de entrada assíncrono, chamado assim que a foto é enviada.
     * Processa a imagem agora mesmo se ela ainda estiver pendente (ou tiver
     * falhado antes); se outra chamada já estiver processando ou já tiver
     * concluído, não faz nada — evita duplicar a chamada ao provedor de IA.
     */
    public void processar(Long imagemId) {
        if (imagemId == null) {
            return;
        }
        tentarProcessarAgora(imagemId);
    }

    /**
     * Recoloca uma análise interrompida em PENDENTE e dispara o mesmo fluxo
     * protegido pela reivindicação atômica. Usado somente na recuperação de
     * processo, quando não existe mais uma chamada antiga em execução.
     */
    void recuperarEProcessar(Long imagemId) {
        ComplementoAnaliseService complemento = complementoAnalise();
        if (complemento != null && complemento.recuperarEProcessarSeVinculada(imagemId)) {
            return;
        }
        transactionTemplate.executeWithoutResult(status -> imagemRepository.findById(imagemId)
                .filter(imagem -> imagem.getStatusAnalise() == StatusAnaliseImagem.PROCESSANDO)
                .ifPresent(imagem -> {
                    imagem.recuperarAnaliseInterrompida();
                    imagemRepository.saveAndFlush(imagem);
                }));
        processar(imagemId);
    }

    /**
     * Leitura pura do estado atual de uma imagem, sem disparar nem esperar
     * nenhuma análise — ao contrário de {@link #obterResultado}, que pode
     * bloquear por até {@link #MAX_TENTATIVAS_ESPERA} segundos. Usada pela
     * captura guiada, que faz polling curto e não pode travar a tela de
     * upload esperando o resultado da IA.
     */
    public ResultadoImagemAnalise consultar(Long imagemId) {
        return consultar(buscar(imagemId));
    }

    public ResultadoImagemAnalise consultar(ImagemVistoria imagem) {
        if (imagem.getStatusAnalise() != StatusAnaliseImagem.CONCLUIDA) {
            return new ResultadoImagemAnalise(imagem.getStatusAnalise(), null);
        }
        return new ResultadoImagemAnalise(
                imagem.getStatusAnalise(), validarObservacao(imagem.getAnaliseJson(), imagem.getUrl()));
    }

    public record ResultadoImagemAnalise(
            StatusAnaliseImagem status,
            AnaliseVistoriaDocumentFactory.ObservacaoImagem observacao) {
    }

    /**
     * Usado na montagem final da vistoria (submissão): devolve o resultado já
     * calculado da imagem, esperando se a análise já estiver em andamento, ou
     * processando agora mesmo (rede de segurança) se ela ainda não tiver
     * começado ou tiver falhado antes.
     */
    public AnaliseVistoriaDocumentFactory.ObservacaoImagem obterResultado(Long imagemId) {
        ImagemVistoria imagem = buscar(imagemId);
        if (imagem.getStatusAnalise() == StatusAnaliseImagem.PENDENTE
                || imagem.getStatusAnalise() == StatusAnaliseImagem.FALHOU) {
            tentarProcessarAgora(imagemId);
            imagem = buscar(imagemId);
        }
        int tentativas = 0;
        while (imagem.getStatusAnalise() == StatusAnaliseImagem.PROCESSANDO
                && tentativas < MAX_TENTATIVAS_ESPERA) {
            dormir();
            imagem = buscar(imagemId);
            tentativas++;
        }
        if (imagem.getStatusAnalise() == StatusAnaliseImagem.CONCLUIDA) {
            return validarObservacao(imagem.getAnaliseJson(), imagem.getUrl());
        }
        throw new IllegalStateException(
                "A análise da imagem " + imagemId + " não foi concluída a tempo.");
    }

    private void tentarProcessarAgora(Long imagemId) {
        // Foto de detalhe de um complemento nunca passa pela análise individual comum.
        ComplementoAnaliseService complemento = complementoAnalise();
        if (complemento != null && complemento.processarSeVinculada(imagemId)) {
            return;
        }
        Pendente pendente = transactionTemplate.execute(status -> imagemRepository.findById(imagemId)
                .filter(img -> img.getStatusAnalise() == StatusAnaliseImagem.PENDENTE
                        || img.getStatusAnalise() == StatusAnaliseImagem.FALHOU)
                .map(img -> {
                    Pendente dados = new Pendente(img.getVistoria().getId(), criarEvidencia(img));
                    return imagemRepository.reivindicarParaProcessamento(imagemId) == 1 ? dados : null;
                })
                .orElse(null));
        if (pendente == null) {
            return;
        }
        try {
            String json = iaIntegrationService.analisarImagem(pendente.vistoriaId(), pendente.evidencia());
            AnaliseVistoriaDocumentFactory.ObservacaoImagem observacao =
                    validarObservacao(json, pendente.evidencia().storagePath());
            AnaliseVistoriaDocumentFactory.ObservacaoImagem comAuditoria =
                    new AnaliseVistoriaDocumentFactory.ObservacaoImagem(
                            observacao.storagePath(),
                            observacao.qualidade(),
                            observacao.resumo(),
                            observacao.limitacoes(),
                            observacao.orientacaoNovaCaptura(),
                            observacao.achados(),
                            observacao.respostaConversa(),
                            observacao.elementosVisiveis(),
                            observacao.versaoPrompt() != null && !observacao.versaoPrompt().isBlank()
                                    ? observacao.versaoPrompt()
                                    : iaIntegrationService.versaoPrompt(),
                            observacao.modelo() != null && !observacao.modelo().isBlank()
                                    ? observacao.modelo()
                                    : iaIntegrationService.modelo());
            String jsonFinal;
            try {
                jsonFinal = objectMapper.writeValueAsString(comAuditoria);
            } catch (JsonProcessingException exception) {
                throw new IllegalStateException("Não foi possível serializar a observação da imagem com auditoria.", exception);
            }
            transactionTemplate.execute(status -> {
                imagemRepository.findById(imagemId).ifPresent(img -> {
                    img.registrarAnaliseIndividual(jsonFinal);
                    imagemRepository.saveAndFlush(img);
                });
                return null;
            });
        } catch (RuntimeException exception) {
            LOGGER.warn("Análise da imagem {} falhou: {}", imagemId, exception.toString());
            transactionTemplate.execute(status -> {
                imagemRepository.findById(imagemId).ifPresent(img -> {
                    img.falharAnaliseIndividual();
                    imagemRepository.saveAndFlush(img);
                });
                return null;
            });
            throw exception;
        }
    }

    private ImagemVistoria buscar(Long imagemId) {
        return imagemRepository.findById(imagemId)
                .orElseThrow(() -> new IllegalStateException("Imagem " + imagemId + " não encontrada."));
    }

    private void dormir() {
        try {
            Thread.sleep(INTERVALO_ESPERA_MS);
        } catch (InterruptedException exception) {
            Thread.currentThread().interrupt();
            throw new IllegalStateException("Espera pela análise da imagem foi interrompida.", exception);
        }
    }

    private AnaliseVistoriaDocumentFactory.ObservacaoImagem validarObservacao(String json, String storagePath) {
        AnaliseVistoriaDocumentFactory.ObservacaoImagem observacao = deserializar(json);
        if (observacao == null || !java.util.Objects.equals(observacao.storagePath(), storagePath)) {
            throw new IllegalStateException("O resultado da análise referencia uma evidência diferente.");
        }
        return observacao;
    }

    private AnaliseVistoriaDocumentFactory.ObservacaoImagem deserializar(String json) {
        try {
            return objectMapper.readValue(json, AnaliseVistoriaDocumentFactory.ObservacaoImagem.class);
        } catch (JsonProcessingException exception) {
            throw new IllegalStateException("Resultado de análise da imagem corrompido.", exception);
        }
    }

    /** Evidência para o provider; chamar dentro de transação (percorre ambiente e fotos da vistoria). */
    EvidenciaAnaliseIa evidenciaPara(ImagemVistoria imagem) {
        return criarEvidencia(imagem);
    }

    private EvidenciaAnaliseIa criarEvidencia(ImagemVistoria imagem) {
        AmbienteVistoria ambiente = imagem.getAmbiente();
        if (ambiente == null) {
            throw new IllegalArgumentException("Toda evidência enviada à IA deve possuir ambiente.");
        }
        Vistoria vistoria = imagem.getVistoria();
        TipoImovel tipoImovel = vistoria != null ? vistoria.getTipoImovel() : null;
        List<String> elementosSugeridos = ElementoInspecao.elementosPara(ambiente.getTipo())
                .stream().map(Enum::name).toList();
        List<String> elementosDispensados = ambiente.getElementosDispensados().stream()
                .map(Enum::name)
                .toList();

        List<String> jaFotografados = List.of();
        List<String> observacoesAnteriores = List.of();
        int visaoGeral = 0;
        int detalhe = 0;
        List<String> elementosComFotoAmpla = List.of();

        if (vistoria != null && vistoria.getImagens() != null) {
            for (ImagemVistoria img : vistoria.getImagens()) {
                if (img.getAmbiente() != null && Objects.equals(img.getAmbiente().getId(), ambiente.getId())) {
                    if (img.getCategoria() == CategoriaEvidencia.VISAO_GERAL) {
                        visaoGeral++;
                    } else if (img.getCategoria() == CategoriaEvidencia.DETALHE) {
                        detalhe++;
                    }
                }
            }

            jaFotografados = vistoria.getImagens().stream()
                    .filter(img -> !Objects.equals(img.getId(), imagem.getId()) && img.getAmbiente() != null
                            && Objects.equals(img.getAmbiente().getId(), ambiente.getId()))
                    .filter(img -> img.getStatusAnalise() == StatusAnaliseImagem.CONCLUIDA && img.getAnaliseJson() != null)
                    .map(img -> extrairElementosVisiveis(img.getAnaliseJson()))
                    .flatMap(List::stream)
                    .distinct()
                    .toList();

            elementosComFotoAmpla = vistoria.getImagens().stream()
                    .filter(img -> img.getAmbiente() != null && Objects.equals(img.getAmbiente().getId(), ambiente.getId()))
                    .filter(img -> img.getCategoria() == CategoriaEvidencia.VISAO_GERAL)
                    .filter(img -> img.getStatusAnalise() == StatusAnaliseImagem.CONCLUIDA && img.getAnaliseJson() != null)
                    .map(img -> extrairElementosVisiveis(img.getAnaliseJson()))
                    .flatMap(List::stream)
                    .distinct()
                    .toList();

            observacoesAnteriores = vistoria.getImagens().stream()
                    .filter(img -> !Objects.equals(img.getId(), imagem.getId()) && img.getAmbiente() != null
                            && Objects.equals(img.getAmbiente().getId(), ambiente.getId()))
                    .filter(img -> img.getStatusAnalise() == StatusAnaliseImagem.CONCLUIDA && img.getAnaliseJson() != null)
                    .sorted(Comparator.comparing(ImagemVistoria::getId, Comparator.nullsLast(Comparator.reverseOrder())))
                    .map(img -> extrairObservacoesAchados(img.getAnaliseJson()))
                    .flatMap(List::stream)
                    .limit(8)
                    .toList();
        }

        List<String> finalJaFotografados = jaFotografados;
        List<String> faltaFotografar = elementosSugeridos.stream()
                .filter(el -> !finalJaFotografados.contains(el))
                .filter(el -> !elementosDispensados.contains(el))
                .toList();

        return new EvidenciaAnaliseIa(
                imagem.getId(),
                ambiente.getId(),
                ambiente.getNome(),
                imagem.getCategoria(),
                imagem.getUrl(),
                contentType(imagem.getUrl()),
                ambiente.getTipo(),
                tipoImovel,
                elementosSugeridos,
                jaFotografados,
                observacoesAnteriores,
                new EvidenciaAnaliseIa.FotosNoAmbiente(visaoGeral, detalhe),
                elementosComFotoAmpla,
                faltaFotografar,
                imagem.getElementoAlvo() == null ? null : imagem.getElementoAlvo().name(),
                elementosDispensados);
    }

    private List<String> extrairElementosVisiveis(String json) {
        try {
            AnaliseVistoriaDocumentFactory.ObservacaoImagem obs = deserializar(json);
            return obs != null && obs.qualidade() == AnaliseVistoria.QualidadeEvidencia.SUFICIENTE
                    && obs.elementosVisiveis() != null ? obs.elementosVisiveis() : List.of();
        } catch (RuntimeException exception) {
            return List.of();
        }
    }

    private List<String> extrairObservacoesAchados(String json) {
        try {
            AnaliseVistoriaDocumentFactory.ObservacaoImagem obs = deserializar(json);
            if (obs == null || obs.qualidade() != AnaliseVistoria.QualidadeEvidencia.SUFICIENTE
                    || obs.achados() == null) {
                return List.of();
            }
            List<String> itens = new ArrayList<>();
            for (AnaliseVistoriaDocumentFactory.ObservacaoAchado a : obs.achados()) {
                if (a.confianca() != AnaliseVistoria.ConfiancaAchado.MEDIA
                        && a.confianca() != AnaliseVistoria.ConfiancaAchado.ALTA) continue;
                ElementoInspecao elemento = ElementoInspecao.inferir(a.elementCode(), a.area(), a.descricao());
                TipoDefeito defeito = TipoDefeito.inferir(a.defectCode(), a.categoriaCodigo(), a.descricao());
                if (defeito == TipoDefeito.SUJEIRA) {
                    continue;
                }
                String desc = a.descricao() != null ? a.descricao().strip() : "";
                if (desc.length() > 120) {
                    desc = desc.substring(0, 120);
                }
                String grav = a.gravidade() != null ? a.gravidade().name() : "MEDIA";
                itens.add(elemento.rotulo() + " · " + defeito.rotulo().toLowerCase(Locale.ROOT) + " · gravidade " + grav
                        + " · " + desc + " · confiança " + a.confianca().name() + " · observação anterior, não confirmação");
            }
            return itens;
        } catch (RuntimeException exception) {
            return List.of();
        }
    }

    private String contentType(String storagePath) {
        if (storagePath == null) {
            throw new IllegalArgumentException("O caminho da evidência é obrigatório.");
        }
        String normalized = storagePath.toLowerCase(Locale.ROOT);
        if (normalized.endsWith(".jpg") || normalized.endsWith(".jpeg")) {
            return "image/jpeg";
        }
        if (normalized.endsWith(".png")) {
            return "image/png";
        }
        if (normalized.endsWith(".webp")) {
            return "image/webp";
        }
        throw new IllegalArgumentException(
                "O tipo da evidência não é compatível com a análise por IA.");
    }

    private record Pendente(Long vistoriaId, EvidenciaAnaliseIa evidencia) {
    }
}

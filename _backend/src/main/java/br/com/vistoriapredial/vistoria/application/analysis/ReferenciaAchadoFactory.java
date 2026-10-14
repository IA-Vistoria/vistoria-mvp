package br.com.vistoriapredial.vistoria.application.analysis;

import br.com.vistoriapredial.vistoria.application.analysis.AnaliseVistoriaDocumentFactory.ObservacaoImagem;
import br.com.vistoriapredial.vistoria.domain.ImagemVistoria;
import br.com.vistoriapredial.vistoria.domain.StatusAnaliseImagem;
import com.fasterxml.jackson.annotation.JsonInclude;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.MapperFeature;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.SerializationFeature;
import com.fasterxml.jackson.databind.json.JsonMapper;
import org.springframework.stereotype.Component;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.HexFormat;
import java.util.Objects;

/**
 * Cria e confere {@link ReferenciaAchado}. A autoridade é sempre a análise
 * individual persistida na imagem ({@code analise_json}); nunca o identificador do
 * pré-laudo, o representante da consolidação nem campos já transformados pelo DTO.
 *
 * <p>O hash é SHA-256 de {@code imagemId \n indice \n projeção canônica}. A projeção
 * serializa a {@link ObservacaoImagem} inteira com propriedades em ordem alfabética,
 * mapas ordenados e nulos explícitos, num mapper próprio: configuração do mapper da
 * aplicação não altera hashes já emitidos.</p>
 */
@Component
public class ReferenciaAchadoFactory {

    private final ObjectMapper leitor;
    private final ObjectMapper canonico = JsonMapper.builder()
            .findAndAddModules()
            .configure(MapperFeature.SORT_PROPERTIES_ALPHABETICALLY, true)
            .configure(SerializationFeature.ORDER_MAP_ENTRIES_BY_KEYS, true)
            .configure(SerializationFeature.WRITE_DATES_AS_TIMESTAMPS, false)
            .serializationInclusion(JsonInclude.Include.ALWAYS)
            .build();

    public ReferenciaAchadoFactory(ObjectMapper leitor) {
        this.leitor = leitor;
    }

    /** JSON canônico usado no hash; exposto para o teste fixar ordem e nulos. */
    public String projecaoCanonica(ObservacaoImagem observacao) {
        Objects.requireNonNull(observacao, "A análise individual é obrigatória.");
        try {
            return canonico.writeValueAsString(observacao);
        } catch (JsonProcessingException exception) {
            throw new IllegalStateException("Não foi possível calcular a referência do achado.", exception);
        }
    }

    public String hash(long imagemId, int indiceAchado, ObservacaoImagem observacao) {
        try {
            String entrada = imagemId + "\n" + indiceAchado + "\n" + projecaoCanonica(observacao);
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256")
                    .digest(entrada.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException exception) {
            throw new IllegalStateException("Não foi possível calcular a referência do achado.", exception);
        }
    }

    public ReferenciaAchado criar(long imagemId, int indiceAchado, ObservacaoImagem observacao) {
        return new ReferenciaAchado(imagemId, indiceAchado, hash(imagemId, indiceAchado, observacao));
    }

    /** Referência da análise individual concluída e persistida da imagem. */
    public ReferenciaAchado criar(ImagemVistoria imagem, int indiceAchado) {
        ObservacaoImagem observacao = observacaoConcluida(imagem)
                .orElseThrow(() -> new IllegalStateException("A foto não tem análise individual concluída."));
        if (indiceAchado < 0 || indiceAchado >= observacao.achados().size()) {
            throw new IllegalArgumentException("O achado indicado não existe nesta análise.");
        }
        return criar(imagem.getId(), indiceAchado, observacao);
    }

    /** Verdadeiro só se a referência aponta para esta imagem, um índice existente e a mesma análise. */
    public boolean confere(ReferenciaAchado referencia, ImagemVistoria imagem) {
        if (referencia == null || imagem == null || !Objects.equals(imagem.getId(), referencia.imagemId())) {
            return false;
        }
        return observacaoConcluida(imagem)
                .filter(observacao -> referencia.indiceAchado() >= 0
                        && referencia.indiceAchado() < observacao.achados().size())
                .map(observacao -> hash(referencia.imagemId(), referencia.indiceAchado(), observacao)
                        .equals(referencia.analiseHash()))
                .orElse(false);
    }

    private java.util.Optional<ObservacaoImagem> observacaoConcluida(ImagemVistoria imagem) {
        if (imagem.getStatusAnalise() != StatusAnaliseImagem.CONCLUIDA
                || imagem.getAnaliseJson() == null || imagem.getAnaliseJson().isBlank()) {
            return java.util.Optional.empty();
        }
        try {
            return java.util.Optional.of(leitor.readValue(imagem.getAnaliseJson(), ObservacaoImagem.class));
        } catch (JsonProcessingException exception) {
            throw new IllegalStateException("Resultado de análise da imagem corrompido.", exception);
        }
    }
}

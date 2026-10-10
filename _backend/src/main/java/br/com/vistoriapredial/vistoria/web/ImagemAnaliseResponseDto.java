package br.com.vistoriapredial.vistoria.web;

import br.com.vistoriapredial.vistoria.application.analysis.AnaliseVistoria;
import br.com.vistoriapredial.vistoria.application.analysis.AnaliseVistoriaDocumentFactory;
import br.com.vistoriapredial.vistoria.application.analysis.ImagemAnaliseService.ResultadoImagemAnalise;
import br.com.vistoriapredial.vistoria.domain.StatusAnaliseImagem;

import java.util.List;
import java.util.stream.IntStream;

/**
 * Contrato HTTP do resultado de uma imagem isolada, consultado antes da
 * submissão final da vistoria (ver {@code GET .../imagens/{imagemId}/analise}).
 * Independente do formato interno de {@link AnaliseVistoriaDocumentFactory.ObservacaoImagem}:
 * se o formato interno mudar, este contrato não muda sozinho.
 */
public record ImagemAnaliseResponseDto(
        StatusAnaliseImagem statusAnalise,
        String resumoGeral,
        AnaliseVistoria.QualidadeEvidencia qualidade,
        String orientacaoNovaCaptura,
        List<AchadoResponseDto> achados,
        String respostaConversa
) {

    public record AchadoResponseDto(
            int indice,
            String tipo,
            String descricao,
            String gravidade,
            String confianca,
            String localizacao,
            String mensagemGuiada,
            AreaMarcadaDto areaMarcada,
            String categoriaCodigo
    ) {
        public AchadoResponseDto(
                int indice,
                String tipo,
                String descricao,
                String gravidade,
                String confianca,
                String localizacao,
                String mensagemGuiada,
                AreaMarcadaDto areaMarcada) {
            this(indice, tipo, descricao, gravidade, confianca, localizacao, mensagemGuiada, areaMarcada, null);
        }
    }

    public record AreaMarcadaDto(double x, double y, double largura, double altura) {
        static AreaMarcadaDto from(AnaliseVistoria.AreaMarcada area) {
            return area == null
                    ? null
                    : new AreaMarcadaDto(area.x(), area.y(), area.largura(), area.altura());
        }
    }

    public static ImagemAnaliseResponseDto from(ResultadoImagemAnalise resultado) {
        AnaliseVistoriaDocumentFactory.ObservacaoImagem observacao = resultado.observacao();
        if (observacao == null) {
            return new ImagemAnaliseResponseDto(resultado.status(), null, null, null, List.of(), null);
        }
        List<AnaliseVistoriaDocumentFactory.ObservacaoAchado> fonte = observacao.achados();
        List<AchadoResponseDto> achados = IntStream.range(0, fonte.size())
                .mapToObj(indice -> toAchadoDto(indice, fonte.get(indice)))
                .toList();
        return new ImagemAnaliseResponseDto(resultado.status(), observacao.resumo(),
                observacao.qualidade(), observacao.orientacaoNovaCaptura(), achados, observacao.respostaConversa());
    }

    private static AchadoResponseDto toAchadoDto(
            int indice, AnaliseVistoriaDocumentFactory.ObservacaoAchado achado) {
        return new AchadoResponseDto(
                indice,
                achado.tipo(),
                achado.descricao(),
                achado.gravidade() == null ? null : achado.gravidade().name(),
                achado.confianca() == null ? null : achado.confianca().name(),
                achado.localizacao(),
                achado.mensagemGuiada(),
                AreaMarcadaDto.from(achado.areaMarcada()),
                achado.categoriaCodigo());
    }
}

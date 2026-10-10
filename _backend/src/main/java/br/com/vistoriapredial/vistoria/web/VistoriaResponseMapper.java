package br.com.vistoriapredial.vistoria.web;

import br.com.vistoriapredial.vistoria.application.analysis.AnaliseVistoria;
import br.com.vistoriapredial.vistoria.application.analysis.ConsolidadorAchados;
import br.com.vistoriapredial.vistoria.application.analysis.PreLaudoParser;
import br.com.vistoriapredial.vistoria.application.review.RevisaoAchado;
import br.com.vistoriapredial.vistoria.application.review.RevisaoAchadoStore;
import br.com.vistoriapredial.vistoria.domain.Vistoria;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

import java.util.List;
import java.util.Locale;

@Component
public class VistoriaResponseMapper {

    private static final Logger LOGGER = LoggerFactory.getLogger(VistoriaResponseMapper.class);

    private final PreLaudoParser preLaudoParser;
    private final RevisaoAchadoStore reviewStore;
    private final ConsolidadorAchados consolidador;

    public VistoriaResponseMapper(PreLaudoParser preLaudoParser, RevisaoAchadoStore reviewStore) {
        this.preLaudoParser = preLaudoParser;
        this.reviewStore = reviewStore;
        this.consolidador = new ConsolidadorAchados();
    }

    public VistoriaResponseDto toResponse(Vistoria vistoria) {
        AnaliseVistoria analysis = parseAnalysis(vistoria);
        List<RevisaoAchado> manifestacoes = reviewStore.read(vistoria.getRevisaoUsuario());
        String relatorioCodigoVerificacao = null;
        if (vistoria.getRelatorioPdfSha256() != null && vistoria.getRelatorioPdfSha256().length() >= 12) {
            relatorioCodigoVerificacao = vistoria.getRelatorioPdfSha256().substring(0, 12).toUpperCase(Locale.ROOT);
        }

        List<ApontamentoResponseDto> apontamentos = List.of();
        List<LimpezaPendenteResponseDto> limpezaPendente = List.of();

        if (analysis != null) {
            List<ConsolidadorAchados.AmbienteInfo> ambientes = vistoria.getAmbientes().stream()
                    .map(ConsolidadorAchados.AmbienteInfo::de)
                    .toList();
            ConsolidadorAchados.Consolidacao consolidacao = consolidador.consolidar(analysis, ambientes, manifestacoes);
            apontamentos = consolidacao.apontamentos().stream()
                    .map(ApontamentoResponseDto::from)
                    .toList();
            limpezaPendente = consolidacao.limpezaPendente().stream()
                    .map(LimpezaPendenteResponseDto::from)
                    .toList();
        }

        return new VistoriaResponseDto(
                vistoria.getId(),
                vistoria.getVersion(),
                vistoria.getCliente().getId(),
                vistoria.getStatus(),
                vistoria.getEndereco(),
                vistoria.getTipoImovel(),
                vistoria.getAmbientes().stream()
                        .map(AmbienteVistoriaResponseDto::from)
                        .toList(),
                vistoria.getDataCriacao(),
                vistoria.getDataConclusao(),
                vistoria.getImagens().stream()
                        .map(image -> ImagemVistoriaResponseDto.from(vistoria.getId(), image))
                        .toList(),
                analysis,
                manifestacoes,
                relatorioCodigoVerificacao,
                apontamentos,
                limpezaPendente,
                vistoria.getDataVistoria()
        );
    }

    private AnaliseVistoria parseAnalysis(Vistoria vistoria) {
        String raw = vistoria.getPreLaudoIa();
        if (raw == null || raw.isBlank() || !raw.stripLeading().startsWith("{")) {
            return null;
        }
        try {
            return preLaudoParser.parse(vistoria, raw);
        } catch (Exception exception) {
            LOGGER.warn("Falha ao interpretar pre_laudo_ia da vistoria {}: {}", vistoria.getId(), exception.getMessage());
            return null;
        }
    }
}

package br.com.vistoriapredial.vistoria.application.report;

import br.com.vistoriapredial.storage.StorageService;
import br.com.vistoriapredial.storage.StoredFile;
import br.com.vistoriapredial.vistoria.application.analysis.AnaliseVistoria;
import br.com.vistoriapredial.vistoria.application.review.DecisaoRevisao;
import br.com.vistoriapredial.vistoria.application.review.RevisaoAchado;
import br.com.vistoriapredial.vistoria.domain.ImagemVistoria;
import br.com.vistoriapredial.vistoria.domain.TipoImovel;
import br.com.vistoriapredial.vistoria.domain.Vistoria;
import br.com.vistoriapredial.vistoria.web.AmbienteVistoriaResponseDto;
import br.com.vistoriapredial.vistoria.web.VistoriaResponseDto;
import br.com.vistoriapredial.vistoria.web.VistoriaResponseMapper;
import com.openhtmltopdf.pdfboxout.PdfRendererBuilder;
import org.springframework.stereotype.Service;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.Base64;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

/**
 * Monta o relatório final em PDF a partir de um template HTML/CSS — mesmos
 * dados já expostos em {@code GET /vistorias/{id}}, só que renderizados pra
 * documento (com as fotos embutidas) em vez de JSON pro frontend.
 */
@Service
public class RelatorioPdfService {

    private static final DateTimeFormatter DATA_HORA =
            DateTimeFormatter.ofPattern("dd/MM/yyyy 'às' HH:mm");

    private final VistoriaResponseMapper responseMapper;
    private final StorageService storageService;

    public RelatorioPdfService(VistoriaResponseMapper responseMapper, StorageService storageService) {
        this.responseMapper = responseMapper;
        this.storageService = storageService;
    }

    public byte[] gerar(Vistoria vistoria) {
        VistoriaResponseDto dto = responseMapper.toResponse(vistoria);
        Map<Long, String> fotos = carregarFotosBase64(vistoria);
        String html = construirHtml(dto, fotos);
        return renderizarPdf(html);
    }

    private Map<Long, String> carregarFotosBase64(Vistoria vistoria) {
        Map<Long, String> fotos = new LinkedHashMap<>();
        for (ImagemVistoria imagem : vistoria.getImagens()) {
            try {
                StoredFile arquivo = storageService.load(imagem.getUrl());
                byte[] bytes = arquivo.resource().getInputStream().readAllBytes();
                String base64 = Base64.getEncoder().encodeToString(bytes);
                fotos.put(imagem.getId(), "data:" + arquivo.mediaType() + ";base64," + base64);
            } catch (RuntimeException | IOException ignored) {
                // Foto pode não estar mais acessível no storage; o relatório
                // segue sem ela nesse card em vez de falhar o PDF inteiro.
            }
        }
        return fotos;
    }

    private byte[] renderizarPdf(String html) {
        try {
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            PdfRendererBuilder builder = new PdfRendererBuilder();
            builder.useFastMode();
            builder.withHtmlContent(html, null);
            builder.toStream(out);
            builder.run();
            return out.toByteArray();
        } catch (IOException exception) {
            throw new UncheckedIOException("Falha ao gerar o PDF do relatório.", exception);
        }
    }

    private String construirHtml(VistoriaResponseDto vistoria, Map<Long, String> fotos) {
        List<AnaliseVistoria.ImagemAnalise> imagensAnalise =
                vistoria.analiseIa() == null ? List.of() : vistoria.analiseIa().imagens();
        int totalAchados = imagensAnalise.stream().mapToInt(img -> img.achados().size()).sum();

        StringBuilder html = new StringBuilder();
        html.append(CABECALHO_HTML);
        html.append("<p class=\"eyebrow\">Relatório de vistoria</p>");
        html.append("<h1>").append(escape(vistoria.endereco())).append("</h1>");
        html.append("<p class=\"meta\">")
                .append(escape(tipoImovelLabel(vistoria.tipoImovel())))
                .append(" · ")
                .append(vistoria.ambientes().size())
                .append(" ambientes · ")
                .append(vistoria.imagens().size())
                .append(" fotos · ")
                .append(totalAchados)
                .append(" apontamentos</p>");

        html.append("<div class=\"resumo\">");
        html.append("<strong>Criada em</strong> ").append(formatar(vistoria.dataCriacao()));
        if (vistoria.dataConclusao() != null) {
            html.append(" · <strong>Concluída/enviada em</strong> ")
                    .append(formatar(vistoria.dataConclusao()));
        }
        html.append("<br/><strong>Status</strong> ").append(escape(vistoria.status().name()));
        html.append("</div>");

        for (AmbienteVistoriaResponseDto ambiente : vistoria.ambientes()) {
            html.append("<p class=\"ambiente-titulo\">").append(escape(ambiente.nome())).append("</p>");

            boolean fotografado = vistoria.imagens().stream()
                    .anyMatch(img -> ambiente.id().equals(img.ambienteId()));
            List<AnaliseVistoria.ImagemAnalise> imagensDoAmbiente = imagensAnalise.stream()
                    .filter(img -> img.ambiente() != null && ambiente.id().equals(img.ambiente().id()))
                    .toList();
            boolean temAchado = imagensDoAmbiente.stream().anyMatch(img -> !img.achados().isEmpty());

            if (!fotografado) {
                html.append(cardSimples("Ainda não fotografado",
                        "Este ambiente foi deixado de fora desta vistoria — confira pessoalmente no local."));
                continue;
            }
            if (!temAchado) {
                html.append(cardSimples("Sem apontamentos nesta área",
                        "Nada chamou atenção nas fotos enviadas."));
                continue;
            }

            for (AnaliseVistoria.ImagemAnalise imagemAnalise : imagensDoAmbiente) {
                for (AnaliseVistoria.AchadoIa achado : imagemAnalise.achados()) {
                    html.append(cardAchado(ambiente, achado, imagemAnalise.imagemId(), fotos, vistoria.manifestacoes()));
                }
            }
        }

        html.append("""
                <footer>
                  Este relatório organiza evidências fotográficas analisadas por inteligência
                  artificial e as manifestações registradas pelo cliente. Não é laudo técnico,
                  diagnóstico estrutural, certificação profissional nem substitui avaliação
                  profissional quando ela for necessária.
                </footer>
                """);
        html.append("</body></html>");
        return html.toString();
    }

    private String cardSimples(String titulo, String descricao) {
        return "<div class=\"achado\"><span class=\"achado-titulo\">" + escape(titulo) + "</span>"
                + "<p class=\"valor\">" + escape(descricao) + "</p></div>";
    }

    private String cardAchado(
            AmbienteVistoriaResponseDto ambiente,
            AnaliseVistoria.AchadoIa achado,
            Long imagemId,
            Map<Long, String> fotos,
            List<RevisaoAchado> manifestacoes) {
        StringBuilder card = new StringBuilder("<div class=\"achado\">");
        card.append("<div class=\"achado-header\">");
        card.append("<span class=\"badge ").append(classeBadge(achado.gravidadeNormalizada())).append("\">")
                .append(escape(labelGravidade(achado.gravidadeNormalizada())))
                .append("</span>");
        String titulo = achado.area() != null && !achado.area().isBlank() ? achado.area() : achado.tipo();
        card.append("<span class=\"achado-titulo\">").append(escape(titulo)).append("</span>");
        card.append("</div>");

        String foto = fotos.get(imagemId);
        if (foto != null) {
            card.append("<img class=\"achado-foto\" src=\"").append(foto).append("\" />");
        }

        card.append("<p class=\"valor\">").append(escape(achado.descricao())).append("</p>");

        if (achado.localizacao() != null && !achado.localizacao().isBlank()) {
            card.append("<p class=\"label\">Localização</p>");
            card.append("<p class=\"valor\">").append(escape(achado.localizacao())).append("</p>");
        }
        if (achado.recomendacao() != null && !achado.recomendacao().isBlank()) {
            card.append("<p class=\"label\">Recomendação</p>");
            card.append("<p class=\"valor\">").append(escape(achado.recomendacao())).append("</p>");
        }

        Optional<RevisaoAchado> manifestacao = manifestacoes.stream()
                .filter(item -> item.matches(imagemId, achado.indice()))
                .findFirst();
        manifestacao.ifPresent(revisao -> {
            card.append("<div class=\"manifestacao\"><strong>Manifestação do cliente (")
                    .append(escape(labelDecisao(revisao.decisao())))
                    .append(")</strong>");
            if (revisao.contexto() != null && !revisao.contexto().isBlank()) {
                card.append(": ").append(escape(revisao.contexto()));
            }
            card.append("</div>");
        });

        card.append("</div>");
        return card.toString();
    }

    private String classeBadge(AnaliseVistoria.GravidadeAchado gravidade) {
        if (gravidade == null) return "badge-warn";
        return switch (gravidade) {
            case BAIXA -> "badge-ok";
            case MEDIA -> "badge-warn";
            case ALTA, CRITICA -> "badge-bad";
        };
    }

    private String labelGravidade(AnaliseVistoria.GravidadeAchado gravidade) {
        if (gravidade == null) return "Checar";
        return switch (gravidade) {
            case BAIXA -> "OK na foto";
            case MEDIA -> "Checar";
            case ALTA, CRITICA -> "Atenção";
        };
    }

    private String labelDecisao(DecisaoRevisao decisao) {
        return switch (decisao) {
            case CONCORDO -> "Concordo";
            case CONTESTO -> "Contestado";
            case CONTEXTO_ADICIONAL -> "Contexto adicional";
            case CONFIRMADO -> "Confirmado";
            case CORRIGIDO -> "Corrigido";
            case REJEITADO -> "Rejeitado";
        };
    }

    private String tipoImovelLabel(TipoImovel tipo) {
        return switch (tipo) {
            case CASA -> "Casa";
            case APARTAMENTO -> "Apartamento";
            case COMERCIAL -> "Comercial";
            case OUTRO -> "Outro";
        };
    }

    private String formatar(LocalDateTime data) {
        return data == null ? "" : data.format(DATA_HORA);
    }

    private String escape(String texto) {
        if (texto == null) return "";
        return texto
                .replace("&", "&amp;")
                .replace("<", "&lt;")
                .replace(">", "&gt;")
                .replace("\"", "&quot;");
    }

    private static final String CABECALHO_HTML = """
            <html><head><meta charset="UTF-8" />
            <style>
              body { font-family: Helvetica, Arial, sans-serif; color: #121316; font-size: 12px; }
              h1 { font-size: 20px; margin-bottom: 2px; }
              .eyebrow { font-size: 10px; letter-spacing: 1px; text-transform: uppercase; color: #0F766E; font-weight: bold; }
              .meta { color: #5A6072; font-size: 11px; margin-bottom: 14px; }
              .resumo { background: #F4FBFA; border: 1px solid #CCFBF1; border-radius: 8px; padding: 10px 14px; margin-bottom: 20px; font-size: 11.5px; }
              .ambiente-titulo { font-size: 13px; font-weight: bold; text-transform: uppercase; letter-spacing: 0.5px; color: #5A6072; margin: 22px 0 8px; border-bottom: 1px solid #E8EAF0; padding-bottom: 4px; }
              .achado { border: 1px solid #E8EAF0; border-radius: 8px; padding: 12px; margin-bottom: 12px; page-break-inside: avoid; }
              .achado-header { display: block; margin-bottom: 6px; }
              .achado-titulo { font-size: 13px; font-weight: bold; }
              .badge { display: inline-block; border-radius: 999px; padding: 2px 10px; font-size: 10px; font-weight: bold; float: right; }
              .badge-ok { background: #D1FADF; color: #027A48; }
              .badge-warn { background: #FEF0C7; color: #B54708; }
              .badge-bad { background: #FEE4E2; color: #B42318; }
              .achado-foto { width: 100%; height: 200px; border-radius: 6px; margin: 8px 0; }
              .label { font-size: 10px; text-transform: uppercase; letter-spacing: 0.5px; color: #9AA1B4; font-weight: bold; margin-top: 8px; }
              .valor { font-size: 11.5px; line-height: 1.5; }
              .manifestacao { background: #F9FAFB; border-left: 3px solid #0F766E; padding: 6px 10px; margin-top: 8px; font-size: 11px; }
              footer { margin-top: 30px; padding-top: 10px; border-top: 1px solid #E8EAF0; font-size: 9.5px; color: #9AA1B4; }
            </style></head><body>
            """;
}

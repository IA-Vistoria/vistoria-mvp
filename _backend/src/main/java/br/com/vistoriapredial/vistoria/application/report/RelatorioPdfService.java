package br.com.vistoriapredial.vistoria.application.report;

import br.com.vistoriapredial.vistoria.application.ImageDimensionGuard;
import br.com.vistoriapredial.storage.StorageService;
import br.com.vistoriapredial.vistoria.application.playbook.PlaybookVerificacao;
import br.com.vistoriapredial.storage.ImagemOrientada;
import br.com.vistoriapredial.storage.StoredFile;
import br.com.vistoriapredial.vistoria.application.analysis.AnaliseVistoria;
import br.com.vistoriapredial.vistoria.application.review.DecisaoRevisao;
import br.com.vistoriapredial.vistoria.application.review.RevisaoAchado;
import br.com.vistoriapredial.vistoria.domain.ImagemVistoria;
import br.com.vistoriapredial.vistoria.domain.TipoImovel;
import br.com.vistoriapredial.vistoria.domain.Vistoria;
import br.com.vistoriapredial.vistoria.domain.VistoriaStatus;
import br.com.vistoriapredial.vistoria.domain.ElementoInspecao;
import br.com.vistoriapredial.vistoria.web.AmbienteVistoriaResponseDto;
import br.com.vistoriapredial.vistoria.web.ApontamentoResponseDto;
import br.com.vistoriapredial.vistoria.web.ImagemVistoriaResponseDto;
import br.com.vistoriapredial.vistoria.web.LimpezaPendenteResponseDto;
import br.com.vistoriapredial.vistoria.web.VistoriaResponseDto;
import br.com.vistoriapredial.vistoria.web.VistoriaResponseMapper;
import com.openhtmltopdf.pdfboxout.PdfRendererBuilder;
import org.springframework.stereotype.Service;

import java.util.Objects;
import java.util.stream.Collectors;
import javax.imageio.ImageIO;
import java.awt.BasicStroke;
import java.awt.Color;
import java.awt.Font;
import java.awt.FontMetrics;
import java.awt.Graphics2D;
import java.awt.RenderingHints;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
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
    private static final ZoneId FUSO_VISTORIA = ZoneId.of("America/Sao_Paulo");

    private final VistoriaResponseMapper responseMapper;
    private final StorageService storageService;
    private final PlaybookVerificacao playbook;

    public RelatorioPdfService(VistoriaResponseMapper responseMapper, StorageService storageService,
                               PlaybookVerificacao playbook) {
        this.responseMapper = responseMapper;
        this.storageService = storageService;
        this.playbook = playbook;
    }

    public byte[] gerar(Vistoria vistoria) {
        VistoriaResponseDto dto = responseMapper.toResponse(vistoria);
        Map<Long, FotoPdf> fotos = carregarFotos(vistoria);
        String html = construirHtml(dto, fotos);
        return renderizarPdf(html);
    }

    /**
     * Foto já decodificada e redimensionada (ver {@link #ajustarParaCaixa}),
     * pronta pra: (a) virar atributos HTML {@code width}/{@code height}
     * explícitos no {@code <img>} — não CSS, porque é o jeito que funciona de
     * verdade no openhtmltopdf (ver comentário em
     * {@link #LARGURA_MAXIMA_FOTO_RELATORIO}) — e (b) ter a marcação "área
     * apontada" desenhada direto nos pixels por {@link #marcarArea}, já que
     * cada achado da mesma foto pode apontar uma área diferente (não dá pra
     * pré-calcular um único data URI por imagem). {@code imagem} vem nulo
     * quando o formato não pôde ser decodificado aqui (ex: WebP, que o
     * ImageIO não lê sem plugin extra); nesse caso cai pro fallback bruto,
     * sem marcação e sem width/height.
     */
    private record FotoPdf(BufferedImage imagem, byte[] fallbackBytes, String fallbackMediaType,
                            int largura, int altura) {
        boolean decodificavel() {
            return imagem != null;
        }
    }

    /**
     * Caixa máxima (em pixels) pra foto do achado no PDF. Nunca recorta — só
     * reduz a resolução até caber dentro dessa caixa, preservando a
     * proporção original inteira (ver {@link #cardAchado}: o achado pode
     * estar em qualquer parte da foto, inclusive perto de uma borda, e um
     * recorte cego já cortou o próprio defeito apontado fora da imagem
     * mostrada no relatório, confirmado pelo usuário com uma foto real de
     * obra). O tamanho final já sai calculado aqui (em vez de contar com
     * {@code width:auto}/{@code max-height} no CSS) porque o openhtmltopdf
     * não resolve bem esse dimensionamento automático de imagem — testado e
     * confirmado: a foto saía cortada bem antes do fim real dela.
     */
    private static final int LARGURA_MAXIMA_FOTO_RELATORIO = 680;
    private static final int ALTURA_MAXIMA_FOTO_RELATORIO = 520;

    private Map<Long, FotoPdf> carregarFotos(Vistoria vistoria) {
        Map<Long, FotoPdf> fotos = new LinkedHashMap<>();
        for (ImagemVistoria imagem : vistoria.getImagens()) {
            try {
                StoredFile arquivo = storageService.load(imagem.getUrl());
                byte[] bytes;
                try (var input = arquivo.resource().getInputStream()) {
                    bytes = input.readAllBytes();
                }
                ImageDimensionGuard.validate(bytes);
                fotos.put(imagem.getId(), ajustarParaCaixa(
                        bytes, arquivo.mediaType().toString(),
                        LARGURA_MAXIMA_FOTO_RELATORIO, ALTURA_MAXIMA_FOTO_RELATORIO));
            } catch (RuntimeException | IOException ignored) {
                // Foto pode não estar mais acessível no storage; o relatório
                // segue sem ela nesse card em vez de falhar o PDF inteiro.
            }
        }
        return fotos;
    }

    /**
     * Decodifica e reduz a imagem (preservando a proporção inteira, sem
     * recortar nada) até caber dentro de {@code maxLargura}x{@code
     * maxAltura}; nunca amplia uma foto menor que a caixa. Sempre devolve a
     * imagem já convertida pra RGB opaco (sem canal alfa), porque ela ainda
     * vai ser reaproveitada depois em {@link #marcarArea} e reencodada como
     * JPEG em {@link #blocoFoto} — JPEG não tem canal alfa. Se o formato não
     * puder ser decodificado aqui (ex: WebP, que o ImageIO não lê sem plugin
     * extra), devolve um {@link FotoPdf} só com os bytes originais; nesse
     * caso não dá pra desenhar a marcação nem fixar width/height.
     */
    private FotoPdf ajustarParaCaixa(byte[] original, String mediaTypeOriginal, int maxLargura, int maxAltura) {
        BufferedImage lida;
        try {
            lida = ImageIO.read(new java.io.ByteArrayInputStream(original));
        } catch (IOException exception) {
            lida = null;
        }
        if (lida == null) {
            return new FotoPdf(null, original, mediaTypeOriginal, 0, 0);
        }
        BufferedImage orientada = aplicarOrientacaoExif(original, lida);
        BufferedImage rgb = paraRgbOpaco(orientada);
        int largura = rgb.getWidth();
        int altura = rgb.getHeight();
        double escala = Math.min(1.0, Math.min((double) maxLargura / largura, (double) maxAltura / altura));
        if (escala >= 1.0) {
            return new FotoPdf(rgb, null, null, largura, altura);
        }
        int novaLargura = Math.max(1, (int) Math.round(largura * escala));
        int novaAltura = Math.max(1, (int) Math.round(altura * escala));
        BufferedImage reduzida = new BufferedImage(novaLargura, novaAltura, BufferedImage.TYPE_INT_RGB);
        Graphics2D g = reduzida.createGraphics();
        g.setRenderingHint(RenderingHints.KEY_INTERPOLATION, RenderingHints.VALUE_INTERPOLATION_BILINEAR);
        g.drawImage(rgb, 0, 0, novaLargura, novaAltura, null);
        g.dispose();
        return new FotoPdf(reduzida, null, null, novaLargura, novaAltura);
    }

    static BufferedImage aplicarOrientacaoExif(byte[] bytes, BufferedImage imagem) {
        return ImagemOrientada.aplicar(bytes, imagem);
    }

    private BufferedImage paraRgbOpaco(BufferedImage origem) {
        if (origem.getType() == BufferedImage.TYPE_INT_RGB) {
            return origem;
        }
        BufferedImage copia = new BufferedImage(origem.getWidth(), origem.getHeight(), BufferedImage.TYPE_INT_RGB);
        Graphics2D g = copia.createGraphics();
        g.drawImage(origem, 0, 0, Color.WHITE, null);
        g.dispose();
        return copia;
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

    private String construirHtml(VistoriaResponseDto vistoria, Map<Long, FotoPdf> fotos) {
        List<AnaliseVistoria.ImagemAnalise> imagensAnalise =
                vistoria.analiseIa() == null ? List.of() : vistoria.analiseIa().imagens();
        List<ApontamentoResponseDto> apontamentos =
                vistoria.apontamentos() != null ? vistoria.apontamentos() : List.of();
        int totalApontamentos = apontamentos.size();

        List<RevisaoAchado> manifestacoesValidas = vistoria.manifestacoes().stream()
                .filter(manifestacao -> imagensAnalise.stream()
                        .anyMatch(img -> Objects.equals(img.imagemId(), manifestacao.imagemId())
                                && manifestacao.indiceAchado() >= 0
                                && manifestacao.indiceAchado() < img.achados().size()))
                .toList();

        RastreabilidadeRelatorio rastro = RastreabilidadeRelatorio.de(vistoria);
        StringBuilder html = new StringBuilder();
        html.append(CABECALHO_HTML);
        html.append(estiloPagina(vistoria.id()));
        html.append("</head><body>");
        html.append("<p class=\"eyebrow\">Relatório de vistoria</p>");
        html.append("<h1>").append(escape(vistoria.endereco())).append("</h1>");
        html.append("<p class=\"meta\">")
                .append(escape(tipoImovelLabel(vistoria.tipoImovel())))
                .append(" · ")
                .append(plural(vistoria.ambientes().size(), "ambiente", "ambientes"))
                .append(" · ")
                .append(plural(vistoria.imagens().size(), "foto", "fotos"))
                .append(" · ")
                .append(plural(totalApontamentos, "apontamento", "apontamentos"))
                .append("</p>");
        html.append(seloParcial(rastro));

        html.append("<div class=\"resumo\">");
        if (vistoria.dataVistoria() != null) {
            html.append("<strong>Data da vistoria:</strong> ")
                    .append(formatar(vistoria.dataVistoria()))
                    .append(" · ");
        }
        html.append("<strong>Criada em</strong> ").append(formatar(vistoria.dataCriacao()));
        if (vistoria.dataConclusao() != null) {
            html.append(" · <strong>Formalizada em</strong> ")
                    .append(formatar(vistoria.dataConclusao()));
        }
        html.append("<br/><strong>Status</strong> ").append(escape(rotuloStatus(vistoria.status())));
        html.append(resumoVerificacao(rastro));
        html.append("</div>");
        // O aviso fica na seção inicial: no fim do documento ele chegava a
        // ocupar uma página sozinho (A07).
        html.append("<p class=\"aviso\">").append(AVISO_RELATORIO).append("</p>");

        html.append(blocoResumo(rastro));
        html.append(blocoOQuePedirAConstrutora(rastro));
        html.append(blocoCobertura(rastro));

        for (AmbienteVistoriaResponseDto ambiente : vistoria.ambientes()) {
            List<String> blocos = blocosDoAmbiente(vistoria, ambiente, imagensAnalise, apontamentos, fotos, manifestacoesValidas, rastro);
            // Título e primeiro bloco ficam juntos para o título nunca fechar uma página.
            html.append("<div class=\"ambiente-inicio\"><p class=\"ambiente-titulo\">")
                    .append(escape(ambiente.nome())).append("</p>");
            if (!blocos.isEmpty()) {
                html.append(blocos.get(0));
            }
            html.append("</div>");
            blocos.stream().skip(1).forEach(html::append);
        }

        html.append(blocoAtlas(rastro, fotos));
        html.append("</body></html>");
        return html.toString();
    }

    private List<String> blocosDoAmbiente(
            VistoriaResponseDto vistoria,
            AmbienteVistoriaResponseDto ambiente,
            List<AnaliseVistoria.ImagemAnalise> imagensAnalise,
            List<ApontamentoResponseDto> apontamentos,
            Map<Long, FotoPdf> fotos,
            List<RevisaoAchado> manifestacoesValidas,
            RastreabilidadeRelatorio rastro) {
        List<String> blocos = new ArrayList<>();
        boolean fotografado = vistoria.imagens().stream()
                .anyMatch(img -> ambiente.id().equals(img.ambienteId()));
        List<AnaliseVistoria.ImagemAnalise> imagensDoAmbiente = imagensAnalise.stream()
                .filter(img -> img.ambiente() != null
                        ? ambiente.id().equals(img.ambiente().id())
                        : vistoria.imagens().stream().anyMatch(evidencia ->
                                img.imagemId().equals(evidencia.id())
                                        && ambiente.id().equals(evidencia.ambienteId())))
                .toList();

        List<ApontamentoResponseDto> apontamentosAmbiente = apontamentos.stream()
                .filter(a -> ambiente.id().equals(a.ambienteId()))
                .toList();

        Optional<LimpezaPendenteResponseDto> limpezaAmbiente = vistoria.limpezaPendente() == null
                ? Optional.empty()
                : vistoria.limpezaPendente().stream()
                        .filter(l -> ambiente.id().equals(l.ambienteId()))
                        .findFirst();

        if (!fotografado) {
            blocos.add(cardSimples("Ainda não fotografado",
                    "Este ambiente foi deixado de fora desta vistoria — confira pessoalmente no local."));
            return blocos;
        }
        if (imagensDoAmbiente.isEmpty()) {
            blocos.add(cardSimples("Fotos ainda sem análise",
                    "As fotos deste ambiente não foram analisadas — confira pessoalmente no local."));
            return blocos;
        }
        if (apontamentosAmbiente.isEmpty() && limpezaAmbiente.isEmpty() && todasInsuficientes(imagensDoAmbiente)) {
            blocos.add(cardSimples("As fotos deste ambiente não permitiram análise",
                    "A qualidade das fotos não permitiu concluir a análise visual deste ambiente."));
            return blocos;
        }
        if (apontamentosAmbiente.isEmpty() && limpezaAmbiente.isEmpty()) {
            boolean haInsuficiente = imagensDoAmbiente.stream().anyMatch(imagem -> imagem.qualidade() != null
                    && (imagem.qualidade().nivel() == AnaliseVistoria.QualidadeEvidencia.INSUFICIENTE
                        || Boolean.FALSE.equals(imagem.qualidade().utilizavel())));
            if (haInsuficiente) {
                blocos.add(cardSimples("Parte das fotos não permitiu análise",
                        "A ausência de apontamentos nas outras fotos não conclui a avaliação deste ambiente."));
                return blocos;
            }
            blocos.add(cardSimples("Sem apontamentos nesta área",
                    "Nada chamou atenção nas fotos enviadas."));
            return blocos;
        }

        limpezaAmbiente.ifPresent(limpeza -> {
            String elementosStr = limpeza.elementos().stream()
                    .map(ElementoInspecao::rotulo)
                    .collect(Collectors.joining(", "));
            blocos.add("<div class=\"limpeza-pendente\"><strong>Limpeza final pendente:</strong> "
                    + escape(elementosStr) + "</div>");
        });

        for (ApontamentoResponseDto ap : apontamentosAmbiente) {
            blocos.add(cardApontamento(ambiente, ap, vistoria.analiseIa(), fotos, manifestacoesValidas, rastro));
        }
        return blocos;
    }

    private static final String AVISO_RELATORIO =
            "Este relatório organiza evidências fotográficas analisadas por inteligência artificial e as "
            + "manifestações registradas pelo cliente. Não é laudo técnico, diagnóstico estrutural, certificação "
            + "profissional nem substitui avaliação profissional quando ela for necessária.";

    /**
     * Margens e caixas de margem da página: identificação da vistoria no topo e
     * numeração no rodapé, em toda página. Usa o ID da vistoria, que existe antes
     * do PDF e não depende do SHA final do arquivo.
     */
    private String estiloPagina(Long vistoriaId) {
        String identificacao = "Relatório de vistoria · Vistoria nº " + (vistoriaId == null ? "—" : vistoriaId);
        return "<style>@page { size: A4; margin: 20mm 14mm 18mm 14mm;"
                + " @top-left { content: \"" + identificacao + "\"; font-family: Helvetica, Arial, sans-serif;"
                + " font-size: 9px; color: #5A6072; }"
                + " @bottom-right { content: \"Página \" counter(page) \" de \" counter(pages);"
                + " font-family: Helvetica, Arial, sans-serif; font-size: 9px; color: #5A6072; } }</style>";
    }

    /**
     * Lista o que pedir usando só títulos do catálogo e IDs do relatório. A
     * recomendação livre do provider não vira pedido (AD-014); contestados e
     * não avaliados ficam fora.
     */
    /**
     * Resumo da primeira página (AC-P1): contagens por gravidade e por ambiente, tiradas da mesma lista que numera
     * os apontamentos do corpo (A01, A02…), para o resumo nunca discordar do documento. As faixas usam os mesmos
     * rótulos dos selos dos cartões. Sem apontamentos, diz isso sem sugerir imóvel aprovado.
     */
    private String blocoResumo(RastreabilidadeRelatorio rastro) {
        List<ApontamentoResponseDto> apontamentos = rastro.apontamentosOrdenados();
        StringBuilder sb = new StringBuilder("<div class=\"resumo-apontamentos\">")
                .append("<p class=\"pedidos-titulo\">Resumo dos apontamentos</p>");
        if (apontamentos.isEmpty()) {
            return sb.append("<p class=\"valor\">Nenhum apontamento da IA nas fotos analisadas. Isso não significa que ")
                    .append("o imóvel está sem problemas: veja abaixo a cobertura de cada ambiente.</p></div>")
                    .toString();
        }

        Map<String, Long> porGravidade = new LinkedHashMap<>();
        for (var faixa : List.of(AnaliseVistoria.GravidadeAchado.ALTA, AnaliseVistoria.GravidadeAchado.MEDIA,
                AnaliseVistoria.GravidadeAchado.BAIXA)) {
            porGravidade.put(labelGravidade(faixa), 0L);
        }
        apontamentos.forEach(ap -> porGravidade.merge(labelGravidade(ap.gravidade()), 1L, Long::sum));
        Map<String, Long> porAmbiente = apontamentos.stream().collect(Collectors.groupingBy(
                ap -> ap.ambienteNome() == null ? "Sem ambiente" : ap.ambienteNome(),
                LinkedHashMap::new, Collectors.counting()));

        sb.append("<table class=\"resumo-tabela\"><tr><td class=\"resumo-coluna\">")
                .append("<p class=\"resumo-subtitulo\">Por gravidade</p><table class=\"resumo-linhas\">");
        porGravidade.forEach((rotulo, quantidade) -> sb.append("<tr><td>").append(escape(rotulo))
                .append("</td><td class=\"resumo-qtde\">").append(quantidade).append("</td></tr>"));
        sb.append("</table></td><td class=\"resumo-coluna\">")
                .append("<p class=\"resumo-subtitulo\">Por ambiente</p><table class=\"resumo-linhas\">");
        porAmbiente.forEach((ambiente, quantidade) -> sb.append("<tr><td>").append(escape(ambiente))
                .append("</td><td class=\"resumo-qtde\">").append(quantidade).append("</td></tr>"));
        sb.append("</table></td></tr></table>")
                .append("<p class=\"resumo-total\">Total: ").append(apontamentos.size())
                .append(apontamentos.size() == 1 ? " apontamento" : " apontamentos").append("</p></div>");
        return sb.toString();
    }

    private String blocoOQuePedirAConstrutora(RastreabilidadeRelatorio rastro) {
        List<ApontamentoResponseDto> pedidos = rastro.apontamentosOrdenados().stream()
                .filter(ap -> {
                    RastreabilidadeRelatorio.LeituraDecisao leitura = rastro.leitura(ap);
                    return leitura != RastreabilidadeRelatorio.LeituraDecisao.CONTESTADO
                            && leitura != RastreabilidadeRelatorio.LeituraDecisao.NAO_AVALIADO;
                })
                .toList();
        if (pedidos.isEmpty()) {
            return "";
        }
        StringBuilder sb = new StringBuilder("<div class=\"pedidos-construtora\">");
        sb.append("<p class=\"pedidos-titulo\">O que pedir à construtora</p><div class=\"pedidos-lista\">");
        for (ApontamentoResponseDto ap : pedidos) {
            sb.append("<p class=\"pedido-linha\"><strong>").append(rastro.idApontamento(ap)).append(" · ")
                    .append(escape(ap.ambienteNome())).append(" · ").append(escape(ap.titulo())).append("</strong>")
                    .append(" (fotos ").append(String.join(", ", rastro.fotosDoApontamento(ap))).append(")</p>")
                    .append("<p class=\"pedido-recomendacao\">Pedido: ").append(escape(textoDoPedido(ap))).append("</p>");
        }
        sb.append("</div></div>");
        return sb.toString();
    }

    /**
     * Pedido redigido pela aplicação a partir do playbook (ação + elemento + ambiente). Nunca usa a recomendação
     * livre do provider (AD-014); sem tipo de defeito reconhecido cai na entrada global do playbook.
     */
    private String textoDoPedido(ApontamentoResponseDto ap) {
        return PlaybookVerificacao.resolverTexto(
                playbook.resolver(ap.defeito(), ap.elemento()).pedido(), ap.ambienteNome(), ap.elemento());
    }

    /** Aviso no topo quando o relatório é parcial; a cobertura detalhada continua mais abaixo. */
    private String seloParcial(RastreabilidadeRelatorio rastro) {
        RastreabilidadeRelatorio.Parcialidade p = rastro.parcialidade();
        if (!p.parcial()) {
            return "";
        }
        List<String> motivos = new ArrayList<>();
        if (p.ambientesComLacuna() > 0) {
            motivos.add(p.ambientesComLacuna() + " de " + plural(p.ambientesTotal(), "ambiente", "ambientes")
                    + " com lacuna de cobertura");
        }
        if (p.naoAvaliados() > 0) {
            motivos.add(plural(p.naoAvaliados(), "apontamento não avaliado", "apontamentos não avaliados"));
        }
        if (p.esclarecimentosSemConclusao() > 0) {
            motivos.add(plural(p.esclarecimentosSemConclusao(),
                    "esclarecimento por foto sem conclusão", "esclarecimentos por foto sem conclusão"));
        }
        if (p.pontosSemEsclarecimento() > 0) {
            motivos.add(p.pontosSemEsclarecimento() == 1
                    ? "1 ponto seguiu sem esclarecimento"
                    : p.pontosSemEsclarecimento() + " pontos seguiram sem esclarecimento");
        }
        return "<div class=\"parcial\"><p class=\"parcial-titulo\">Relatório parcial</p>"
                + "<p class=\"parcial-motivos\">" + escape(String.join(" · ", motivos)) + "</p></div>";
    }

    /** Cobertura do imóvel e respostas: lacunas visíveis antes dos detalhes. */
    private String blocoCobertura(RastreabilidadeRelatorio rastro) {
        List<RastreabilidadeRelatorio.CoberturaAmbiente> cobertura = rastro.cobertura();
        long suficientes = cobertura.stream()
                .filter(c -> c.situacao() == RastreabilidadeRelatorio.SituacaoCobertura.SUFICIENTE).count();
        StringBuilder sb = new StringBuilder("<div class=\"cobertura\"><p class=\"pedidos-titulo\">Cobertura do imóvel</p><ul>");
        sb.append("<li>").append(suficientes).append(" de ").append(cobertura.size())
                .append(cobertura.size() == 1 ? " ambiente" : " ambientes").append(" com evidência suficiente</li>");
        for (RastreabilidadeRelatorio.CoberturaAmbiente c : cobertura) {
            String lacuna = switch (c.situacao()) {
                case SEM_FOTOS -> "sem fotos";
                case SEM_ANALISE -> "fotos sem análise";
                case INSUFICIENTE -> "fotos insuficientes para avaliar";
                case QUALIDADE_DESCONHECIDA -> "qualidade das fotos não informada";
                case SUFICIENTE -> null;
            };
            if (lacuna != null) {
                sb.append("<li class=\"lacuna\">").append(escape(c.ambiente().nome())).append(": ").append(lacuna).append("</li>");
            }
            if (!c.dispensados().isEmpty()) {
                sb.append("<li>Itens marcados como inexistentes em ").append(escape(c.ambiente().nome())).append(": ")
                        .append(escape(String.join(", ", c.dispensados()))).append("</li>");
            }
        }
        Map<RastreabilidadeRelatorio.LeituraDecisao, Long> leituras = rastro.contagemLeituras();
        if (!rastro.apontamentosOrdenados().isEmpty()) {
            sb.append("<li>Respostas do cliente: ")
                    .append(plural(leituras.get(RastreabilidadeRelatorio.LeituraDecisao.CONFIRMADO), "confirmado", "confirmados"))
                    .append(" · ")
                    .append(plural(leituras.get(RastreabilidadeRelatorio.LeituraDecisao.CONTESTADO), "contestado", "contestados"))
                    .append(" · ")
                    .append(leituras.get(RastreabilidadeRelatorio.LeituraDecisao.CONTEXTO)).append(" com contexto")
                    .append(" · ")
                    .append(plural(leituras.get(RastreabilidadeRelatorio.LeituraDecisao.NAO_AVALIADO), "não avaliado", "não avaliados"));
            long pendentes = leituras.get(RastreabilidadeRelatorio.LeituraDecisao.PENDENTE);
            if (pendentes > 0) sb.append(" · ").append(plural(pendentes, "sem resposta", "sem resposta"));
            sb.append("</li>");
        }
        sb.append("</ul></div>");
        return sb.toString();
    }

    private static String plural(long n, String singular, String plural) {
        return n + " " + (n == 1 ? singular : plural);
    }

    private static final int LARGURA_FOTO_ATLAS = 330;
    private static final int ALTURA_FOTO_ATLAS = 250;

    /**
     * Atlas com todas as fotos inteiras (sem recorte), identificadas por F01…,
     * cômodo, categoria, data e apontamentos que as citam. Foto ausente no
     * storage fica registrada como indisponível, nunca substituída.
     */
    private String blocoAtlas(RastreabilidadeRelatorio rastro, Map<Long, FotoPdf> fotos) {
        List<ImagemVistoriaResponseDto> ordenadas = rastro.fotosOrdenadas();
        if (ordenadas.isEmpty()) {
            return "";
        }
        StringBuilder sb = new StringBuilder("<div class=\"atlas\">");
        for (int i = 0; i < ordenadas.size(); i += 2) {
            StringBuilder linha = new StringBuilder("<table class=\"atlas-linha\"><tr>");
            for (int j = i; j < Math.min(i + 2, ordenadas.size()); j++) {
                linha.append("<td>").append(itemAtlas(rastro, ordenadas.get(j), fotos.get(ordenadas.get(j).id()))).append("</td>");
            }
            if (i + 1 >= ordenadas.size()) linha.append("<td></td>");
            linha.append("</tr></table>");
            // O título do atlas acompanha a primeira linha de fotos.
            sb.append(i == 0 ? "<div class=\"ambiente-inicio\"><p class=\"ambiente-titulo\">Atlas de fotos</p>" + linha + "</div>" : linha);
        }
        sb.append("</div>");
        return sb.toString();
    }

    private String itemAtlas(RastreabilidadeRelatorio rastro, ImagemVistoriaResponseDto imagem, FotoPdf foto) {
        String id = rastro.idFoto(imagem.id());
        String comodo = escape(imagem.ambienteNome() == null ? "Sem cômodo" : imagem.ambienteNome());
        if (foto == null) {
            return "<p class=\"atlas-legenda\"><strong>" + id + " · " + comodo
                    + " · foto indisponível no armazenamento</strong></p>";
        }
        StringBuilder sb = new StringBuilder();
        if (foto.decodificavel()) {
            BufferedImage reduzida = reduzir(foto.imagem(), LARGURA_FOTO_ATLAS, ALTURA_FOTO_ATLAS);
            sb.append("<img class=\"atlas-foto\" src=\"data:image/jpeg;base64,")
                    .append(Base64.getEncoder().encodeToString(codificarJpeg(reduzida)))
                    .append("\" width=\"").append(reduzida.getWidth()).append("\" height=\"").append(reduzida.getHeight()).append("\" />");
        } else {
            sb.append("<img class=\"atlas-foto\" src=\"data:").append(foto.fallbackMediaType()).append(";base64,")
                    .append(Base64.getEncoder().encodeToString(foto.fallbackBytes())).append("\" />");
        }
        String categoria = imagem.categoria() == null ? "" : switch (imagem.categoria()) {
            case VISAO_GERAL -> " · Visão geral";
            case DETALHE -> " · Detalhe";
        };
        sb.append("<p class=\"atlas-legenda\"><strong>").append(id).append(" · ").append(comodo).append("</strong>")
                .append(categoria).append(" · ").append(formatar(imagem.dataUpload()));
        String qualidade = rastro.qualidadeDaFoto(imagem.id());
        if (qualidade != null) {
            sb.append(" · <strong>").append(qualidade).append("</strong>");
        }
        List<String> citacoes = rastro.apontamentosDaFoto(imagem.id());
        if (!citacoes.isEmpty()) {
            sb.append(" · Apontamentos: ").append(String.join(", ", citacoes));
        }
        sb.append("</p>");
        return sb.toString();
    }

    private BufferedImage reduzir(BufferedImage origem, int maxLargura, int maxAltura) {
        double escala = Math.min(1.0, Math.min((double) maxLargura / origem.getWidth(), (double) maxAltura / origem.getHeight()));
        int largura = Math.max(1, (int) Math.round(origem.getWidth() * escala));
        int altura = Math.max(1, (int) Math.round(origem.getHeight() * escala));
        BufferedImage reduzida = new BufferedImage(largura, altura, BufferedImage.TYPE_INT_RGB);
        Graphics2D g = reduzida.createGraphics();
        g.setRenderingHint(RenderingHints.KEY_INTERPOLATION, RenderingHints.VALUE_INTERPOLATION_BILINEAR);
        g.drawImage(origem, 0, 0, largura, altura, null);
        g.dispose();
        return reduzida;
    }

    private String cardApontamento(
            AmbienteVistoriaResponseDto ambiente,
            ApontamentoResponseDto apontamento,
            AnaliseVistoria analise,
            Map<Long, FotoPdf> fotos,
            List<RevisaoAchado> manifestacoes,
            RastreabilidadeRelatorio rastro) {
        StringBuilder card = new StringBuilder("<div class=\"achado\"><div class=\"achado-corpo\">");

        Long imagemId = apontamento.representante().imagemId();
        int indiceAchado = apontamento.representante().indiceAchado();
        AnaliseVistoria.AchadoIa achadoRep = encontrarAchado(analise, imagemId, indiceAchado);

        card.append("<div class=\"achado-foto-coluna\">");
        FotoPdf foto = fotos.get(imagemId);
        if (foto != null) {
            card.append(blocoFoto(foto, achadoRep != null ? achadoRep.areaMarcada() : null));
            if (foto.decodificavel()) {
                // O recorte é complementar: a foto inteira está no atlas.
                card.append("<p class=\"recorte-legenda\">Recorte da ").append(rastro.idFoto(imagemId))
                        .append(" · foto inteira no atlas</p>");
            }
        } else {
            card.append("<p class=\"recorte-legenda\">").append(rastro.idFoto(imagemId))
                    .append(" indisponível no armazenamento</p>");
        }
        card.append("</div>");

        card.append("<div class=\"achado-texto-coluna\">");
        // Identifica o cômodo também quando o card cai numa página de continuação.
        card.append("<p class=\"achado-comodo\">").append(rastro.idApontamento(apontamento)).append(" · ")
                .append(escape(ambiente.nome())).append("</p>");
        card.append("<div class=\"achado-header\">");
        card.append("<span class=\"badge ").append(classeBadge(apontamento.gravidade())).append("\">")
                .append(escape(labelGravidade(apontamento.gravidade())))
                .append("</span>");
        card.append("<span class=\"achado-titulo\">").append(escape(apontamento.titulo())).append("</span>");
        if (apontamento.fotos() != null && apontamento.fotos().size() > 1) {
            card.append("<span class=\"visto-fotos\">Visto em ")
                    .append(apontamento.fotos().size())
                    .append(" fotos</span>");
        }
        card.append("</div>");

        card.append("<p class=\"fotos-ref\">Fotos: ").append(String.join(", ", rastro.fotosDoApontamento(apontamento))).append("</p>");
        String descricao = achadoRep != null && achadoRep.descricao() != null ? achadoRep.descricao() : apontamento.titulo();
        card.append("<p class=\"label\">Observação da análise automática</p>");
        card.append("<p class=\"valor\">").append(escape(descricao)).append("</p>");

        AnaliseVistoria.ConfiancaAchado confianca = achadoRep != null ? achadoRep.confiancaNormalizada() : apontamento.confianca();
        if (confianca != null) {
            card.append("<p class=\"confianca\">Confiança da IA: ")
                    .append(confianca.name().toLowerCase(java.util.Locale.ROOT)
                            .replace("media", "média"))
                    .append("</p>");
        }

        if (achadoRep != null && achadoRep.recomendacao() != null && !achadoRep.recomendacao().isBlank()) {
            card.append("<p class=\"label\">Recomendação da análise automática</p>");
            card.append("<p class=\"valor\">").append(escape(achadoRep.recomendacao())).append("</p>");
        }

        if (achadoRep != null && achadoRep.localizacao() != null && !achadoRep.localizacao().isBlank()) {
            card.append("<p class=\"label\">Localização</p>");
            card.append("<p class=\"valor\">").append(escape(achadoRep.localizacao())).append("</p>");
        }

        if (rastro.leitura(apontamento) == RastreabilidadeRelatorio.LeituraDecisao.NAO_AVALIADO) {
            card.append("<div class=\"manifestacao\"><strong>Não avaliado pelo cliente</strong></div>");
        } else if (apontamento.decisao() != null && !apontamento.decisao().isBlank()) {
            card.append("<div class=\"manifestacao\"><strong>Resposta do cliente:</strong> ")
                    .append(escape(labelDecisaoStr(apontamento.decisao())));

            if (manifestacoes != null) {
                manifestacoes.stream()
                        .filter(m -> apontamento.membros().stream().anyMatch(mb -> m.matches(mb.imagemId(), mb.indiceAchado())))
                        .filter(m -> m.contexto() != null && !m.contexto().isBlank())
                        .findFirst()
                        .ifPresent(revisao -> card.append(" — ").append(escape(revisao.contexto())));
            }
            card.append("</div>");
        }

        card.append("</div>"); // achado-texto-coluna
        card.append("</div></div>"); // achado-corpo, achado
        card.append(blocoComparacoes(ambiente, apontamento, analise, fotos, rastro));
        return card.toString();
    }

    private static final int LARGURA_FOTO_PONTO = 300;
    private static final int ALTURA_FOTO_PONTO = 230;
    private static final String LIMITACAO_FIXA_COMPARACAO =
            "Leitura automática por inteligência artificial: não é laudo técnico e não prova a existência "
            + "nem a inexistência do problema.";
    private static final com.fasterxml.jackson.databind.ObjectMapper MAPPER_HISTORICO =
            com.fasterxml.jackson.databind.json.JsonMapper.builder().findAndAddModules().build();

    /**
     * Esclarecimentos por foto do ponto: original e detalhe integrais (cada uma com a área só quando
     * pertence a ela), a leitura da comparação atribuída à análise automática, as limitações e a resposta
     * que a pessoa deu antes. A suspeita original e a manifestação atual seguem no card acima.
     */
    private String blocoComparacoes(
            AmbienteVistoriaResponseDto ambiente,
            ApontamentoResponseDto apontamento,
            AnaliseVistoria analise,
            Map<Long, FotoPdf> fotos,
            RastreabilidadeRelatorio rastro) {
        if (analise == null || analise.complementos().isEmpty()) {
            return "";
        }
        List<AnaliseVistoria.ComplementoAnalise> doPonto = analise.complementos().stream()
                .filter(c -> apontamento.membros().stream().anyMatch(m ->
                        Objects.equals(m.imagemId(), c.origem().imagemId()) && m.indiceAchado() == c.origem().indiceAchado()))
                .toList();
        StringBuilder blocos = new StringBuilder();
        for (int i = 0; i < doPonto.size(); i++) {
            blocos.append(blocoComparacao(ambiente, apontamento, analise, doPonto.get(i), i, doPonto.size(), fotos, rastro));
        }
        return blocos.toString();
    }

    private String blocoComparacao(
            AmbienteVistoriaResponseDto ambiente,
            ApontamentoResponseDto apontamento,
            AnaliseVistoria analise,
            AnaliseVistoria.ComplementoAnalise complemento,
            int indice,
            int total,
            Map<Long, FotoPdf> fotos,
            RastreabilidadeRelatorio rastro) {
        Long origemId = complemento.origem().imagemId();
        Long detalheId = complemento.imagemDetalheId();
        AnaliseVistoria.AchadoIa achadoOrigem = encontrarAchado(analise, origemId, complemento.origem().indiceAchado());
        AnaliseVistoria.AchadoIa achadoDetalhe = !complemento.dispensado() && !complemento.indicesAchadosRelacionados().isEmpty()
                ? encontrarAchado(analise, detalheId, complemento.indicesAchadosRelacionados().getFirst())
                : null;

        StringBuilder b = new StringBuilder("<div class=\"comparacao\">");
        b.append("<p class=\"achado-comodo\">").append(rastro.idApontamento(apontamento)).append(" · ")
                .append(escape(ambiente.nome())).append("</p>");
        b.append("<p class=\"rotulo-comparacao\">Evidências deste ponto</p>");
        b.append("<table class=\"comparacao-fotos\"><tr><td>")
                .append(fotoDoPonto(fotos.get(origemId), achadoOrigem != null ? achadoOrigem.areaMarcada() : null))
                .append(legendaDoPonto(rastro, origemId, "Original"))
                .append("</td><td>")
                .append(fotoDoPonto(fotos.get(detalheId), achadoDetalhe != null ? achadoDetalhe.areaMarcada() : null))
                .append(legendaDoPonto(rastro, detalheId, "Detalhe"))
                .append("</td></tr></table>");

        b.append("<p class=\"rotulo-comparacao\">Comparação das fotos")
                .append(total > 1 ? " (" + (indice + 1) + " de " + total + ")" : "").append("</p>");
        b.append("<p class=\"valor\"><strong>Leitura da análise automática:</strong> ")
                .append(escape(textoComparacao(complemento))).append("</p>");

        b.append("<p class=\"rotulo-comparacao\">Limitações</p><ul class=\"limitacoes\">");
        for (String limitacao : complemento.limitacoes()) {
            b.append("<li>").append(escape(limitacao)).append("</li>");
        }
        b.append("<li>").append(escape(LIMITACAO_FIXA_COMPARACAO)).append("</li></ul>");

        respostaAnterior(complemento, apontamento).ifPresent(anterior -> b.append(anterior));
        b.append("</div>");
        return b.toString();
    }

    private String fotoDoPonto(FotoPdf foto, AnaliseVistoria.AreaMarcada area) {
        if (foto == null) {
            return "<p class=\"atlas-legenda\">foto indisponível no armazenamento</p>";
        }
        if (!foto.decodificavel()) {
            return "<img class=\"atlas-foto\" src=\"data:" + foto.fallbackMediaType() + ";base64,"
                    + Base64.getEncoder().encodeToString(foto.fallbackBytes()) + "\" />";
        }
        // Foto inteira, só reduzida; a marcação (quando existe) é desenhada na própria foto a que pertence.
        BufferedImage reduzida = marcarArea(reduzir(foto.imagem(), LARGURA_FOTO_PONTO, ALTURA_FOTO_PONTO), area);
        return "<img class=\"atlas-foto\" src=\"data:image/jpeg;base64,"
                + Base64.getEncoder().encodeToString(codificarJpeg(reduzida))
                + "\" width=\"" + reduzida.getWidth() + "\" height=\"" + reduzida.getHeight() + "\" />";
    }

    private String legendaDoPonto(RastreabilidadeRelatorio rastro, Long imagemId, String papel) {
        StringBuilder legenda = new StringBuilder("<p class=\"atlas-legenda\"><strong>")
                .append(rastro.idFoto(imagemId)).append(" · ").append(papel).append("</strong>");
        rastro.fotosOrdenadas().stream().filter(foto -> Objects.equals(foto.id(), imagemId)).findFirst().ifPresent(foto -> {
            if (foto.protocoloItem() != null && !foto.protocoloItem().isBlank()) {
                legenda.append(" · protocolo ").append(escape(foto.protocoloItem()));
            }
            legenda.append(" · ").append(formatar(foto.dataUpload()));
        });
        return legenda.append("</p>").toString();
    }

    /** Conclusão atribuída à análise automática; nunca afirma a inexistência do problema nem aprova. */
    private static String textoComparacao(AnaliseVistoria.ComplementoAnalise complemento) {
        if (complemento.dispensado()) {
            return "Este ponto seguiu sem este esclarecimento: a comparação não foi concluída e a pessoa optou por continuar.";
        }
        if (complemento.correspondencia() == br.com.vistoriapredial.vistoria.application.ia.CorrespondenciaRegiao.OUTRA_REGIAO) {
            return "Ainda não foi possível esclarecer este ponto: o detalhe parece mostrar outra região do ambiente.";
        }
        if (complemento.correspondencia() == br.com.vistoriapredial.vistoria.application.ia.CorrespondenciaRegiao.INCERTA) {
            return "Ainda não foi possível esclarecer este ponto: não foi possível confirmar que o detalhe mostra a mesma região.";
        }
        if (complemento.resultado() == null) {
            return "Ainda não foi possível esclarecer este ponto.";
        }
        return switch (complemento.resultado()) {
            case REFORCA_INDICIO -> "O detalhe reforça o indício nas fotos. É uma leitura automática, não uma confirmação.";
            case NAO_SUSTENTA_INDICIO -> "O detalhe não sustenta o indício inicial; isso não descarta um problema.";
            case INCONCLUSIVO -> "Ainda não foi possível esclarecer este ponto.";
        };
    }

    /** Última resposta da pessoa antes do esclarecimento, vinda do snapshot imutável; rotulada como anterior. */
    private Optional<String> respostaAnterior(
            AnaliseVistoria.ComplementoAnalise complemento, ApontamentoResponseDto apontamento) {
        String historico = complemento.manifestacoesAnteriores();
        if (historico == null || historico.isBlank()) {
            return Optional.empty();
        }
        try {
            return new br.com.vistoriapredial.vistoria.application.review.RevisaoAchadoStore(MAPPER_HISTORICO)
                    .read(historico).stream()
                    .filter(m -> apontamento.membros().stream().anyMatch(mb -> m.matches(mb.imagemId(), mb.indiceAchado())))
                    .max(java.util.Comparator.comparing(RevisaoAchado::revisadoEm,
                            java.util.Comparator.nullsFirst(java.util.Comparator.naturalOrder())))
                    .map(m -> "<div class=\"manifestacao manifestacao-anterior\"><strong>Resposta anterior ao esclarecimento:</strong> "
                            + escape(labelDecisao(m.decisao()))
                            + (m.contexto() != null && !m.contexto().isBlank() ? " — " + escape(m.contexto()) : "")
                            + "</div>");
        } catch (RuntimeException ignorado) {
            // Histórico ilegível não derruba o relatório; a resposta atual continua no card.
            return Optional.empty();
        }
    }

    private static String rotuloStatus(VistoriaStatus status) {
        return switch (status) {
            case EM_RASCUNHO -> "Em rascunho";
            case AGUARDANDO_IA -> "Em análise";
            case FALHA_IA -> "Falha na análise";
            case REVISAO_PENDENTE -> "Em revisão";
            case RELATORIO_DISPONIVEL -> "Relatório formalizado";
        };
    }

    // Análise v1 só informa "utilizavel"; a v2 informa o nível.
    private static boolean todasInsuficientes(List<AnaliseVistoria.ImagemAnalise> imagens) {
        return !imagens.isEmpty() && imagens.stream().allMatch(imagem -> imagem.qualidade() != null
                && (imagem.qualidade().nivel() == AnaliseVistoria.QualidadeEvidencia.INSUFICIENTE
                    || (imagem.qualidade().nivel() == null && Boolean.FALSE.equals(imagem.qualidade().utilizavel()))));
    }

    private String cardSimples(String titulo, String descricao) {
        return "<div class=\"achado\"><span class=\"achado-titulo\">" + escape(titulo) + "</span>"
                + "<p class=\"valor\">" + escape(descricao) + "</p></div>";
    }

    /**
     * Foto numa coluna à esquerda, texto (título/badge/descrição/
     * localização/manifestação) numa coluna à direita — não mais
     * empilhado. Pedido do usuário depois de ver na VM um card com
     * descrição longa + foto + zoom empilhados virar mais alto que uma
     * página inteira: {@code page-break-inside: avoid} não tem como ser
     * respeitado quando o bloco não cabe em NENHUMA página, então o motor
     * de PDF quebra o card no meio mesmo assim — o card acabava partido
     * entre a foto e o zoom. Lado a lado, a altura do card é o maior dos
     * dois lados, não a soma — cabe muito mais fácil numa página só, e
     * ainda aproxima bem mais do pedido original de "em torno de 2
     * achados por página".
     */
    private String cardAchado(
            AmbienteVistoriaResponseDto ambiente,
            AnaliseVistoria.AchadoIa achado,
            Long imagemId,
            Map<Long, FotoPdf> fotos,
            List<RevisaoAchado> manifestacoes) {
        StringBuilder card = new StringBuilder("<div class=\"achado\"><div class=\"achado-corpo\">");

        card.append("<div class=\"achado-foto-coluna\">");
        FotoPdf foto = fotos.get(imagemId);
        if (foto != null) {
            card.append(blocoFoto(foto, achado.areaMarcada()));
        }
        card.append("</div>");

        card.append("<div class=\"achado-texto-coluna\">");
        card.append("<div class=\"achado-header\">");
        card.append("<span class=\"badge ").append(classeBadge(achado.gravidadeNormalizada())).append("\">")
                .append(escape(labelGravidade(achado.gravidadeNormalizada())))
                .append("</span>");
        String titulo = achado.area() != null && !achado.area().isBlank() ? achado.area() : achado.tipo();
        card.append("<span class=\"achado-titulo\">").append(escape(titulo)).append("</span>");
        card.append("</div>");

        card.append("<p class=\"valor\">").append(escape(achado.descricao())).append("</p>");
        if (achado.confiancaNormalizada() != null) {
            // A confiança diz o quanto a foto sustenta o achado; ajuda o leitor a pesar o apontamento.
            card.append("<p class=\"confianca\">Confiança da IA: ")
                    .append(achado.confiancaNormalizada().name().toLowerCase(java.util.Locale.ROOT)
                            .replace("media", "média"))
                    .append("</p>");
        }

        if (achado.recomendacao() != null && !achado.recomendacao().isBlank()) {
            card.append("<p class=\"label\">Recomendação</p>");
            card.append("<p class=\"valor\">").append(escape(achado.recomendacao())).append("</p>");
        }

        if (achado.localizacao() != null && !achado.localizacao().isBlank()) {
            card.append("<p class=\"label\">Localização</p>");
            card.append("<p class=\"valor\">").append(escape(achado.localizacao())).append("</p>");
        }

        Optional<RevisaoAchado> manifestacao = manifestacoes.stream()
                .filter(item -> item.matches(imagemId, achado.indice()))
                .findFirst();
        manifestacao.ifPresent(revisao -> {
            card.append("<div class=\"manifestacao\"><strong>Resposta do cliente:</strong> ")
                    .append(escape(labelDecisao(revisao.decisao())));
            if (revisao.contexto() != null && !revisao.contexto().isBlank()) {
                card.append(" — ").append(escape(revisao.contexto()));
            }
            card.append("</div>");
        });
        card.append("</div>"); // achado-texto-coluna

        card.append("</div></div>"); // achado-corpo, achado
        return card.toString();
    }

    /**
     * Monta a foto do achado como um recorte **quadrado centralizado na área
     * apontada** (não a foto inteira — ver {@link #recortarQuadradoCentralizado}),
     * com a marcação "área apontada" queimada direto nos pixels via
     * {@link #marcarArea} (só a borda, sem preenchimento — um preenchimento
     * translúcido por cima do achado podia esconder justamente a mancha/
     * detalhe que se quer mostrar, pedido explícito do usuário depois de ver
     * um relatório real).
     *
     * <p>Centralizar o recorte na área marcada (em vez de nunca recortar)
     * continua garantindo que o achado nunca fica de fora da foto mostrada —
     * é só uma estratégia diferente da anterior (foto inteira) pra chegar no
     * mesmo objetivo, com um card bem mais compacto (cabe em torno de 2
     * achados por página, pedido do usuário).</p>
     *
     * <p>É assim que o mercado resolve a marcação em si (não o recorte) em
     * relatório de vistoria/inspeção (ex: myInspections, SwiftReporter): a
     * marcação vira parte da imagem, não um overlay HTML/CSS separado.</p>
     *
     * <p>Sem área marcada, centraliza o recorte quadrado no centro
     * geométrico da foto, sem desenhar marcação nenhuma.</p>
     */
    private String blocoFoto(FotoPdf foto, AnaliseVistoria.AreaMarcada area) {
        if (!foto.decodificavel()) {
            String dataUri = "data:" + foto.fallbackMediaType() + ";base64,"
                    + Base64.getEncoder().encodeToString(foto.fallbackBytes());
            return "<div class=\"achado-foto-wrap\"><img class=\"achado-foto\" src=\"" + dataUri + "\" /></div>";
        }
        BufferedImage quadrado = recortarQuadradoCentralizado(foto.imagem(), area);
        String dataUri = "data:image/jpeg;base64," + Base64.getEncoder().encodeToString(codificarJpeg(quadrado));
        return "<div class=\"achado-foto-wrap\"><img class=\"achado-foto\" src=\"" + dataUri
                + "\" width=\"" + quadrado.getWidth() + "\" height=\"" + quadrado.getHeight() + "\" /></div>";
    }

    // Lado final (em pixels) do recorte quadrado exibido no relatório.
    // Dimensionado pra caber na coluna de foto (ver ACHADO_FOTO_COLUNA_PX
    // no CSS), ao lado do texto — não mais empilhado acima dele.
    private static final int FOTO_QUADRADA_EXIBICAO_PX = 260;

    /**
     * Recorta um quadrado da foto (lado = a menor dimensão original, pra
     * preservar o máximo de contexto possível) centralizado na área
     * marcada — ou no centro geométrico da foto, sem área nenhuma — e
     * amplia/reduz pro tamanho final de exibição. Quando centralizar
     * exatamente deixaria o quadrado fora dos limites da foto (área perto
     * de uma borda), desloca o recorte o mínimo necessário pra caber
     * inteiro dentro da foto — a área marcada pode não ficar perfeitamente
     * no centro nesse caso, mas nunca fica de fora do recorte.
     *
     * <p>A marcação é desenhada **depois** de redimensionar pro tamanho
     * final, nunca antes. Fotos de celular reais são bem maiores que
     * {@link #FOTO_QUADRADA_EXIBICAO_PX} — desenhar o traço de 3px na
     * resolução original e só depois reduzir a imagem faz esse traço virar
     * sub-pixel após o downscale (o {@code drawImage} com interpolação
     * bilinear derrete uma linha fina contra o fundo ao redor dela), quase
     * sumindo mesmo a imagem exibindo algo "meio amarelado". Confirmado
     * por um teste automatizado que parou de achar qualquer pixel com a
     * cor pura da borda depois de reduzir {@code FOTO_QUADRADA_EXIBICAO_PX}
     * — o traço nunca tinha ficado bom, só não tinha ficado ruim o
     * suficiente pra falhar antes.</p>
     *
     * <p>Visibilidade do pacote só pra permitir teste direto.</p>
     */
    BufferedImage recortarQuadradoCentralizado(BufferedImage original, AnaliseVistoria.AreaMarcada area) {
        int largura = original.getWidth();
        int altura = original.getHeight();
        int lado = Math.min(largura, altura);

        double centroX = area != null ? (area.x() + area.largura() / 2) * largura : largura / 2.0;
        double centroY = area != null ? (area.y() + area.altura() / 2) * altura : altura / 2.0;

        int cropX = clamp((int) Math.round(centroX - lado / 2.0), 0, largura - lado);
        int cropY = clamp((int) Math.round(centroY - lado / 2.0), 0, altura - lado);

        BufferedImage recorte = original.getSubimage(cropX, cropY, lado, lado);

        BufferedImage quadrado = new BufferedImage(
                FOTO_QUADRADA_EXIBICAO_PX, FOTO_QUADRADA_EXIBICAO_PX, BufferedImage.TYPE_INT_RGB);
        Graphics2D g = quadrado.createGraphics();
        g.setRenderingHint(RenderingHints.KEY_INTERPOLATION, RenderingHints.VALUE_INTERPOLATION_BILINEAR);
        g.drawImage(recorte, 0, 0, FOTO_QUADRADA_EXIBICAO_PX, FOTO_QUADRADA_EXIBICAO_PX, null);
        g.dispose();

        if (area == null || area.largura() <= 0.001 || area.altura() <= 0.001) {
            return quadrado;
        }
        AnaliseVistoria.AreaMarcada areaRelativaAoCrop = new AnaliseVistoria.AreaMarcada(
                (area.x() * largura - cropX) / lado,
                (area.y() * altura - cropY) / lado,
                (area.largura() * largura) / lado,
                (area.altura() * altura) / lado);
        return marcarArea(quadrado, areaRelativaAoCrop);
    }

    /**
     * Desenha o retângulo tracejado + rótulo "área apontada" numa cópia da
     * foto (nunca mexe no {@link BufferedImage} cacheado em {@link FotoPdf},
     * porque outro achado na mesma foto pode apontar uma área diferente).
     * {@code area} vem normalizada 0-1 (fração da largura/altura da imagem,
     * já validada/clampada em {@code AnaliseVistoriaDocumentFactory}); aqui
     * convertemos pra pixels absolutos na resolução final já definida em
     * {@link #ajustarParaCaixa}.
     *
     * <p>Visibilidade do pacote (não {@code private}) só pra permitir teste
     * direto sem precisar passar pelo PDF inteiro.</p>
     */
    BufferedImage marcarArea(BufferedImage original, AnaliseVistoria.AreaMarcada area) {
        if (area == null || area.largura() <= 0.001 || area.altura() <= 0.001) {
            return original;
        }
        int largura = original.getWidth();
        int altura = original.getHeight();
        BufferedImage copia = new BufferedImage(largura, altura, BufferedImage.TYPE_INT_RGB);
        Graphics2D g = copia.createGraphics();
        g.drawImage(original, 0, 0, null);
        g.setRenderingHint(RenderingHints.KEY_ANTIALIASING, RenderingHints.VALUE_ANTIALIAS_ON);
        g.setRenderingHint(RenderingHints.KEY_TEXT_ANTIALIASING, RenderingHints.VALUE_TEXT_ANTIALIAS_ON);

        // Achados comuns ("piso", "parede inteira", "janela") cobrem a
        // largura e/ou altura inteiras da foto (x=0/width=1, por exemplo).
        // Desenhar o traço exatamente em cima da borda real da imagem corta
        // metade da espessura dele pra fora do canvas — a borda esquerda,
        // direita, de cima ou de baixo some (ou fica translúcida demais pra
        // ser percebida), mesmo o cálculo em pixels estando certo.
        // Confirmado com um relatório real: TODOS os achados cuja área
        // marcada encostava numa borda da foto saíam sem aquela borda do
        // retângulo visível. Por isso o retângulo nunca é desenhado mais
        // perto da borda real da foto do que MARGEM_BORDA_PX, mesmo que a
        // área original chegue até lá — perde alguns pixels de precisão
        // bem na borda, mas garante o traço inteiro sempre visível.
        int esquerda = clamp((int) Math.round(area.x() * largura), MARGEM_BORDA_PX, largura - MARGEM_BORDA_PX);
        int topo = clamp((int) Math.round(area.y() * altura), MARGEM_BORDA_PX, altura - MARGEM_BORDA_PX);
        int direita = clamp((int) Math.round((area.x() + area.largura()) * largura),
                MARGEM_BORDA_PX, largura - MARGEM_BORDA_PX);
        int base = clamp((int) Math.round((area.y() + area.altura()) * altura),
                MARGEM_BORDA_PX, altura - MARGEM_BORDA_PX);
        if (direita - esquerda < TAMANHO_MINIMO_MARCACAO_PX) {
            direita = Math.min(largura - MARGEM_BORDA_PX, esquerda + TAMANHO_MINIMO_MARCACAO_PX);
            esquerda = Math.max(MARGEM_BORDA_PX, direita - TAMANHO_MINIMO_MARCACAO_PX);
        }
        if (base - topo < TAMANHO_MINIMO_MARCACAO_PX) {
            base = Math.min(altura - MARGEM_BORDA_PX, topo + TAMANHO_MINIMO_MARCACAO_PX);
            topo = Math.max(MARGEM_BORDA_PX, base - TAMANHO_MINIMO_MARCACAO_PX);
        }
        int x = esquerda;
        int y = topo;
        int w = direita - esquerda;
        int h = base - topo;

        // Só a borda, sem preenchimento: um preenchimento translúcido por
        // cima da área marcada podia esconder justamente a mancha/detalhe
        // que se quer destacar — pedido explícito do usuário depois de ver
        // isso acontecer num relatório real (mancha de mofo quase coberta
        // pelo amarelo translúcido).
        g.setColor(COR_MARCACAO_BORDA);
        g.setStroke(new BasicStroke(3f, BasicStroke.CAP_BUTT, BasicStroke.JOIN_MITER, 10f,
                new float[] {8f, 5f}, 0f));
        g.drawRect(x, y, w, h);

        desenharRotulo(g, "área apontada", x, y, largura);

        g.dispose();
        return copia;
    }

    private static final int MARGEM_BORDA_PX = 4;
    private static final int TAMANHO_MINIMO_MARCACAO_PX = 16;
    private static final Color COR_MARCACAO_BORDA = new Color(0xFA, 0xCC, 0x15);
    private static final Color COR_ROTULO_FUNDO = new Color(0xFE, 0xF9, 0xC3);
    private static final Color COR_ROTULO_TEXTO = new Color(0x92, 0x40, 0x0E);

    private void desenharRotulo(Graphics2D g, String texto, int boxX, int boxY, int larguraImagem) {
        g.setFont(new Font("SansSerif", Font.BOLD, 15));
        FontMetrics metrics = g.getFontMetrics();
        int padH = 10;
        int alturaRotulo = metrics.getHeight() + 6;
        int larguraRotulo = metrics.stringWidth(texto) + padH * 2;

        int rotuloX = clamp(boxX, 0, Math.max(0, larguraImagem - larguraRotulo));
        int rotuloY = boxY - alturaRotulo - 4;
        if (rotuloY < 0) {
            // Sem espaço acima da caixa (área marcada encosta no topo da
            // foto): desenha o rótulo por dentro, encostado no topo dela.
            rotuloY = boxY + 4;
        }

        g.setColor(COR_ROTULO_FUNDO);
        g.fillRoundRect(rotuloX, rotuloY, larguraRotulo, alturaRotulo, alturaRotulo, alturaRotulo);
        g.setColor(COR_ROTULO_TEXTO);
        g.drawString(texto, rotuloX + padH, rotuloY + alturaRotulo - metrics.getDescent() - 3);
    }

    private int clamp(int valor, int min, int max) {
        return Math.max(min, Math.min(valor, max));
    }

    private byte[] codificarJpeg(BufferedImage imagem) {
        try {
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            ImageIO.write(imagem, "jpg", out);
            return out.toByteArray();
        } catch (IOException exception) {
            throw new UncheckedIOException(exception);
        }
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
            case BAIXA -> "Leve";
            case MEDIA -> "Checar";
            case ALTA, CRITICA -> "Atenção";
        };
    }

    /**
     * Mostra quanto da análise a pessoa conferiu. As contagens usam a mesma
     * leitura da seção de cobertura: não avaliação não aparece como contexto.
     */
    private String resumoVerificacao(RastreabilidadeRelatorio rastro) {
        List<ApontamentoResponseDto> apontamentos = rastro.apontamentosOrdenados();
        if (apontamentos.isEmpty()) return "";
        int total = apontamentos.size();
        long respondidos = apontamentos.stream().filter(ApontamentoResponseDto::respondido).count();
        StringBuilder resumo = new StringBuilder("<br/><strong>Verificação</strong> ")
                .append(respondidos).append(" de ").append(total)
                .append(total == 1 ? " apontamento respondido" : " apontamentos respondidos");

        Map<RastreabilidadeRelatorio.LeituraDecisao, Long> contagem = rastro.contagemLeituras();
        List<String> partes = new ArrayList<>();
        // Mesma ordem da seção de cobertura.
        for (var rotulo : List.of(
                Map.entry(RastreabilidadeRelatorio.LeituraDecisao.CONFIRMADO, "Confirmado"),
                Map.entry(RastreabilidadeRelatorio.LeituraDecisao.CONTESTADO, "Contestado"),
                Map.entry(RastreabilidadeRelatorio.LeituraDecisao.CONTEXTO, "Com contexto"),
                Map.entry(RastreabilidadeRelatorio.LeituraDecisao.NAO_AVALIADO, "Não avaliado"))) {
            long quantidade = contagem.get(rotulo.getKey());
            if (quantidade > 0) partes.add(rotulo.getValue() + ": " + quantidade);
        }
        if (!partes.isEmpty()) {
            resumo.append(" (").append(String.join(" · ", partes)).append(")");
        }
        return resumo.toString();
    }

    private String labelDecisaoStr(String decisao) {
        if (decisao == null) return "";
        try {
            return labelDecisao(DecisaoRevisao.valueOf(decisao));
        } catch (IllegalArgumentException e) {
            return decisao;
        }
    }

    private AnaliseVistoria.AchadoIa encontrarAchado(AnaliseVistoria analise, Long imagemId, int indiceAchado) {
        if (analise == null || analise.imagens() == null) {
            return null;
        }
        return analise.imagens().stream()
                .filter(img -> Objects.equals(img.imagemId(), imagemId))
                .flatMap(img -> img.achados().stream())
                .filter(achado -> achado.indice() == indiceAchado)
                .findFirst()
                .orElse(null);
    }

    private String labelDecisao(DecisaoRevisao decisao) {
        return switch (decisao) {
            // Frase completa após "Resposta do cliente:" (antes: "Manifestação do cliente (Registrado pelo cliente)").
            case CONCORDO -> "confirmou o apontamento";
            case CONTESTO -> "contestou o apontamento";
            case CONTEXTO_ADICIONAL -> "acrescentou uma observação";
            case CONFIRMADO -> "confirmou o apontamento";
            case CORRIGIDO -> "informou que foi corrigido";
            case REJEITADO -> "rejeitou o apontamento";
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
        return data == null ? "" : data.atOffset(ZoneOffset.UTC)
                .atZoneSameInstant(FUSO_VISTORIA).format(DATA_HORA);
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
              body { font-family: Helvetica, Arial, sans-serif; color: #121316; font-size: 12px; margin: 0; }
              /* A margem abaixo do último bloco não pode abrir uma página vazia. */
              body > :last-child, body > :last-child .achado { margin-bottom: 0; }
              h1 { font-size: 20px; margin-bottom: 2px; }
              .eyebrow { font-size: 10px; letter-spacing: 1px; text-transform: uppercase; color: #0F766E; font-weight: bold; }
              .meta { color: #5A6072; font-size: 11px; margin-bottom: 14px; }
              .parcial { margin: 0 0 12px; padding: 8px 12px; border-left: 4px solid #B54708; background: #FFF4E5; border-radius: 4px; }
              .parcial-titulo { margin: 0; color: #B54708; font-size: 11px; font-weight: bold; letter-spacing: 0.5px; text-transform: uppercase; }
              .parcial-motivos { margin: 2px 0 0; color: #3F4557; font-size: 10.5px; line-height: 1.5; }
              .resumo { background: #F4FBFA; border: 1px solid #CCFBF1; border-radius: 8px; padding: 10px 14px; margin-bottom: 20px; font-size: 11.5px; }
              .ambiente-titulo { font-size: 13px; font-weight: bold; text-transform: uppercase; letter-spacing: 0.5px; color: #5A6072; margin: 22px 0 8px; border-bottom: 1px solid #E8EAF0; padding-bottom: 4px; page-break-after: avoid; }
              .achado { border: 1px solid #E8EAF0; border-radius: 8px; padding: 12px; margin-bottom: 12px; page-break-inside: avoid; }
              .achado-corpo { display: table; width: 100%; }
              .achado-foto-coluna { display: table-cell; width: 280px; vertical-align: top; padding-right: 14px; }
              .achado-texto-coluna { display: table-cell; vertical-align: top; }
              .achado-header { display: block; margin-bottom: 6px; }
              .achado-titulo { font-size: 13px; font-weight: bold; }
              .badge { display: inline-block; border-radius: 999px; padding: 2px 10px; font-size: 10px; font-weight: bold; float: right; }
              .badge-ok { background: #D1FADF; color: #027A48; }
              .badge-warn { background: #FEF0C7; color: #B54708; }
              .badge-bad { background: #FEE4E2; color: #B42318; }
              .achado-foto-wrap { margin: 8px 0; text-align: center; }
              .achado-foto { display: inline-block; max-width: 100%; border-radius: 6px; }
              .label { font-size: 10px; text-transform: uppercase; letter-spacing: 0.5px; color: #9AA1B4; font-weight: bold; margin-top: 8px; }
              .confianca { font-size: 10px; color: #6B7280; margin-top: 6px; }
              .valor { font-size: 11.5px; line-height: 1.5; }
              .visto-fotos { font-size: 10px; font-weight: bold; color: #5A6072; background: #F1F3F5; padding: 2px 6px; border-radius: 4px; margin-left: 6px; }
              .manifestacao { background: #F9FAFB; border-left: 3px solid #0F766E; padding: 6px 10px; margin-top: 8px; font-size: 11px; }
              .resumo-apontamentos { border: 1px solid #CBD5E1; border-radius: 8px; padding: 12px 16px; margin-bottom: 20px; page-break-inside: avoid; }
              .resumo-tabela { width: 100%; border-collapse: collapse; }
              .resumo-coluna { width: 50%; vertical-align: top; padding-right: 16px; }
              .resumo-subtitulo { font-size: 10.5px; font-weight: bold; color: #5A6072; margin: 0 0 4px; }
              .resumo-linhas { width: 100%; border-collapse: collapse; font-size: 11.5px; }
              .resumo-linhas td { padding: 3px 0; border-bottom: 1px solid #E2E8F0; }
              .resumo-qtde { text-align: right; font-weight: bold; width: 40px; }
              .resumo-total { font-size: 11.5px; font-weight: bold; margin: 8px 0 0; }
              .pedidos-construtora { background: #F8FAFC; border: 1px solid #CBD5E1; border-radius: 8px; padding: 12px 16px; margin-bottom: 20px; page-break-inside: avoid; }
              .pedidos-titulo { font-size: 13px; font-weight: bold; text-transform: uppercase; letter-spacing: 0.5px; color: #0F766E; margin: 0 0 10px; }
              .pedidos-lista { font-size: 11.5px; line-height: 1.5; }
              .pedido-item { margin-bottom: 8px; }
              .pedido-linha { margin: 0 0 2px; }
              .pedido-recomendacao { margin: 0 0 9px; color: #334155; }
              .limpeza-pendente { background: #FEF3C7; border: 1px solid #FDE68A; border-radius: 6px; padding: 8px 12px; margin-bottom: 12px; font-size: 11.5px; color: #92400E; }
              .aviso { margin: 0 0 18px; padding: 8px 12px; border-left: 3px solid #9AA1B4; background: #F9FAFB; font-size: 9.5px; line-height: 1.5; color: #5A6072; }
              .ambiente-inicio { page-break-inside: avoid; }
              .achado-comodo { font-size: 9.5px; font-weight: bold; color: #5A6072; margin: 0 0 4px; }
              .fotos-ref { font-size: 10px; color: #5A6072; margin: 2px 0 6px; }
              .recorte-legenda { font-size: 9px; color: #5A6072; text-align: center; margin: 2px 0 0; }
              .cobertura { border: 1px solid #E8EAF0; border-radius: 8px; padding: 10px 16px; margin-bottom: 20px; font-size: 11.5px; line-height: 1.5; page-break-inside: avoid; }
              .cobertura ul { margin: 0; padding-left: 16px; }
              .cobertura .lacuna { color: #B54708; font-weight: bold; }
              .atlas-linha { width: 100%; border-collapse: separate; border-spacing: 0 8px; page-break-inside: avoid; }
              .atlas-linha td { width: 50%; vertical-align: top; padding-right: 8px; }
              .atlas-foto { display: block; border-radius: 4px; }
              .atlas-legenda { font-size: 9.5px; color: #334155; margin: 4px 0 0; }
              .comparacao { border: 1px solid #CBD5E1; border-radius: 8px; padding: 10px 12px; margin: -4px 0 14px; page-break-inside: avoid; }
              .comparacao-fotos { width: 100%; border-collapse: separate; border-spacing: 0 4px; }
              .comparacao-fotos td { width: 50%; vertical-align: top; padding-right: 8px; }
              .rotulo-comparacao { font-size: 10.5px; font-weight: bold; color: #5A6072; margin: 8px 0 2px; }
              .limitacoes { margin: 2px 0 0; padding-left: 16px; font-size: 10.5px; line-height: 1.45; color: #334155; }
              .manifestacao-anterior { border-left-color: #94A3B8; color: #475569; }
            </style>
            """;
}

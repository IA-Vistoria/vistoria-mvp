package br.com.vistoriapredial.vistoria.application.report;

import br.com.vistoriapredial.vistoria.application.ImageDimensionGuard;
import br.com.vistoriapredial.storage.StorageService;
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
import br.com.vistoriapredial.vistoria.web.LimpezaPendenteResponseDto;
import br.com.vistoriapredial.vistoria.web.VistoriaResponseDto;
import br.com.vistoriapredial.vistoria.web.VistoriaResponseMapper;
import com.openhtmltopdf.pdfboxout.PdfRendererBuilder;
import com.drew.imaging.ImageMetadataReader;
import com.drew.metadata.Metadata;
import com.drew.metadata.exif.ExifIFD0Directory;
import org.springframework.stereotype.Service;

import java.util.Comparator;
import java.util.Objects;
import java.util.stream.Collectors;
import javax.imageio.ImageIO;
import java.awt.BasicStroke;
import java.awt.Color;
import java.awt.Font;
import java.awt.FontMetrics;
import java.awt.Graphics2D;
import java.awt.RenderingHints;
import java.awt.geom.AffineTransform;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.time.ZoneOffset;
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
    private static final ZoneId FUSO_VISTORIA = ZoneId.of("America/Sao_Paulo");

    private final VistoriaResponseMapper responseMapper;
    private final StorageService storageService;

    public RelatorioPdfService(VistoriaResponseMapper responseMapper, StorageService storageService) {
        this.responseMapper = responseMapper;
        this.storageService = storageService;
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
        if (imagem == null || bytes == null || bytes.length == 0) {
            return imagem;
        }
        int orientation = 1;
        try {
            Metadata metadata = ImageMetadataReader.readMetadata(new ByteArrayInputStream(bytes));
            ExifIFD0Directory directory = metadata.getFirstDirectoryOfType(ExifIFD0Directory.class);
            if (directory != null && directory.containsTag(ExifIFD0Directory.TAG_ORIENTATION)) {
                orientation = directory.getInt(ExifIFD0Directory.TAG_ORIENTATION);
            }
        } catch (Exception ignored) {
            return imagem;
        }

        if (orientation <= 1) {
            return imagem;
        }

        int w = imagem.getWidth();
        int h = imagem.getHeight();
        AffineTransform tx = new AffineTransform();

        switch (orientation) {
            case 6 -> { // 90 CW
                tx.translate(h, 0);
                tx.rotate(Math.PI / 2.0);
                return transformar(imagem, tx, h, w);
            }
            case 3 -> { // 180
                tx.translate(w, h);
                tx.rotate(Math.PI);
                return transformar(imagem, tx, w, h);
            }
            case 8 -> { // 270 CW (90 CCW)
                tx.translate(0, w);
                tx.rotate(-Math.PI / 2.0);
                return transformar(imagem, tx, h, w);
            }
            case 2 -> { // Flip horizontal
                tx.scale(-1.0, 1.0);
                tx.translate(-w, 0);
                return transformar(imagem, tx, w, h);
            }
            case 4 -> { // Flip vertical
                tx.scale(1.0, -1.0);
                tx.translate(0, -h);
                return transformar(imagem, tx, w, h);
            }
            case 5 -> { // 90 CW + Flip horizontal
                tx.rotate(Math.PI / 2.0);
                tx.scale(-1.0, 1.0);
                return transformar(imagem, tx, h, w);
            }
            case 7 -> { // 90 CCW + Flip horizontal
                tx.rotate(-Math.PI / 2.0);
                tx.scale(-1.0, 1.0);
                return transformar(imagem, tx, h, w);
            }
            default -> {
                return imagem;
            }
        }
    }

    private static BufferedImage transformar(BufferedImage imagem, AffineTransform tx, int targetW, int targetH) {
        BufferedImage rotacionada = new BufferedImage(targetW, targetH, BufferedImage.TYPE_INT_RGB);
        Graphics2D g = rotacionada.createGraphics();
        try {
            g.setRenderingHint(RenderingHints.KEY_INTERPOLATION, RenderingHints.VALUE_INTERPOLATION_BILINEAR);
            g.setRenderingHint(RenderingHints.KEY_RENDERING, RenderingHints.VALUE_RENDER_QUALITY);
            g.drawImage(imagem, tx, null);
        } finally {
            g.dispose();
        }
        return rotacionada;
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
                .append(totalApontamentos)
                .append(" apontamentos</p>");

        html.append("<div class=\"resumo\">");
        if (vistoria.dataVistoria() != null) {
            html.append("<strong>Data da vistoria:</strong> ")
                    .append(formatar(vistoria.dataVistoria()))
                    .append(" · ");
        }
        html.append("<strong>Criada em</strong> ").append(formatar(vistoria.dataCriacao()));
        if (vistoria.dataConclusao() != null) {
            html.append(" · <strong>Concluída/enviada em</strong> ")
                    .append(formatar(vistoria.dataConclusao()));
        }
        html.append("<br/><strong>Status</strong> ").append(escape(rotuloStatus(vistoria.status())));
        html.append(resumoVerificacao(apontamentos));
        html.append("</div>");

        // Nova seção no topo: "O que pedir à construtora"
        List<ApontamentoResponseDto> naoContestados = apontamentos.stream()
                .filter(ap -> !"CONTESTO".equalsIgnoreCase(ap.decisao()) && !"REJEITADO".equalsIgnoreCase(ap.decisao()))
                .sorted(Comparator.comparing(ApontamentoResponseDto::gravidade, Comparator.nullsLast(Comparator.reverseOrder())))
                .toList();
        html.append(blocoOQuePedirAConstrutora(naoContestados, vistoria.analiseIa()));

        for (AmbienteVistoriaResponseDto ambiente : vistoria.ambientes()) {
            html.append("<p class=\"ambiente-titulo\">").append(escape(ambiente.nome())).append("</p>");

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
                html.append(cardSimples("Ainda não fotografado",
                        "Este ambiente foi deixado de fora desta vistoria — confira pessoalmente no local."));
                continue;
            }
            if (imagensDoAmbiente.isEmpty()) {
                html.append(cardSimples("Fotos ainda sem análise",
                        "As fotos deste ambiente não foram analisadas — confira pessoalmente no local."));
                continue;
            }
            if (apontamentosAmbiente.isEmpty() && limpezaAmbiente.isEmpty() && todasInsuficientes(imagensDoAmbiente)) {
                html.append(cardSimples("As fotos deste ambiente não permitiram análise",
                        "A qualidade das fotos não permitiu concluir a análise visual deste ambiente."));
                continue;
            }
            if (apontamentosAmbiente.isEmpty() && limpezaAmbiente.isEmpty()) {
                html.append(cardSimples("Sem apontamentos nesta área",
                        "Nada chamou atenção nas fotos enviadas."));
                continue;
            }

            limpezaAmbiente.ifPresent(limpeza -> {
                String elementosStr = limpeza.elementos().stream()
                        .map(ElementoInspecao::rotulo)
                        .collect(Collectors.joining(", "));
                html.append("<div class=\"limpeza-pendente\">")
                        .append("<strong>Limpeza final pendente:</strong> ")
                        .append(escape(elementosStr))
                        .append("</div>");
            });

            for (ApontamentoResponseDto ap : apontamentosAmbiente) {
                html.append(cardApontamento(ambiente, ap, vistoria.analiseIa(), fotos, manifestacoesValidas));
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

    private String blocoOQuePedirAConstrutora(List<ApontamentoResponseDto> naoContestados, AnaliseVistoria analise) {
        if (naoContestados == null || naoContestados.isEmpty()) {
            return "";
        }
        StringBuilder sb = new StringBuilder();
        sb.append("<div class=\"pedidos-construtora\">");
        sb.append("<p class=\"pedidos-titulo\">O que pedir à construtora</p>");
        sb.append("<div class=\"pedidos-lista\">");
        int n = 1;
        for (ApontamentoResponseDto ap : naoContestados) {
            AnaliseVistoria.AchadoIa achadoRep = encontrarAchado(analise, ap.representante().imagemId(), ap.representante().indiceAchado());
            String desc = achadoRep != null && achadoRep.descricao() != null ? achadoRep.descricao() : ap.titulo();
            sb.append("<div class=\"pedido-item\">");
            sb.append("<p class=\"pedido-linha\"><strong>").append(n).append(". ")
                    .append(escape(ap.ambienteNome())).append(" · ")
                    .append(escape(ap.titulo())).append("</strong> — ")
                    .append(escape(desc)).append("</p>");
            if (achadoRep != null && achadoRep.recomendacao() != null && !achadoRep.recomendacao().isBlank()) {
                sb.append("<p class=\"pedido-recomendacao\"><strong>Pedido:</strong> ")
                        .append(escape(achadoRep.recomendacao())).append("</p>");
            }
            sb.append("</div>");
            n++;
        }
        sb.append("</div></div>");
        return sb.toString();
    }

    private String cardApontamento(
            AmbienteVistoriaResponseDto ambiente,
            ApontamentoResponseDto apontamento,
            AnaliseVistoria analise,
            Map<Long, FotoPdf> fotos,
            List<RevisaoAchado> manifestacoes) {
        StringBuilder card = new StringBuilder("<div class=\"achado\"><div class=\"achado-corpo\">");

        Long imagemId = apontamento.representante().imagemId();
        int indiceAchado = apontamento.representante().indiceAchado();
        AnaliseVistoria.AchadoIa achadoRep = encontrarAchado(analise, imagemId, indiceAchado);

        card.append("<div class=\"achado-foto-coluna\">");
        FotoPdf foto = fotos.get(imagemId);
        if (foto != null) {
            card.append(blocoFoto(foto, achadoRep != null ? achadoRep.areaMarcada() : null));
        }
        card.append("</div>");

        card.append("<div class=\"achado-texto-coluna\">");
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

        String descricao = achadoRep != null && achadoRep.descricao() != null ? achadoRep.descricao() : apontamento.titulo();
        card.append("<p class=\"valor\">").append(escape(descricao)).append("</p>");

        AnaliseVistoria.ConfiancaAchado confianca = achadoRep != null ? achadoRep.confiancaNormalizada() : apontamento.confianca();
        if (confianca != null) {
            card.append("<p class=\"confianca\">Confiança da IA: ")
                    .append(confianca.name().toLowerCase(java.util.Locale.ROOT)
                            .replace("media", "média"))
                    .append("</p>");
        }

        if (achadoRep != null && achadoRep.recomendacao() != null && !achadoRep.recomendacao().isBlank()) {
            card.append("<p class=\"label\">Recomendação</p>");
            card.append("<p class=\"valor\">").append(escape(achadoRep.recomendacao())).append("</p>");
        }

        if (achadoRep != null && achadoRep.localizacao() != null && !achadoRep.localizacao().isBlank()) {
            card.append("<p class=\"label\">Localização</p>");
            card.append("<p class=\"valor\">").append(escape(achadoRep.localizacao())).append("</p>");
        }

        if (apontamento.decisao() != null && !apontamento.decisao().isBlank()) {
            card.append("<div class=\"manifestacao\"><strong>Manifestação do cliente (")
                    .append(escape(labelDecisaoStr(apontamento.decisao())))
                    .append(")</strong>");

            if (manifestacoes != null) {
                manifestacoes.stream()
                        .filter(m -> apontamento.membros().stream().anyMatch(mb -> m.matches(mb.imagemId(), mb.indiceAchado())))
                        .filter(m -> m.contexto() != null && !m.contexto().isBlank())
                        .findFirst()
                        .ifPresent(revisao -> card.append(": ").append(escape(revisao.contexto())));
            }
            card.append("</div>");
        }

        card.append("</div>"); // achado-texto-coluna
        card.append("</div></div>"); // achado-corpo, achado
        return card.toString();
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
            card.append("<div class=\"manifestacao\"><strong>Manifestação do cliente (")
                    .append(escape(labelDecisao(revisao.decisao())))
                    .append(")</strong>");
            if (revisao.contexto() != null && !revisao.contexto().isBlank()) {
                card.append(": ").append(escape(revisao.contexto()));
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

    /** Mostra quanto da análise a pessoa conferiu, baseado nos apontamentos consolidados. */
    private String resumoVerificacao(List<ApontamentoResponseDto> apontamentos) {
        if (apontamentos == null || apontamentos.isEmpty()) return "";
        int total = apontamentos.size();
        long respondidos = apontamentos.stream().filter(ApontamentoResponseDto::respondido).count();
        StringBuilder resumo = new StringBuilder("<br/><strong>Verificação</strong> ")
                .append(respondidos).append(" de ").append(total)
                .append(total == 1 ? " apontamento respondido" : " apontamentos respondidos");

        Map<String, Long> porDecisao = new LinkedHashMap<>();
        for (ApontamentoResponseDto ap : apontamentos) {
            if (ap.decisao() != null && !ap.decisao().isBlank()) {
                porDecisao.merge(ap.decisao(), 1L, Long::sum);
            }
        }
        if (!porDecisao.isEmpty()) {
            resumo.append(" (");
            resumo.append(String.join(" · ", porDecisao.entrySet().stream()
                    .map(entrada -> escape(labelDecisaoStr(entrada.getKey())) + ": " + entrada.getValue())
                    .toList()));
            resumo.append(")");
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
            case CONCORDO -> "Registrado pelo cliente";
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
              body { font-family: Helvetica, Arial, sans-serif; color: #121316; font-size: 12px; }
              h1 { font-size: 20px; margin-bottom: 2px; }
              .eyebrow { font-size: 10px; letter-spacing: 1px; text-transform: uppercase; color: #0F766E; font-weight: bold; }
              .meta { color: #5A6072; font-size: 11px; margin-bottom: 14px; }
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
              .pedidos-construtora { background: #F8FAFC; border: 1px solid #CBD5E1; border-radius: 8px; padding: 12px 16px; margin-bottom: 20px; page-break-inside: avoid; }
              .pedidos-titulo { font-size: 13px; font-weight: bold; text-transform: uppercase; letter-spacing: 0.5px; color: #0F766E; margin: 0 0 10px; }
              .pedidos-lista { font-size: 11.5px; line-height: 1.5; }
              .pedido-item { margin-bottom: 8px; }
              .pedido-linha { margin: 0 0 2px; }
              .pedido-recomendacao { margin: 0; color: #334155; }
              .limpeza-pendente { background: #FEF3C7; border: 1px solid #FDE68A; border-radius: 6px; padding: 8px 12px; margin-bottom: 12px; font-size: 11.5px; color: #92400E; }
              footer { margin-top: 30px; padding-top: 10px; border-top: 1px solid #E8EAF0; font-size: 9.5px; color: #9AA1B4; }
            </style></head><body>
            """;
}

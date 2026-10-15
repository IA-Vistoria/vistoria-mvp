package br.com.vistoriapredial.vistoria.application.report;

import br.com.vistoriapredial.vistoria.application.ImageMetadataFixtures;
import br.com.vistoriapredial.storage.StorageService;
import br.com.vistoriapredial.storage.StoredFile;
import br.com.vistoriapredial.usuario.domain.PerfilEnum;
import br.com.vistoriapredial.usuario.domain.Usuario;
import br.com.vistoriapredial.vistoria.application.analysis.AnaliseVistoria;
import br.com.vistoriapredial.vistoria.application.analysis.PreLaudoParser;
import br.com.vistoriapredial.vistoria.application.playbook.PlaybookVerificacao;
import br.com.vistoriapredial.vistoria.application.review.RevisaoAchado;
import br.com.vistoriapredial.vistoria.application.review.DecisaoRevisao;
import br.com.vistoriapredial.vistoria.application.review.RevisaoAchadoStore;
import br.com.vistoriapredial.vistoria.domain.AmbienteVistoria;
import br.com.vistoriapredial.vistoria.domain.CategoriaEvidencia;
import br.com.vistoriapredial.vistoria.domain.ImagemVistoria;
import br.com.vistoriapredial.vistoria.domain.TipoAmbiente;
import br.com.vistoriapredial.vistoria.domain.TipoImovel;
import br.com.vistoriapredial.vistoria.domain.Vistoria;
import br.com.vistoriapredial.vistoria.domain.VistoriaStatus;
import br.com.vistoriapredial.vistoria.web.VistoriaResponseMapper;
import com.fasterxml.jackson.databind.json.JsonMapper;
import org.apache.pdfbox.Loader;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.rendering.PDFRenderer;
import org.apache.pdfbox.text.PDFTextStripper;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.Mock;
import org.mockito.MockitoAnnotations;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.http.MediaType;
import org.springframework.test.util.ReflectionTestUtils;

import javax.imageio.ImageIO;
import java.awt.Color;
import java.awt.Graphics2D;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.nio.charset.StandardCharsets;
import java.time.LocalDateTime;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;

class RelatorioPdfServiceTest {

    @Mock
    private StorageService storageService;

    private RelatorioPdfService pdfService;

    @BeforeEach
    void setUp() {
        MockitoAnnotations.openMocks(this);
        var objectMapper = JsonMapper.builder().findAndAddModules().build();
        VistoriaResponseMapper responseMapper = new VistoriaResponseMapper(
                new PreLaudoParser(objectMapper), new RevisaoAchadoStore(objectMapper));
        pdfService = new RelatorioPdfService(responseMapper, storageService, new PlaybookVerificacao(objectMapper));
    }

    @Test
    void deveGerarPdfValidoComAchadoEFotoEmbutida() {
        Vistoria vistoria = vistoriaComAchado();
        byte[] fakeJpeg = ImageMetadataFixtures.tiny("jpg");
        when(storageService.load("uploads/banheiro.webp")).thenReturn(
                new StoredFile(new ByteArrayResource(fakeJpeg), MediaType.IMAGE_JPEG, fakeJpeg.length));

        byte[] pdf = pdfService.gerar(vistoria);

        assertThat(pdf).isNotEmpty();
        assertThat(assinaturaPdf(pdf)).isEqualTo("%PDF");
    }

    @Test
    void deveMostrarDiaLocalDeSaoPauloNoPdfQuandoDataUtcViraDia() throws Exception {
        Vistoria vistoria = vistoriaComAchado();
        vistoria.setDataCriacao(LocalDateTime.of(2026, 10, 9, 0, 3, 48));
        vistoria.setDataConclusao(LocalDateTime.of(2026, 10, 9, 0, 7, 0));
        byte[] foto = ImageMetadataFixtures.tiny("jpg");
        when(storageService.load("uploads/banheiro.webp")).thenReturn(
                new StoredFile(new ByteArrayResource(foto), MediaType.IMAGE_JPEG, foto.length));

        try (PDDocument document = Loader.loadPDF(pdfService.gerar(vistoria))) {
            String texto = new PDFTextStripper().getText(document);
            assertThat(texto).contains("08/10/2026").doesNotContain("09/10/2026");
        }
    }

    @Test
    void deveExibirDataDaVistoriaNoResumoDoTopoQuandoHouver() throws Exception {
        Vistoria vistoria = vistoriaComAchado();
        vistoria.definirDataVistoria(LocalDateTime.of(2026, 10, 15, 13, 30)); // 10:30 em SP
        byte[] foto = ImageMetadataFixtures.tiny("jpg");
        when(storageService.load("uploads/banheiro.webp")).thenReturn(
                new StoredFile(new ByteArrayResource(foto), MediaType.IMAGE_JPEG, foto.length));

        try (PDDocument document = Loader.loadPDF(pdfService.gerar(vistoria))) {
            String texto = new PDFTextStripper().getText(document);
            assertThat(texto).contains("Data da vistoria:").contains("15/10/2026 às 10:30");
        }
    }

    @Test
    void naoDeveExibirDataDaVistoriaNoResumoDoTopoQuandoNaoInformada() throws Exception {
        Vistoria vistoria = vistoriaComAchado();
        vistoria.definirDataVistoria(null);
        byte[] foto = ImageMetadataFixtures.tiny("jpg");
        when(storageService.load("uploads/banheiro.webp")).thenReturn(
                new StoredFile(new ByteArrayResource(foto), MediaType.IMAGE_JPEG, foto.length));

        try (PDDocument document = Loader.loadPDF(pdfService.gerar(vistoria))) {
            String texto = new PDFTextStripper().getText(document);
            assertThat(texto).doesNotContain("Data da vistoria:");
        }
    }

    @Test
    void deveCentralizarRecorteQuadradoNaAreaMarcadaSemCortarApontamento() {
        // Decisão de produto (depois de ver um relatório real): a foto do
        // achado virou um recorte QUADRADO centralizado na área apontada —
        // não a foto inteira sem recortar (decisão anterior) — pra caber
        // dois achados por linha no relatório. Continua garantindo que o
        // apontamento nunca fica de fora: em vez de nunca recortar, agora
        // sempre recorta centralizado nele. Esse teste prova isso com uma
        // foto retrato (celular) e um achado perto do topo, replicando o
        // caso real que motivou o fix original (fio no topo do teto).
        BufferedImage fotoRetrato = new BufferedImage(600, 1000, BufferedImage.TYPE_INT_RGB);
        Graphics2D g = fotoRetrato.createGraphics();
        g.setColor(new Color(210, 225, 235));
        g.fillRect(0, 0, 600, 1000);
        Color laranja = new Color(230, 120, 20);
        g.setColor(laranja);
        g.fillRect(250, 40, 100, 30); // achado perto do topo da foto
        g.dispose();

        AnaliseVistoria.AreaMarcada area = new AnaliseVistoria.AreaMarcada(
                250.0 / 600, 40.0 / 1000, 100.0 / 600, 30.0 / 1000);

        BufferedImage quadrado = pdfService.recortarQuadradoCentralizado(fotoRetrato, area);

        assertThat(quadrado.getWidth()).isEqualTo(quadrado.getHeight());
        assertThat(regiaoDaCor(quadrado, laranja, 40))
                .as("o recorte quadrado deveria conter o achado laranja perto do topo da foto")
                .isNotNull();
    }

    @Test
    void deveDeslocarRecorteQuadradoQuandoAreaEstaPertoDaBordaMasManterAIntacta() {
        // Quando centralizar exatamente deixaria o quadrado fora dos limites
        // da foto (achado bem no canto), o recorte desloca o mínimo
        // necessário pra caber inteiro na foto — a área pode não ficar
        // perfeitamente no centro nesse caso, mas nunca fica de fora.
        BufferedImage foto = new BufferedImage(600, 1000, BufferedImage.TYPE_INT_RGB);
        Graphics2D g = foto.createGraphics();
        g.setColor(new Color(210, 225, 235));
        g.fillRect(0, 0, 600, 1000);
        Color laranja = new Color(230, 120, 20);
        g.setColor(laranja);
        g.fillRect(0, 0, 40, 40); // achado bem no canto superior esquerdo
        g.dispose();

        AnaliseVistoria.AreaMarcada areaNoCanto = new AnaliseVistoria.AreaMarcada(
                0.0, 0.0, 40.0 / 600, 40.0 / 1000);

        BufferedImage quadrado = pdfService.recortarQuadradoCentralizado(foto, areaNoCanto);

        assertThat(regiaoDaCor(quadrado, laranja, 40))
                .as("mesmo com o achado no canto, ele não pode ficar de fora do recorte quadrado")
                .isNotNull();
    }

    @Test
    void deveRotacionarImagemQuandoExifOrientationFor6() throws Exception {
        byte[] jpegComExif = jpegComExifOrientation(800, 400, 6);
        BufferedImage lidaSemExif = ImageIO.read(new java.io.ByteArrayInputStream(jpegComExif));
        assertThat(lidaSemExif.getWidth()).isEqualTo(800);
        assertThat(lidaSemExif.getHeight()).isEqualTo(400);

        BufferedImage rotacionada = RelatorioPdfService.aplicarOrientacaoExif(jpegComExif, lidaSemExif);

        assertThat(rotacionada.getWidth()).isEqualTo(400);
        assertThat(rotacionada.getHeight()).isEqualTo(800);
    }

    @Test
    void deveManterDimensoesQuandoSemMetadadosExif() throws Exception {
        BufferedImage original = new BufferedImage(800, 400, BufferedImage.TYPE_INT_RGB);
        ByteArrayOutputStream baos = new ByteArrayOutputStream();
        ImageIO.write(original, "jpg", baos);
        byte[] jpegSemExif = baos.toByteArray();

        BufferedImage lida = ImageIO.read(new java.io.ByteArrayInputStream(jpegSemExif));
        BufferedImage resultado = RelatorioPdfService.aplicarOrientacaoExif(jpegSemExif, lida);

        assertThat(resultado.getWidth()).isEqualTo(800);
        assertThat(resultado.getHeight()).isEqualTo(400);
    }

    @org.junit.jupiter.params.ParameterizedTest
    @org.junit.jupiter.params.provider.CsvSource({
            "1,3,2,'1 2 3 4 5 6'", "2,3,2,'3 2 1 6 5 4'", "3,3,2,'6 5 4 3 2 1'",
            "4,3,2,'4 5 6 1 2 3'", "5,2,3,'1 4 2 5 3 6'", "6,2,3,'4 1 5 2 6 3'",
            "7,2,3,'6 3 5 2 4 1'", "8,2,3,'3 6 2 5 1 4'"
    })
    void orientacoesExifPreservamPosicaoDosPixels(int orientation, int width, int height, String expected) throws Exception {
        var original = new BufferedImage(3, 2, BufferedImage.TYPE_INT_RGB);
        for (int y = 0; y < 2; y++) for (int x = 0; x < 3; x++) original.setRGB(x, y, y * 3 + x + 1);
        var result = RelatorioPdfService.aplicarOrientacaoExif(jpegComExifOrientation(3, 2, orientation), original);
        assertThat(result.getWidth()).isEqualTo(width);
        assertThat(result.getHeight()).isEqualTo(height);
        var actual = new java.util.ArrayList<Integer>();
        for (int y = 0; y < height; y++) for (int x = 0; x < width; x++) actual.add(result.getRGB(x, y) & 255);
        assertThat(actual).containsExactlyElementsOf(java.util.Arrays.stream(expected.split(" "))
                .map(Integer::parseInt).toList());
    }

    private byte[] jpegComExifOrientation(int largura, int altura, int orientation) throws Exception {
        BufferedImage original = new BufferedImage(largura, altura, BufferedImage.TYPE_INT_RGB);
        ByteArrayOutputStream jpegStream = new ByteArrayOutputStream();
        ImageIO.write(original, "jpg", jpegStream);
        byte[] jpegBytes = jpegStream.toByteArray();

        ByteArrayOutputStream app1 = new ByteArrayOutputStream();
        java.io.DataOutputStream out = new java.io.DataOutputStream(app1);
        out.writeBytes("Exif\0\0");
        out.write(new byte[]{'I', 'I', 42, 0, 8, 0, 0, 0});
        out.writeShort(Short.reverseBytes((short) 1));
        out.writeShort(Short.reverseBytes((short) 0x0112));
        out.writeShort(Short.reverseBytes((short) 3));
        out.writeInt(Integer.reverseBytes(1));
        out.writeShort(Short.reverseBytes((short) orientation));
        out.writeShort(0);
        out.writeInt(0);

        byte[] exifPayload = app1.toByteArray();
        int app1Length = exifPayload.length + 2;

        ByteArrayOutputStream result = new ByteArrayOutputStream();
        result.write(jpegBytes[0]);
        result.write(jpegBytes[1]);
        result.write(0xFF);
        result.write(0xE1);
        result.write((app1Length >> 8) & 0xFF);
        result.write(app1Length & 0xFF);
        result.write(exifPayload);
        result.write(jpegBytes, 2, jpegBytes.length - 2);
        return result.toByteArray();
    }

    @Test
    void naoDeveDeixarPreenchimentoDentroDaAreaMarcada() {
        // Pedido do usuário: tirar o preenchimento translúcido da marcação
        // (só a borda ajuda) — um preenchimento por cima do achado podia
        // esconder justamente a mancha/detalhe que se quer destacar.
        BufferedImage foto = new BufferedImage(200, 200, BufferedImage.TYPE_INT_RGB);
        Graphics2D g = foto.createGraphics();
        Color manchaRoxa = new Color(120, 40, 140);
        g.setColor(manchaRoxa);
        g.fillRect(0, 0, 200, 200);
        g.dispose();

        AnaliseVistoria.AreaMarcada area = new AnaliseVistoria.AreaMarcada(0.3, 0.3, 0.4, 0.4);
        BufferedImage marcada = pdfService.marcarArea(foto, area);

        // Centro da área marcada: bem longe de qualquer borda tracejada,
        // só podia estar diferente da cor original se houvesse preenchimento.
        Color pixelCentral = new Color(marcada.getRGB(100, 100));
        assertThat(Math.abs(pixelCentral.getRed() - manchaRoxa.getRed())).isLessThan(10);
        assertThat(Math.abs(pixelCentral.getGreen() - manchaRoxa.getGreen())).isLessThan(10);
        assertThat(Math.abs(pixelCentral.getBlue() - manchaRoxa.getBlue())).isLessThan(10);
    }

    @Test
    void naoDeveDesenharBordaTracejadaQuandoAreaMarcadaForNulaOuDegenerada() {
        BufferedImage foto = new BufferedImage(200, 200, BufferedImage.TYPE_INT_RGB);
        Graphics2D g = foto.createGraphics();
        g.setColor(new Color(50, 50, 50));
        g.fillRect(0, 0, 200, 200);
        g.dispose();

        Color bordaAmarela = new Color(0xFA, 0xCC, 0x15);

        BufferedImage semArea = pdfService.marcarArea(foto, null);
        assertThat(semArea).isSameAs(foto);
        assertThat(regiaoDaCor(semArea, bordaAmarela, 30)).isNull();

        AnaliseVistoria.AreaMarcada degenerada = new AnaliseVistoria.AreaMarcada(0.1, 0.1, 0.0, 0.0);
        BufferedImage degeneradaResultado = pdfService.marcarArea(foto, degenerada);
        assertThat(degeneradaResultado).isSameAs(foto);
        assertThat(regiaoDaCor(degeneradaResultado, bordaAmarela, 30)).isNull();

        BufferedImage cropSemArea = pdfService.recortarQuadradoCentralizado(foto, null);
        assertThat(regiaoDaCor(cropSemArea, bordaAmarela, 30)).isNull();
    }

    @Test
    void deveDesenharMarcacaoComoRetanguloVisivelNaoSoUmaLinha() throws Exception {
        // Regressão: a marcação "área apontada" era um <div> posicionado por
        // cima da foto via CSS (left/top/width/height em porcentagem). O
        // openhtmltopdf não resolvia a altura em porcentagem de um elemento
        // position:absolute dentro de um pai sem altura explícita, então a
        // caixa aparecia como uma linha fina (ou ponto) no PDF renderizado,
        // nunca como um retângulo com altura visível — confirmado com um
        // relatório real do usuário. A correção desenha a marcação direto
        // nos pixels da foto (ver RelatorioPdfService#marcarArea), então essa
        // verificação checa que a região da cor da borda tem largura E
        // altura relevantes no PDF final, não só "a cor aparece em algum
        // pixel" (o que um bug de linha fina também passaria).
        BufferedImage foto = new BufferedImage(680, 520, BufferedImage.TYPE_INT_RGB);
        Graphics2D g = foto.createGraphics();
        g.setColor(new Color(90, 95, 105));
        g.fillRect(0, 0, 680, 520);
        g.dispose();
        ByteArrayOutputStream fotoBytes = new ByteArrayOutputStream();
        ImageIO.write(foto, "jpg", fotoBytes);
        byte[] jpeg = fotoBytes.toByteArray();

        Vistoria vistoria = vistoriaComAchado();
        when(storageService.load("uploads/banheiro.webp")).thenReturn(
                new StoredFile(new ByteArrayResource(jpeg), MediaType.IMAGE_JPEG, jpeg.length));

        byte[] pdf = pdfService.gerar(vistoria);

        int[] regiao = regiaoDaCorEmTodasAsPaginas(pdf, new Color(0xFA, 0xCC, 0x15), 25);
        assertThat(regiao)
                .as("a cor da borda da marcação deveria aparecer no PDF renderizado")
                .isNotNull();
        int larguraRegiao = regiao[2] - regiao[0];
        int alturaRegiao = regiao[3] - regiao[1];
        assertThat(larguraRegiao)
                .as("a marcação deveria ter largura visível de retângulo, não só uma linha/ponto")
                .isGreaterThan(30);
        assertThat(alturaRegiao)
                .as("a marcação deveria ter altura visível de retângulo, não só uma linha/ponto")
                .isGreaterThan(30);
    }

    /**
     * Procura a cor em todas as páginas do PDF (não só a primeira) — um
     * achado pode acabar numa página seguinte dependendo do que vem antes
     * dele, igual qualquer relatório real com vários achados.
     */
    private int[] regiaoDaCorEmTodasAsPaginas(byte[] pdf, Color alvo, int tolerancia) {
        try (PDDocument doc = Loader.loadPDF(pdf)) {
            PDFRenderer renderer = new PDFRenderer(doc);
            for (int i = 0; i < doc.getNumberOfPages(); i++) {
                BufferedImage pagina = renderer.renderImageWithDPI(i, 100);
                int[] regiao = regiaoDaCor(pagina, alvo, tolerancia);
                if (regiao != null) {
                    return regiao;
                }
            }
            return null;
        } catch (Exception exception) {
            throw new RuntimeException(exception);
        }
    }

    /**
     * Devolve o bounding box [minX, minY, maxX, maxY] de todos os pixels de
     * {@code imagem} próximos de {@code alvo} (dentro de {@code tolerancia}
     * por canal), ou {@code null} se a cor não aparecer em nenhum pixel.
     */
    private int[] regiaoDaCor(BufferedImage imagem, Color alvo, int tolerancia) {
        int minX = Integer.MAX_VALUE, minY = Integer.MAX_VALUE, maxX = -1, maxY = -1;
        for (int y = 0; y < imagem.getHeight(); y++) {
            for (int x = 0; x < imagem.getWidth(); x++) {
                Color pixel = new Color(imagem.getRGB(x, y));
                if (Math.abs(pixel.getRed() - alvo.getRed()) < tolerancia
                        && Math.abs(pixel.getGreen() - alvo.getGreen()) < tolerancia
                        && Math.abs(pixel.getBlue() - alvo.getBlue()) < tolerancia) {
                    minX = Math.min(minX, x);
                    minY = Math.min(minY, y);
                    maxX = Math.max(maxX, x);
                    maxY = Math.max(maxY, y);
                }
            }
        }
        return maxX < 0 ? null : new int[] {minX, minY, maxX, maxY};
    }

    @Test
    void deveManterBordaVisivelQuandoAreaMarcadaEncostaNasBordasDaFoto() {
        // Regressão: achados reais e comuns ("piso", "parede inteira",
        // "janela") têm área marcada cobrindo a largura e/ou altura
        // inteiras da foto (x=0/width=1, por exemplo). O retângulo era
        // desenhado exatamente em cima da borda real da imagem, cortando
        // metade do traço pra fora do canvas — confirmado num relatório
        // real do usuário onde TODOS os achados (todos com área cobrindo
        // uma borda inteira) saíam sem aquele lado do retângulo visível.
        // A correção nunca desenha mais perto da borda real da foto do
        // que uma margem de segurança (ver MARGEM_BORDA_PX).
        BufferedImage foto = new BufferedImage(680, 520, BufferedImage.TYPE_INT_RGB);
        Graphics2D g = foto.createGraphics();
        g.setColor(new Color(90, 95, 105));
        g.fillRect(0, 0, 680, 520);
        g.dispose();

        AnaliseVistoria.AreaMarcada areaLarguraInteira = new AnaliseVistoria.AreaMarcada(0.0, 0.3, 1.0, 0.2);
        BufferedImage marcada = pdfService.marcarArea(foto, areaLarguraInteira);

        // Faixa vertical no "meio" da marcação (longe do topo/base dela, só
        // testa as laterais) — varrida em várias linhas, não só uma, porque
        // o traço é tracejado (pode ter um "vão" exatamente numa linha).
        int yInicio = (int) Math.round(0.35 * 520);
        int yFim = (int) Math.round(0.45 * 520);
        Color corBorda = new Color(0xFA, 0xCC, 0x15);
        assertThat(existeCorNaRegiao(marcada, 0, 20, yInicio, yFim, corBorda))
                .as("a borda esquerda deveria estar visível, não colada e cortada na borda real da foto")
                .isTrue();
        assertThat(existeCorNaRegiao(marcada, 660, 679, yInicio, yFim, corBorda))
                .as("a borda direita deveria estar visível, não colada e cortada na borda real da foto")
                .isTrue();
    }

    private boolean existeCorNaRegiao(BufferedImage imagem, int xInicio, int xFim, int yInicio, int yFim, Color alvo) {
        for (int y = yInicio; y <= yFim && y < imagem.getHeight(); y++) {
            for (int x = xInicio; x <= xFim && x < imagem.getWidth(); x++) {
                Color pixel = new Color(imagem.getRGB(x, y));
                if (Math.abs(pixel.getRed() - alvo.getRed()) < 30
                        && Math.abs(pixel.getGreen() - alvo.getGreen()) < 30
                        && Math.abs(pixel.getBlue() - alvo.getBlue()) < 30) {
                    return true;
                }
            }
        }
        return false;
    }

    @Test
    void deveGerarPdfMesmoQuandoFotoNaoEstaMaisDisponivel() {
        Vistoria vistoria = vistoriaComAchado();
        when(storageService.load(any())).thenThrow(new RuntimeException("arquivo não encontrado"));

        byte[] pdf = pdfService.gerar(vistoria);

        assertThat(pdf).isNotEmpty();
        assertThat(assinaturaPdf(pdf)).isEqualTo("%PDF");
    }

    @Test
    void deveGerarPdfParaVistoriaSemAnaliseAinda() {
        Vistoria vistoria = new Vistoria();
        vistoria.setCliente(clienteDeTeste());
        vistoria.setStatus(VistoriaStatus.EM_RASCUNHO);
        vistoria.alterarEndereco("Rua Sem Análise, 1");
        AmbienteVistoria ambiente = AmbienteVistoria.criar(TipoAmbiente.SALA, "Sala", 0);
        vistoria.configurarRoteiro(TipoImovel.APARTAMENTO, List.of(ambiente));

        byte[] pdf = pdfService.gerar(vistoria);

        assertThat(pdf).isNotEmpty();
        assertThat(assinaturaPdf(pdf)).isEqualTo("%PDF");
    }

    @Test
    void deveIncluirRecomendacaoDaAnaliseNoTextoDoPdf() throws Exception {
        try (PDDocument document = Loader.loadPDF(pdfService.gerar(vistoriaComAchado()))) {
            String text = new PDFTextStripper().getText(document).replaceAll("\\s+", " ");
            assertThat(text).contains("RECOMENDAÇÃO", "Solicitar avaliação presencial da origem da umidade.");
        }
    }

    @Test
    void deveMostrarAConfiancaDaIaEmCadaAchado() throws Exception {
        try (PDDocument document = Loader.loadPDF(pdfService.gerar(vistoriaComAchado()))) {
            String text = new PDFTextStripper().getText(document).replaceAll("\\s+", " ");
            assertThat(text).contains("Confiança da IA: alta");
        }
    }

    @Test
    void deveResumirAVerificacaoFeitaPeloCliente() throws Exception {
        Vistoria vistoria = vistoriaComAchado();
        vistoria.setRevisaoUsuario(new RevisaoAchadoStore(JsonMapper.builder().findAndAddModules().build()).upsert(null, new RevisaoAchado(
                31L, 0, DecisaoRevisao.CONTESTO, "É sombra.", null, java.time.Instant.parse("2026-10-01T10:00:00Z"))));
        try (PDDocument document = Loader.loadPDF(pdfService.gerar(vistoria))) {
            String text = new PDFTextStripper().getText(document).replaceAll("\\s+", " ");
            assertThat(text).contains("Verificação", "1 de 1 apontamento respondido (Contestado: 1)");
        }
    }

    @Test
    void semRespostaOResumoMostraZeroApontamentosRespondidos() throws Exception {
        try (PDDocument document = Loader.loadPDF(pdfService.gerar(vistoriaComAchado()))) {
            String text = new PDFTextStripper().getText(document).replaceAll("\\s+", " ");
            assertThat(text).contains("Verificação", "0 de 1 apontamento respondido");
        }
    }

    @Test
    void deveMostrarStatusLegivelDoRelatorioFormalizado() throws Exception {
        try (PDDocument document = Loader.loadPDF(pdfService.gerar(vistoriaComAchado()))) {
            String text = new PDFTextStripper().getText(document).replaceAll("\\s+", " ");
            assertThat(text).contains("Relatório formalizado").doesNotContain("RELATORIO_DISPONIVEL");
        }
    }

    @ParameterizedTest @ValueSource(strings = {"v2", "v1"})
    void ambienteComTodasAsFotosInsuficientesNaoAfirmaAusenciaDeApontamentos(String formato) throws Exception {
        Vistoria vistoria = vistoriaComAchado();
        vistoria.setPreLaudoIa(formato.equals("v2")
                ? analiseV2SemAchados("INSUFICIENTE", "INCONCLUSIVO")
                : "{\"version\":1,\"images\":[{\"storagePath\":\"uploads/banheiro.webp\","
                        + "\"imageQuality\":{\"usable\":false,\"issues\":[\"escura\"]},\"limitations\":[],\"areas\":[]}]}");
        try (PDDocument document = Loader.loadPDF(pdfService.gerar(vistoria))) {
            String text = new PDFTextStripper().getText(document).replaceAll("\\s+", " ");
            assertThat(text).contains("As fotos deste ambiente não permitiram análise")
                    .doesNotContain("Sem apontamentos nesta área");
        }
    }

    @Test
    void ambienteComFotoSuficienteSemAchadoMantemSemApontamentos() throws Exception {
        Vistoria vistoria = vistoriaComAchado();
        vistoria.setPreLaudoIa(analiseV2SemAchados("SUFICIENTE", "APROVADO"));
        try (PDDocument document = Loader.loadPDF(pdfService.gerar(vistoria))) {
            String text = new PDFTextStripper().getText(document).replaceAll("\\s+", " ");
            assertThat(text).contains("Sem apontamentos nesta área")
                    .doesNotContain("As fotos deste ambiente não permitiram análise");
        }
    }

    @Test
    void ambienteFotografadoSemFotoAnalisadaNaoAfirmaAusenciaDeApontamentos() throws Exception {
        Vistoria vistoria = vistoriaComAchado();
        vistoria.setPreLaudoIa(null);
        try (PDDocument document = Loader.loadPDF(pdfService.gerar(vistoria))) {
            String text = new PDFTextStripper().getText(document).replaceAll("\\s+", " ");
            assertThat(text).contains("Fotos ainda sem análise")
                    .doesNotContain("Nada chamou atenção").doesNotContain("Sem apontamentos nesta área");
        }
    }

    @Test
    void ambienteComFotosMistasExplicitaLimitacaoEmVezDeAusenciaDeProblemas() throws Exception {
        Vistoria vistoria = vistoriaComAchado();
        ImagemVistoria escura = new ImagemVistoria(vistoria, vistoria.getImagens().get(0).getAmbiente(),
                CategoriaEvidencia.VISAO_GERAL, "uploads/banheiro-2.webp", LocalDateTime.of(2026, 9, 30, 19, 55));
        ReflectionTestUtils.setField(escura, "id", 32L);
        vistoria.getImagens().add(escura);
        String segundaFoto = """
                {"imageId": 32, "storagePath": "uploads/banheiro-2.webp",
                 "environment": {"id": 8, "name": "Banheiro", "category": "VISAO_GERAL"},
                 "imageQuality": "INSUFICIENTE", "summary": "Foto escura.", "limitations": [],
                 "captureGuidance": null, "findings": []}""";
        vistoria.setPreLaudoIa(analiseV2SemAchados("SUFICIENTE", "APROVADO")
                .replaceFirst("\\}\\],\\s*\"environments\"", "}, " + segundaFoto + "],\n  \"environments\""));
        try (PDDocument document = Loader.loadPDF(pdfService.gerar(vistoria))) {
            String text = new PDFTextStripper().getText(document).replaceAll("\\s+", " ");
            assertThat(text).contains("Parte das fotos não permitiu análise")
                    .doesNotContain("Sem apontamentos nesta área");
        }
    }

    @ParameterizedTest @ValueSource(strings = {"ausente", "nula"})
    void recomendacaoLegadaAusenteNaoInventaTexto(String scenario) throws Exception {
        Vistoria vistoria = vistoriaComAchado();
        String optional = scenario.equals("nula") ? "\"recommendation\":null," : "";
        vistoria.setPreLaudoIa("{\"version\":1,\"images\":[{\"storagePath\":\"uploads/banheiro.webp\","
                + "\"imageQuality\":{\"usable\":true,\"issues\":[]},\"limitations\":[],\"areas\":[{"
                + optional + "\"description\":\"Achado legado sem recomendação\",\"area\":\"parede\"}]}]}");
        try (PDDocument document = Loader.loadPDF(pdfService.gerar(vistoria))) {
            String text = new PDFTextStripper().getText(document);
            assertThat(text).contains("Achado legado sem recomendação", "1 apontamento").doesNotContain("RECOMENDAÇÃO", "null", "Sem apontamentos nesta área", "1 apontamentos");
        }
    }

    @Test void oversizedLegacyPhotoIsOmittedBeforeDecodeAndStreamIsClosed() throws Exception {
        byte[] header = ImageMetadataFixtures.pngHeader(5001, 5000);
        var closed = new java.util.concurrent.atomic.AtomicBoolean();
        var resource = new ByteArrayResource(header) {
            @Override public java.io.InputStream getInputStream() {
                return new java.io.ByteArrayInputStream(header) {
                    @Override public void close() throws java.io.IOException { closed.set(true); super.close(); }
                };
            }
        };
        when(storageService.load(any())).thenReturn(new StoredFile(resource, MediaType.IMAGE_PNG, header.length));
        try (var guard = org.mockito.Mockito.mockStatic(ImageIO.class, org.mockito.Mockito.CALLS_REAL_METHODS)) {
            guard.when(() -> ImageIO.read(any(java.io.InputStream.class)))
                    .thenThrow(new AssertionError("Oversized metadata must be rejected BEFORE decoding"));
            try (var pdf = Loader.loadPDF(pdfService.gerar(vistoriaComAchado()))) {
                assertThat(new PDFTextStripper().getText(pdf)).contains("Solicitar avaliação presencial");
                assertThat(pdf.getPages().iterator().next().getResources().getXObjectNames()).isEmpty();
            }
        }
        assertThat(closed).isTrue();
    }

    @Test
    void deveConsolidarAchadosRepetidosEExibirVistoEm4FotosEMostrarOQuePedirAConstrutoraESepararLimpezaSemOkNaFoto() throws Exception {
        Vistoria vistoria = new Vistoria();
        vistoria.setCliente(clienteDeTeste());
        vistoria.alterarEndereco("Rua das Palmeiras, 500");
        vistoria.setStatus(VistoriaStatus.RELATORIO_DISPONIVEL);

        AmbienteVistoria quarto = AmbienteVistoria.criar(TipoAmbiente.QUARTO, "Quarto", 0);
        ReflectionTestUtils.setField(quarto, "id", 10L);
        vistoria.configurarRoteiro(TipoImovel.APARTAMENTO, List.of(quarto));

        for (long id = 101L; id <= 107L; id++) {
            ImagemVistoria img = new ImagemVistoria(
                    vistoria, quarto, CategoriaEvidencia.DETALHE,
                    "uploads/foto-" + id + ".webp", LocalDateTime.of(2026, 10, 1, 10, (int) (id - 100)));
            ReflectionTestUtils.setField(img, "id", id);
            vistoria.getImagens().add(img);
        }

        String jsonAnalise = """
                {
                  "version": 2,
                  "execution": {
                    "provider": "oci",
                    "model": "google.gemini-2.5-flash",
                    "promptVersion": "vistoria-visual-v2",
                    "analysisId": "ana-q5",
                    "completedAt": "2026-10-01T10:30:00Z"
                  },
                  "images": [
                    {
                      "imageId": 101,
                      "storagePath": "uploads/foto-101.webp",
                      "environment": {"id": 10, "name": "Quarto", "category": "DETALHE"},
                      "imageQuality": "SUFICIENTE",
                      "summary": "Foto analisada.",
                      "findings": [{
                        "criterion": "Porta",
                        "area": "porta",
                        "type": "dano_porta",
                        "description": "Porta com lasca e amassado",
                        "evidence": "Foto em detalhe da porta.",
                        "impact": "Dano estético na folha da porta.",
                        "severity": "ALTA",
                        "confidence": "ALTA",
                        "recommendation": "Substituir folha da porta.",
                        "location": "canto inferior",
                        "boundingBox": {"x": 0.1, "y": 0.1, "width": 0.2, "height": 0.2}
                      }]
                    },
                    {
                      "imageId": 102,
                      "storagePath": "uploads/foto-102.webp",
                      "environment": {"id": 10, "name": "Quarto", "category": "DETALHE"},
                      "imageQuality": "SUFICIENTE",
                      "summary": "Foto analisada.",
                      "findings": [{
                        "criterion": "Porta",
                        "area": "porta",
                        "type": "dano_porta",
                        "description": "Porta com amassado no meio",
                        "evidence": "Foto em detalhe da porta.",
                        "impact": "Dano estético na folha da porta.",
                        "severity": "MEDIA",
                        "confidence": "MEDIA",
                        "recommendation": "Reparar folha da porta.",
                        "location": "meio da folha"
                      }]
                    },
                    {
                      "imageId": 103,
                      "storagePath": "uploads/foto-103.webp",
                      "environment": {"id": 10, "name": "Quarto", "category": "DETALHE"},
                      "imageQuality": "SUFICIENTE",
                      "summary": "Foto analisada.",
                      "findings": [{
                        "criterion": "Porta",
                        "area": "porta",
                        "type": "dano_porta",
                        "description": "Porta com lasca na borda",
                        "evidence": "Foto em detalhe da porta.",
                        "impact": "Dano estético na folha da porta.",
                        "severity": "BAIXA",
                        "confidence": "BAIXA",
                        "recommendation": "Pintar folha da porta.",
                        "location": "borda da folha"
                      }]
                    },
                    {
                      "imageId": 104,
                      "storagePath": "uploads/foto-104.webp",
                      "environment": {"id": 10, "name": "Quarto", "category": "DETALHE"},
                      "imageQuality": "SUFICIENTE",
                      "summary": "Foto analisada.",
                      "findings": [{
                        "criterion": "Porta",
                        "area": "porta",
                        "type": "dano_porta",
                        "description": "Porta com furo pequeno",
                        "evidence": "Foto em detalhe da porta.",
                        "impact": "Dano estético na folha da porta.",
                        "severity": "BAIXA",
                        "confidence": "BAIXA",
                        "recommendation": "Preencher furo.",
                        "location": "painel superior"
                      }]
                    },
                    {
                      "imageId": 105,
                      "storagePath": "uploads/foto-105.webp",
                      "environment": {"id": 10, "name": "Quarto", "category": "DETALHE"},
                      "imageQuality": "SUFICIENTE",
                      "summary": "Foto analisada.",
                      "findings": [{
                        "criterion": "Parede",
                        "area": "parede",
                        "type": "trinca",
                        "description": "Parede com trinca vertical",
                        "evidence": "Trinca visível na parede.",
                        "impact": "Possível risco estrutural.",
                        "severity": "CRITICA",
                        "confidence": "ALTA",
                        "recommendation": "Solicitar laudo estrutural da trinca.",
                        "location": "acima da porta"
                      }]
                    },
                    {
                      "imageId": 106,
                      "storagePath": "uploads/foto-106.webp",
                      "environment": {"id": 10, "name": "Quarto", "category": "DETALHE"},
                      "imageQuality": "SUFICIENTE",
                      "summary": "Foto analisada.",
                      "findings": [{
                        "criterion": "Piso",
                        "area": "piso",
                        "type": "poeira",
                        "categoryCode": "LIMPEZA_OBRA",
                        "description": "Piso com acúmulo de poeira e resíduos de obra",
                        "evidence": "Pó visível sobre o piso.",
                        "impact": "Limpeza pendente.",
                        "severity": "BAIXA",
                        "confidence": "ALTA",
                        "recommendation": "Fazer limpeza fina do piso.",
                        "location": "todo o quarto"
                      }]
                    },
                    {
                      "imageId": 107,
                      "storagePath": "uploads/foto-107.webp",
                      "environment": {"id": 10, "name": "Quarto", "category": "DETALHE"},
                      "imageQuality": "SUFICIENTE",
                      "summary": "Foto analisada.",
                      "findings": [{
                        "criterion": "Tomada",
                        "area": "parede",
                        "type": "tomada_torta",
                        "description": "Tomada desalinhada na parede",
                        "evidence": "Espelho da tomada inclinado.",
                        "impact": "Acabamento desalinhado.",
                        "severity": "BAIXA",
                        "confidence": "MEDIA",
                        "recommendation": "Alinhar espelho da tomada.",
                        "location": "ao lado da cama"
                      }]
                    }
                  ],
                  "environments": [{
                    "id": 10,
                    "name": "Quarto",
                    "result": "NAO_APROVADO",
                    "resultReason": "Achados identificados."
                  }],
                  "overallResult": "NAO_APROVADO",
                  "overallReason": "Achados identificados."
                }
                """;
        vistoria.setPreLaudoIa(jsonAnalise);

        // Configura respostas:
        // Porta (101..104): CONCORDO
        // Parede (105): CONTESTO
        // Tomada (107): CONCORDO
        var store = new RevisaoAchadoStore(JsonMapper.builder().findAndAddModules().build());
        String revisoesJson = null;
        for (long id = 101L; id <= 104L; id++) {
            revisoesJson = store.upsert(revisoesJson, new RevisaoAchado(id, 0, DecisaoRevisao.CONCORDO, "Concordo plenamente", null, java.time.Instant.parse("2026-10-01T11:00:00Z")));
        }
        revisoesJson = store.upsert(revisoesJson, new RevisaoAchado(105L, 0, DecisaoRevisao.CONTESTO, "Não é estrutural", null, java.time.Instant.parse("2026-10-01T11:05:00Z")));
        revisoesJson = store.upsert(revisoesJson, new RevisaoAchado(107L, 0, DecisaoRevisao.CONCORDO, "Ajustar espelho", null, java.time.Instant.parse("2026-10-01T11:10:00Z")));
        vistoria.setRevisaoUsuario(revisoesJson);

        try (PDDocument document = Loader.loadPDF(pdfService.gerar(vistoria))) {
            String text = new PDFTextStripper().getText(document).replaceAll("\\s+", " ");

            // Localizações distintas não são tratadas como a mesma ocorrência física.
            assertThat(text).contains("6 apontamentos");
            assertThat(text).doesNotContain("Visto em 4 fotos");
            assertThat(text).contains("canto inferior", "meio da folha", "borda da folha", "painel superior");

            // 3. Seção "O que pedir à construtora":
            assertThat(text).containsIgnoringCase("O que pedir à construtora");
            // Contém a porta (não contestado):
            assertThat(text).contains("Quarto · Porta · lasca, furo ou amassado");
            // Contém a tomada (não contestado):
            assertThat(text).contains("Quarto · Tomadas e interruptores · desalinhado ou solto");
            // A recomendação livre do provider não vira pedido (AD-014, T11); ela
            // continua no card, atribuída à análise automática. O pedido é texto da
            // aplicação, vindo do playbook (ação + elemento + ambiente).
            String pedidos = text.substring(text.indexOf("O QUE PEDIR À CONSTRUTORA"), text.indexOf("COBERTURA DO IMÓVEL"));
            assertThat(pedidos).doesNotContain("Preencher furo.");
            assertThat(pedidos).contains("Pedido: Solicitar à construtora o reparo ou a troca da folha da porta do ambiente Quarto antes do aceite.");
            assertThat(pedidos).contains("Pedido: Solicitar à construtora a fixação e o alinhamento da tomada ou do interruptor do ambiente Quarto antes do aceite.");
            assertThat(pedidos).doesNotContain("Pedido: Solicitar à construtora a avaliação da fissura");
            // NÃO contém o apontamento contestado (Parede):
            assertThat(pedidos).doesNotContain("Parede");

            // 4. Limpeza final pendente aparece no cômodo
            assertThat(text).contains("Limpeza final pendente: Piso e rodapé");

            // 5. Selo "Leve" presente (na tomada) e nunca "OK na foto"
            assertThat(text).contains("Leve");
            assertThat(text).doesNotContain("OK na foto");
        }
    }

    private String assinaturaPdf(byte[] pdf) {
        return new String(pdf, 0, 4, StandardCharsets.ISO_8859_1);
    }

    private Usuario clienteDeTeste() {
        Usuario cliente = new Usuario("Cliente Teste", "cliente@teste.com", "hash", PerfilEnum.ROLE_CLIENTE);
        ReflectionTestUtils.setField(cliente, "id", 1L);
        return cliente;
    }

    private Vistoria vistoriaComAchado() {
        Vistoria vistoria = new Vistoria();
        vistoria.setCliente(clienteDeTeste());
        vistoria.alterarEndereco("Rua das Flores, 100");
        vistoria.setStatus(VistoriaStatus.RELATORIO_DISPONIVEL);
        AmbienteVistoria ambiente = AmbienteVistoria.criar(TipoAmbiente.BANHEIRO, "Banheiro", 0);
        vistoria.configurarRoteiro(TipoImovel.APARTAMENTO, List.of(ambiente));
        ReflectionTestUtils.setField(ambiente, "id", 8L);
        ImagemVistoria imagem = new ImagemVistoria(
                vistoria, ambiente, CategoriaEvidencia.VISAO_GERAL,
                "uploads/banheiro.webp", LocalDateTime.of(2026, 9, 30, 19, 50));
        ReflectionTestUtils.setField(imagem, "id", 31L);
        vistoria.getImagens().add(imagem);
        vistoria.setPreLaudoIa(analiseV2Valida());
        return vistoria;
    }

    private String analiseV2SemAchados(String qualidade, String resultado) {
        return analiseV2Valida()
                .replace("\"imageQuality\": \"SUFICIENTE\"", "\"imageQuality\": \"" + qualidade + "\"")
                .replaceAll("(?s)\"findings\": \\[\\{.*?\\}\\]", "\"findings\": []")
                .replace("\"result\": \"NAO_APROVADO\"", "\"result\": \"" + resultado + "\"")
                .replace("\"overallResult\": \"NAO_APROVADO\"", "\"overallResult\": \"" + resultado + "\"");
    }

    private String analiseV2Valida() {
        return """
                {
                  "version": 2,
                  "execution": {
                    "provider": "oci",
                    "model": "google.gemini-2.5-flash",
                    "promptVersion": "vistoria-visual-v2",
                    "analysisId": "ana-7",
                    "completedAt": "2026-09-30T20:00:00Z"
                  },
                  "images": [{
                    "imageId": 31,
                    "storagePath": "uploads/banheiro.webp",
                    "environment": {"id": 8, "name": "Banheiro", "category": "VISAO_GERAL"},
                    "imageQuality": "SUFICIENTE",
                    "summary": "Mofo aparente na parede do banheiro.",
                    "limitations": ["Sem medição de umidade."],
                    "captureGuidance": null,
                    "findings": [{
                      "criterion": "Integridade aparente da parede",
                      "area": "parede",
                      "type": "mofo_aparente",
                      "description": "Manchas escuras e material pulverulento.",
                      "evidence": "Distribuição extensa na superfície visível.",
                      "impact": "Pode indicar umidade persistente.",
                      "severity": "ALTA",
                      "confidence": "ALTA",
                      "recommendation": "Solicitar avaliação presencial da origem da umidade.",
                      "location": "parede ao lado da porta",
                      "boundingBox": {"x": 0.5, "y": 0.4, "width": 0.2, "height": 0.2}
                    }]
                  }],
                  "environments": [{
                    "id": 8,
                    "name": "Banheiro",
                    "result": "NAO_APROVADO",
                    "resultReason": "Informado pelo modelo e validado localmente."
                  }],
                  "overallResult": "NAO_APROVADO",
                  "overallReason": "Informado pelo modelo e validado localmente."
                }
                """;
    }
}

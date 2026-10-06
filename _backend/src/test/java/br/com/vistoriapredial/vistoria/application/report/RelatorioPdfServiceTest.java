package br.com.vistoriapredial.vistoria.application.report;

import br.com.vistoriapredial.storage.StorageService;
import br.com.vistoriapredial.storage.StoredFile;
import br.com.vistoriapredial.usuario.domain.PerfilEnum;
import br.com.vistoriapredial.usuario.domain.Usuario;
import br.com.vistoriapredial.vistoria.application.analysis.AnaliseVistoria;
import br.com.vistoriapredial.vistoria.application.analysis.PreLaudoParser;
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
        pdfService = new RelatorioPdfService(responseMapper, storageService);
    }

    @Test
    void deveGerarPdfValidoComAchadoEFotoEmbutida() {
        Vistoria vistoria = vistoriaComAchado();
        byte[] fakeJpeg = {(byte) 0xFF, (byte) 0xD8, (byte) 0xFF, 0x00, 0x01, 0x02};
        when(storageService.load("uploads/banheiro.webp")).thenReturn(
                new StoredFile(new ByteArrayResource(fakeJpeg), MediaType.IMAGE_JPEG, fakeJpeg.length));

        byte[] pdf = pdfService.gerar(vistoria);

        assertThat(pdf).isNotEmpty();
        assertThat(assinaturaPdf(pdf)).isEqualTo("%PDF");
    }

    @Test
    void deveMostrarFotoRetratoInteiraSemCortarAtePontaFinal() throws Exception {
        // Regressão: uma primeira versão do ajuste de tamanho (width:auto +
        // height:auto + max-height no CSS) fazia o openhtmltopdf truncar a
        // foto bem antes do fim real dela — confirmado rasterizando a página
        // e vendo que uma marca colocada na borda inferior da foto nunca
        // aparecia no PDF. A correção fixa a largura/altura finais em Java e
        // as embute como atributos width/height do <img> (não CSS).
        BufferedImage fotoRetrato = new BufferedImage(600, 1000, BufferedImage.TYPE_INT_RGB);
        Graphics2D g = fotoRetrato.createGraphics();
        g.setColor(new Color(210, 225, 235));
        g.fillRect(0, 0, 600, 1000);
        g.setColor(Color.BLUE);
        g.fillRect(0, 980, 600, 20);
        g.dispose();
        ByteArrayOutputStream fotoBytes = new ByteArrayOutputStream();
        ImageIO.write(fotoRetrato, "jpg", fotoBytes);
        byte[] jpeg = fotoBytes.toByteArray();

        Vistoria vistoria = vistoriaComAchado();
        when(storageService.load("uploads/banheiro.webp")).thenReturn(
                new StoredFile(new ByteArrayResource(jpeg), MediaType.IMAGE_JPEG, jpeg.length));

        byte[] pdf = pdfService.gerar(vistoria);

        assertThat(regiaoDaCorEmTodasAsPaginas(pdf, Color.BLUE, 40))
                .as("a marca azul da borda inferior da foto retrato deve aparecer no PDF renderizado")
                .isNotNull();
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
     * Procura a cor em todas as páginas do PDF (não só a primeira) —
     * cards com foto + zoom ficam mais altos e podem acabar quebrando pra
     * página seguinte, igual qualquer relatório real com vários achados.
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
    void deveConsiderarAreaPequenaDignaDeAmpliacaoEAreaGrandeNao() {
        // Pedido do usuário: só vale a pena mostrar o recorte ampliado
        // quando o achado é pequeno dentro da foto (fio fino, rachadura,
        // mancha pontual). Quando a área já cobre boa parte da foto (casos
        // reais vistos num relatório de verdade: "piso", "parede inteira",
        // "janela"), a própria foto inteira já é o detalhe — ampliar não
        // ajuda em nada.
        assertThat(pdfService.valeAPenaAmpliar(new AnaliseVistoria.AreaMarcada(0.4, 0.4, 0.15, 0.15))).isTrue();
        assertThat(pdfService.valeAPenaAmpliar(new AnaliseVistoria.AreaMarcada(0.0, 0.3, 1.0, 0.2))).isFalse();
        assertThat(pdfService.valeAPenaAmpliar(new AnaliseVistoria.AreaMarcada(0.0, 0.0, 1.0, 1.0))).isFalse();
        assertThat(pdfService.valeAPenaAmpliar(null)).isFalse();
    }

    @Test
    void deveRecortarZoomCentradoNaAreaMarcadaComMargemDeContexto() {
        // A área marcada fica num quadrado verde bem pequeno (40x40) dentro
        // de uma foto 680x520 de fundo cinza. O recorte ampliado precisa
        // conter esse quadrado verde no meio. O quadrado verde (80x80) é
        // maior que a própria área marcada (40x40, centrada nele) de
        // propósito: marcarArea tinge de amarelo translúcido exatamente a
        // área marcada, então só a borda externa do quadrado (fora da área
        // marcada, mas dentro da margem de contexto do zoom) fica verde
        // pura — é ela que o teste procura, provando que o recorte foi
        // calculado na posição certa (não em qualquer lugar da foto).
        BufferedImage foto = new BufferedImage(680, 520, BufferedImage.TYPE_INT_RGB);
        Graphics2D g = foto.createGraphics();
        g.setColor(new Color(90, 95, 105));
        g.fillRect(0, 0, 680, 520);
        Color verde = new Color(20, 180, 60);
        g.setColor(verde);
        g.fillRect(480, 80, 80, 80);
        g.dispose();

        AnaliseVistoria.AreaMarcada area = new AnaliseVistoria.AreaMarcada(
                500.0 / 680, 100.0 / 520, 40.0 / 680, 40.0 / 520);

        BufferedImage zoom = pdfService.recortarZoom(foto, area);

        assertThat(regiaoDaCor(zoom, verde, 25))
                .as("o recorte ampliado deveria conter parte do quadrado verde ao redor da área marcada")
                .isNotNull();
    }

    @Test
    void deveMostrarRotuloDeDetalheAmpliadoSoQuandoAreaMarcadaEPequena() throws Exception {
        Vistoria vistoriaComAreaPequena = vistoriaComAchado(); // boundingBox 0.2x0.2, já é pequena
        when(storageService.load("uploads/banheiro.webp")).thenReturn(
                new StoredFile(new ByteArrayResource(fotoSintetica()), MediaType.IMAGE_JPEG, 1));

        byte[] pdfComAreaPequena = pdfService.gerar(vistoriaComAreaPequena);

        // openhtmltopdf aplica o text-transform:uppercase do CSS também na
        // camada de texto extraível do PDF, não só visualmente — por isso a
        // checagem é sem diferenciar maiúsculas/minúsculas.
        assertThat(extrairTexto(pdfComAreaPequena))
                .as("achado com área marcada pequena deveria mostrar o detalhe ampliado")
                .containsIgnoringCase("detalhe ampliado");
    }

    @Test
    void naoDeveMostrarRotuloDeDetalheAmpliadoQuandoAreaMarcadaCobreAFotoToda() throws Exception {
        Vistoria vistoriaComAreaGrande = vistoriaComAchado();
        vistoriaComAreaGrande.setPreLaudoIa(analiseV2Valida().replace(
                "\"boundingBox\": {\"x\": 0.5, \"y\": 0.4, \"width\": 0.2, \"height\": 0.2}",
                "\"boundingBox\": {\"x\": 0.0, \"y\": 0.0, \"width\": 1.0, \"height\": 1.0}"));
        when(storageService.load("uploads/banheiro.webp")).thenReturn(
                new StoredFile(new ByteArrayResource(fotoSintetica()), MediaType.IMAGE_JPEG, 1));

        byte[] pdfComAreaGrande = pdfService.gerar(vistoriaComAreaGrande);

        assertThat(extrairTexto(pdfComAreaGrande))
                .as("achado com área marcada cobrindo a foto toda não deveria mostrar o detalhe ampliado")
                .doesNotContainIgnoringCase("detalhe ampliado");
    }

    private byte[] fotoSintetica() throws Exception {
        BufferedImage foto = new BufferedImage(680, 520, BufferedImage.TYPE_INT_RGB);
        Graphics2D g = foto.createGraphics();
        g.setColor(new Color(90, 95, 105));
        g.fillRect(0, 0, 680, 520);
        g.dispose();
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        ImageIO.write(foto, "jpg", out);
        return out.toByteArray();
    }

    private String extrairTexto(byte[] pdf) throws Exception {
        try (PDDocument doc = Loader.loadPDF(pdf)) {
            return new PDFTextStripper().getText(doc);
        }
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
        vistoria.setEndereco("Rua Sem Análise, 1");
        AmbienteVistoria ambiente = AmbienteVistoria.criar(TipoAmbiente.SALA, "Sala", 0);
        vistoria.configurarRoteiro(TipoImovel.APARTAMENTO, List.of(ambiente));

        byte[] pdf = pdfService.gerar(vistoria);

        assertThat(pdf).isNotEmpty();
        assertThat(assinaturaPdf(pdf)).isEqualTo("%PDF");
    }

    private String assinaturaPdf(byte[] pdf) {
        return new String(pdf, 0, 4, StandardCharsets.ISO_8859_1);
    }

    private Usuario clienteDeTeste() {
        Usuario cliente = new Usuario("Cliente Teste", "cliente@teste.com", "hash", PerfilEnum.ROLE_CLIENTE, null);
        ReflectionTestUtils.setField(cliente, "id", 1L);
        return cliente;
    }

    private Vistoria vistoriaComAchado() {
        Vistoria vistoria = new Vistoria();
        vistoria.setCliente(clienteDeTeste());
        vistoria.setStatus(VistoriaStatus.RELATORIO_DISPONIVEL);
        vistoria.setEndereco("Rua das Flores, 100");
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

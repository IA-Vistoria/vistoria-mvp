package br.com.vistoriapredial.vistoria.application.report;

import br.com.vistoriapredial.storage.StorageService;
import br.com.vistoriapredial.storage.StoredFile;
import br.com.vistoriapredial.usuario.domain.PerfilEnum;
import br.com.vistoriapredial.usuario.domain.Usuario;
import br.com.vistoriapredial.vistoria.application.analysis.PreLaudoParser;
import br.com.vistoriapredial.vistoria.application.review.DecisaoRevisao;
import br.com.vistoriapredial.vistoria.application.review.RevisaoAchado;
import br.com.vistoriapredial.vistoria.application.review.RevisaoAchadoStore;
import br.com.vistoriapredial.vistoria.domain.AmbienteVistoria;
import br.com.vistoriapredial.vistoria.domain.CategoriaEvidencia;
import br.com.vistoriapredial.vistoria.domain.ImagemVistoria;
import br.com.vistoriapredial.vistoria.domain.TipoAmbiente;
import br.com.vistoriapredial.vistoria.domain.TipoImovel;
import br.com.vistoriapredial.vistoria.domain.Vistoria;
import br.com.vistoriapredial.vistoria.domain.VistoriaStatus;
import br.com.vistoriapredial.vistoria.web.VistoriaResponseMapper;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.json.JsonMapper;
import org.apache.pdfbox.Loader;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.rendering.PDFRenderer;
import org.apache.pdfbox.text.PDFTextStripper;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.http.MediaType;
import org.springframework.test.util.ReflectionTestUtils;

import javax.imageio.ImageIO;
import java.awt.Color;
import java.awt.GradientPaint;
import java.awt.Graphics2D;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Instant;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

/**
 * Fixtures determinísticas do PDF da auditoria (A07): vários cômodos, fotos reais
 * em PNG no storage simulado, achados com textos opcionalmente longos e decisões.
 * Sem provider real nem rede.
 */
final class RelatorioPdfFixtures {

    static final long VISTORIA_ID = 4242L;

    record Achado(String area, String tipo, String categoria, String descricao, String gravidade,
                  String recomendacao, String localizacao, double[] caixa) {
        static Achado simples(String area, String descricao) {
            return new Achado(area, "dano_" + area, null, descricao, "MEDIA",
                    "Solicitar reparo de " + area + ".", area + " junto à porta", new double[] {0.3, 0.3, 0.2, 0.2});
        }
    }

    record Comodo(TipoAmbiente tipo, String nome, int fotos, List<Achado> achados, String qualidade) {
        Comodo(TipoAmbiente tipo, String nome, int fotos, List<Achado> achados) {
            this(tipo, nome, fotos, achados, "SUFICIENTE");
        }
    }

    private final ObjectMapper mapper = JsonMapper.builder().findAndAddModules().build();
    private final StorageService storage = mock(StorageService.class);
    private final Map<String, byte[]> fotos = new java.util.concurrent.ConcurrentHashMap<>();

    RelatorioPdfFixtures() {
        // Cada caminho tem uma foto própria: fotos idênticas seriam deduplicadas no PDF
        // e esconderiam o custo real de bytes e tempo.
        when(storage.load(anyString())).thenAnswer(invocation -> {
            String caminho = invocation.getArgument(0);
            byte[] foto = fotos.computeIfAbsent(caminho, c -> fotoPng(1200, 900, c.hashCode()));
            return new StoredFile(new ByteArrayResource(foto), MediaType.IMAGE_PNG, foto.length);
        });
    }

    /** A foto some do storage: o PDF não pode inventar a imagem. */
    void indisponivel(long imagemId) {
        when(storage.load("uploads/foto-" + imagemId + ".png")).thenThrow(new IllegalStateException("arquivo ausente"));
    }

    /** Foto panorâmica (4:1) para provar que o atlas não recorta o contexto. */
    void panoramica(long imagemId) {
        byte[] larga = fotoPng(2400, 600);
        when(storage.load("uploads/foto-" + imagemId + ".png")).thenReturn(
                new StoredFile(new ByteArrayResource(larga), MediaType.IMAGE_PNG, larga.length));
    }

    RelatorioPdfService servico() {
        return new RelatorioPdfService(
                new VistoriaResponseMapper(new PreLaudoParser(mapper), new RevisaoAchadoStore(mapper)), storage, new br.com.vistoriapredial.vistoria.application.playbook.PlaybookVerificacao(mapper));
    }

    StorageService storage() {
        return storage;
    }

    /** Fixture da auditoria: Sala e Cozinha, quatro fotos cada e dois achados por cômodo. */
    Vistoria auditoria() {
        return vistoria(List.of(
                new Comodo(TipoAmbiente.SALA, "Sala", 4, List.of(
                        Achado.simples("parede", "Fissura fina acima da janela."),
                        Achado.simples("piso", "Peça de piso com lasca na borda."))),
                new Comodo(TipoAmbiente.COZINHA, "Cozinha", 4, List.of(
                        Achado.simples("bancada", "Rejunte falhado na junção da bancada."),
                        Achado.simples("porta", "Porta com amassado no painel inferior.")))),
                Map.of());
    }

    /**
     * Monta a vistoria formalizada. {@code decisoes} mapeia o índice global do
     * achado (ordem de criação) para a decisão e o contexto persistidos.
     */
    Vistoria vistoria(List<Comodo> comodos, Map<Integer, RevisaoAchado> decisoes) {
        Vistoria vistoria = new Vistoria();
        Usuario cliente = new Usuario("Cliente Auditoria", "auditoria@teste.com", "hash", PerfilEnum.ROLE_CLIENTE);
        ReflectionTestUtils.setField(cliente, "id", 1L);
        vistoria.setCliente(cliente);
        vistoria.alterarEndereco("Rua da Auditoria, 14");
        ReflectionTestUtils.setField(vistoria, "id", VISTORIA_ID);

        List<AmbienteVistoria> ambientes = new ArrayList<>();
        for (int i = 0; i < comodos.size(); i++) {
            AmbienteVistoria ambiente = AmbienteVistoria.criar(comodos.get(i).tipo(), comodos.get(i).nome(), i);
            ReflectionTestUtils.setField(ambiente, "id", 20L + i);
            ambientes.add(ambiente);
        }
        vistoria.configurarRoteiro(TipoImovel.APARTAMENTO, ambientes);

        List<Map<String, Object>> imagens = new ArrayList<>();
        long imagemId = 500L;
        for (int i = 0; i < comodos.size(); i++) {
            Comodo comodo = comodos.get(i);
            AmbienteVistoria ambiente = ambientes.get(i);
            for (int f = 0; f < comodo.fotos(); f++, imagemId++) {
                String caminho = "uploads/foto-" + imagemId + ".png";
                CategoriaEvidencia categoria = f < 4 ? CategoriaEvidencia.VISAO_GERAL : CategoriaEvidencia.DETALHE;
                ImagemVistoria imagem = new ImagemVistoria(vistoria, ambiente, categoria,
                        caminho, LocalDateTime.of(2026, 10, 14, 10, f % 60));
                ReflectionTestUtils.setField(imagem, "id", imagemId);
                vistoria.getImagens().add(imagem);
                // Cada achado do cômodo fica numa foto própria; as demais fotos não têm achados.
                List<Map<String, Object>> achados = f < comodo.achados().size()
                        ? List.of(achadoJson(comodo.achados().get(f)))
                        : List.of();
                Map<String, Object> img = new LinkedHashMap<>();
                img.put("imageId", imagemId);
                img.put("storagePath", caminho);
                // O parser exige a mesma categoria da foto persistida.
                img.put("environment", Map.of("id", ambiente.getId(), "name", comodo.nome(), "category", categoria.name()));
                img.put("imageQuality", comodo.qualidade());
                img.put("summary", "Foto analisada.");
                img.put("limitations", List.of("Avaliação somente visual."));
                img.put("findings", achados);
                imagens.add(img);
            }
        }

        Map<String, Object> analise = new LinkedHashMap<>();
        analise.put("version", 2);
        analise.put("execution", Map.of("provider", "mock", "model", "fixture", "promptVersion", "vistoria-visual-v2",
                "analysisId", "auditoria", "completedAt", "2026-10-14T13:00:00Z"));
        analise.put("images", imagens);
        analise.put("environments", ambientes.stream().map(a -> Map.of("id", a.getId(), "name", a.getNome(),
                "result", "APROVADO_COM_RESSALVAS", "resultReason", "Achados visuais.")).toList());
        analise.put("overallResult", "APROVADO_COM_RESSALVAS");
        analise.put("overallReason", "Achados visuais.");
        try {
            vistoria.setPreLaudoIa(mapper.writeValueAsString(analise));
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }

        if (!decisoes.isEmpty()) {
            RevisaoAchadoStore store = new RevisaoAchadoStore(mapper);
            String json = null;
            for (RevisaoAchado revisao : decisoes.values()) {
                json = store.upsert(json, revisao);
            }
            vistoria.setRevisaoUsuario(json);
        }
        vistoria.setStatus(VistoriaStatus.RELATORIO_DISPONIVEL);
        return vistoria;
    }

    /** Foto com dimensões próprias: permite achar a imagem específica dentro do PDF. */
    void fotoComDimensao(long imagemId, int largura, int altura) {
        fotos.put("uploads/foto-" + imagemId + ".png", fotoPng(largura, altura, (int) imagemId));
    }

    /** Comparação entre foto original e detalhe, como o snapshot v3 a registra. */
    record ComplementoFixture(
            UUID id, long origemImagemId, int indiceOrigem, long detalheImagemId, boolean dispensado,
            String resultado, String correspondencia, List<Integer> relacionados, List<String> limitacoes,
            String respostaAnterior, double[] caixaDetalhe) {
    }

    /**
     * Reescreve o documento da análise como v3 com os complementos informados. Se o complemento
     * relaciona achados do detalhe, o achado é criado na foto de detalhe com a própria caixa (ROI).
     */
    void comComplementos(Vistoria vistoria, ComplementoFixture... complementos) {
        try {
            com.fasterxml.jackson.databind.node.ObjectNode raiz =
                    (com.fasterxml.jackson.databind.node.ObjectNode) mapper.readTree(vistoria.getPreLaudoIa());
            raiz.put("version", 3);
            com.fasterxml.jackson.databind.node.ArrayNode lista = raiz.putArray("complements");
            RevisaoAchadoStore store = new RevisaoAchadoStore(mapper);
            for (ComplementoFixture complemento : complementos) {
                com.fasterxml.jackson.databind.JsonNode origem = null;
                for (com.fasterxml.jackson.databind.JsonNode imagem : raiz.path("images")) {
                    if (imagem.path("imageId").asLong() == complemento.origemImagemId()) origem = imagem.path("findings").get(complemento.indiceOrigem());
                }
                for (com.fasterxml.jackson.databind.JsonNode imagem : raiz.path("images")) {
                    if (imagem.path("imageId").asLong() == complemento.detalheImagemId() && !complemento.relacionados().isEmpty() && origem != null) {
                        com.fasterxml.jackson.databind.node.ObjectNode achado = ((com.fasterxml.jackson.databind.node.ObjectNode) origem).deepCopy();
                        double[] c = complemento.caixaDetalhe();
                        achado.set("boundingBox", mapper.valueToTree(Map.of("x", c[0], "y", c[1], "width", c[2], "height", c[3])));
                        ((com.fasterxml.jackson.databind.node.ArrayNode) imagem.path("findings")).add(achado);
                    }
                }
                com.fasterxml.jackson.databind.node.ObjectNode no = lista.addObject();
                no.put("complementId", complemento.id().toString());
                no.putObject("origin").put("imageId", complemento.origemImagemId()).put("findingIndex", complemento.indiceOrigem())
                        .put("analysisHash", "a".repeat(64));
                no.put("detailImageId", complemento.detalheImagemId());
                no.put("dismissed", complemento.dispensado());
                no.put("correspondence", complemento.dispensado() ? null : complemento.correspondencia());
                no.put("result", complemento.dispensado() ? null : complemento.resultado());
                no.set("relatedFindings", mapper.valueToTree(complemento.relacionados()));
                no.set("limitations", mapper.valueToTree(complemento.limitacoes()));
                no.put("model", "fixture-cmp");
                no.put("promptVersion", "cmp-v1");
                no.put("previousResponses", complemento.respostaAnterior() == null ? null : store.upsert(null,
                        new RevisaoAchado(complemento.origemImagemId(), complemento.indiceOrigem(), DecisaoRevisao.CONTESTO,
                                complemento.respostaAnterior(), null, Instant.parse("2026-10-14T09:00:00Z"))));
            }
            vistoria.setPreLaudoIa(mapper.writeValueAsString(raiz));
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    static RevisaoAchado decisao(long imagemId, DecisaoRevisao decisao, String contexto) {
        return new RevisaoAchado(imagemId, 0, decisao, contexto, null, Instant.parse("2026-10-14T14:00:00Z"));
    }

    private Map<String, Object> achadoJson(Achado achado) {
        Map<String, Object> json = new LinkedHashMap<>();
        json.put("criterion", achado.area());
        json.put("area", achado.area());
        json.put("type", achado.tipo());
        if (achado.categoria() != null) json.put("categoryCode", achado.categoria());
        json.put("description", achado.descricao());
        json.put("evidence", "Visível na foto.");
        json.put("impact", "Acabamento comprometido.");
        json.put("severity", achado.gravidade());
        json.put("confidence", "ALTA");
        json.put("recommendation", achado.recomendacao());
        json.put("location", achado.localizacao());
        if (achado.caixa() != null) {
            double[] c = achado.caixa();
            json.put("boundingBox", Map.of("x", c[0], "y", c[1], "width", c[2], "height", c[3]));
        }
        return json;
    }

    static byte[] fotoPng(int largura, int altura) {
        return fotoPng(largura, altura, 0);
    }

    static byte[] fotoPng(int largura, int altura, int semente) {
        BufferedImage imagem = new BufferedImage(largura, altura, BufferedImage.TYPE_INT_RGB);
        Graphics2D g = imagem.createGraphics();
        g.setPaint(new GradientPaint(0, 0, new Color(200, 215, 230), largura, altura, new Color(150, 170, 160)));
        g.fillRect(0, 0, largura, altura);
        // Textura pseudoaleatória determinística, próxima do custo de compressão de uma foto real.
        java.util.Random aleatorio = new java.util.Random(semente);
        for (int i = 0; i < 4000; i++) {
            g.setColor(new Color(aleatorio.nextInt(256), aleatorio.nextInt(256), aleatorio.nextInt(256)));
            g.fillRect(aleatorio.nextInt(largura), aleatorio.nextInt(altura), 3 + aleatorio.nextInt(12), 3 + aleatorio.nextInt(12));
        }
        g.dispose();
        try {
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            ImageIO.write(imagem, "png", out);
            return out.toByteArray();
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    /** Texto de cada página, na ordem. */
    static List<String> textoPorPagina(byte[] pdf) throws IOException {
        try (PDDocument document = Loader.loadPDF(pdf)) {
            List<String> paginas = new ArrayList<>();
            PDFTextStripper stripper = new PDFTextStripper();
            for (int p = 1; p <= document.getNumberOfPages(); p++) {
                stripper.setStartPage(p);
                stripper.setEndPage(p);
                paginas.add(stripper.getText(document));
            }
            return paginas;
        }
    }

    /**
     * Renderiza todas as páginas em PNG para inspeção visual e devolve os caminhos.
     * Fica em {@code target/}, fora do versionamento.
     */
    static List<Path> renderizarPaginas(byte[] pdf, String nome) throws IOException {
        Path pasta = Path.of("target", "pdf-inspecao", nome);
        Files.createDirectories(pasta);
        try (var antigos = Files.list(pasta)) {
            for (Path antigo : antigos.toList()) Files.delete(antigo);
        }
        List<Path> arquivos = new ArrayList<>();
        try (PDDocument document = Loader.loadPDF(pdf)) {
            PDFRenderer renderer = new PDFRenderer(document);
            for (int p = 0; p < document.getNumberOfPages(); p++) {
                Path arquivo = pasta.resolve("pagina-" + (p + 1) + ".png");
                ImageIO.write(renderer.renderImageWithDPI(p, 72), "png", arquivo.toFile());
                arquivos.add(arquivo);
            }
        }
        Files.write(pasta.resolve("relatorio.pdf"), pdf);
        return arquivos;
    }
}

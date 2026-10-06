package br.com.vistoriapredial.config.demo;

import br.com.vistoriapredial.storage.StorageService;
import br.com.vistoriapredial.usuario.domain.PerfilEnum;
import br.com.vistoriapredial.usuario.domain.Usuario;
import br.com.vistoriapredial.usuario.persistence.UsuarioRepository;
import br.com.vistoriapredial.vistoria.application.VistoriaService;
import br.com.vistoriapredial.vistoria.application.analysis.AnaliseVistoria;
import br.com.vistoriapredial.vistoria.application.analysis.AnaliseVistoriaDocumentFactory;
import br.com.vistoriapredial.vistoria.application.command.AmbienteRoteiroCommand;
import br.com.vistoriapredial.vistoria.application.command.CriarVistoriaCommand;
import br.com.vistoriapredial.vistoria.domain.AmbienteVistoria;
import br.com.vistoriapredial.vistoria.domain.CategoriaEvidencia;
import br.com.vistoriapredial.vistoria.domain.ImagemVistoria;
import br.com.vistoriapredial.vistoria.domain.TipoAmbiente;
import br.com.vistoriapredial.vistoria.domain.TipoImovel;
import br.com.vistoriapredial.vistoria.domain.Vistoria;
import br.com.vistoriapredial.vistoria.persistence.VistoriaRepository;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.core.io.ClassPathResource;
import org.springframework.data.domain.PageRequest;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.time.Clock;
import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

/**
 * Garante, no boot, uma conta demo com acesso idêntico a qualquer cliente
 * normal (mesmo {@link PerfilEnum#ROLE_CLIENTE}, sem privilégio especial) e
 * uma vistoria de exemplo já com progresso — só pra não cair numa tela vazia
 * durante o pitch. Idempotente: não duplica a cada restart.
 *
 * <p>Só roda com {@code app.demo.mode=true} (desligado por padrão). Ver
 * {@code docs/architecture/modo-demo.md}.</p>
 */
@Component
@ConditionalOnProperty(name = "app.demo.mode", havingValue = "true")
public class DemoDataSeeder implements ApplicationRunner {

    private static final Logger LOGGER = LoggerFactory.getLogger(DemoDataSeeder.class);

    public static final String DEMO_EMAIL = "demo@vistoria.app";

    private static final String DEMO_NOME = "Conta demo";
    private static final String DEMO_ENDERECO = "Apto 704 · Ed. Alvorada";
    private static final String DEMO_IMAGEM_RESOURCE = "demo/placeholder-ambiente.jpg";

    private final UsuarioRepository usuarioRepository;
    private final VistoriaRepository vistoriaRepository;
    private final VistoriaService vistoriaService;
    private final StorageService storageService;
    private final PasswordEncoder passwordEncoder;
    private final Clock clock;
    private final ObjectMapper objectMapper;
    private final String demoSenha;

    public DemoDataSeeder(
            UsuarioRepository usuarioRepository,
            VistoriaRepository vistoriaRepository,
            VistoriaService vistoriaService,
            StorageService storageService,
            PasswordEncoder passwordEncoder,
            Clock clock,
            ObjectMapper objectMapper,
            @Value("${app.demo.password:VistoriaDemo#2026}") String demoSenha) {
        this.usuarioRepository = usuarioRepository;
        this.vistoriaRepository = vistoriaRepository;
        this.vistoriaService = vistoriaService;
        this.storageService = storageService;
        this.passwordEncoder = passwordEncoder;
        this.clock = clock;
        this.objectMapper = objectMapper;
        this.demoSenha = demoSenha;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        Usuario demo = usuarioRepository.findByEmail(DEMO_EMAIL)
                .orElseGet(this::criarUsuarioDemo);

        boolean jaTemVistoria = vistoriaRepository
                .findByCliente(demo, PageRequest.of(0, 1))
                .hasContent();
        if (!jaTemVistoria) {
            criarVistoriaDemo(demo);
        }

        LOGGER.info("Modo demo ativo: conta {} pronta ({} vistoria de exemplo).",
                DEMO_EMAIL, jaTemVistoria ? "já tinha" : "criou");
    }

    private Usuario criarUsuarioDemo() {
        Usuario usuario = new Usuario(
                DEMO_NOME,
                DEMO_EMAIL,
                passwordEncoder.encode(demoSenha),
                PerfilEnum.ROLE_CLIENTE,
                null);
        return usuarioRepository.save(usuario);
    }

    private void criarVistoriaDemo(Usuario demo) {
        CriarVistoriaCommand command = new CriarVistoriaCommand(
                DEMO_ENDERECO,
                TipoImovel.APARTAMENTO,
                List.of(
                        new AmbienteRoteiroCommand(null, TipoAmbiente.SALA, "Sala"),
                        new AmbienteRoteiroCommand(null, TipoAmbiente.COZINHA, "Cozinha"),
                        new AmbienteRoteiroCommand(null, TipoAmbiente.BANHEIRO, "Banheiro"),
                        new AmbienteRoteiroCommand(null, TipoAmbiente.QUARTO, "Quarto")));

        Vistoria vistoria = vistoriaService.criarVistoria(demo, command);

        // Só os 2 primeiros ambientes já fotografados: mostra progresso real
        // na home (2 de 4) em vez de uma vistoria 100% vazia, sem já revelar
        // o checklist pronto — a análise em si acontece ao vivo, no pitch.
        vistoria.getAmbientes().stream()
                .limit(2)
                .forEach(ambiente -> adicionarFotoDemo(vistoria, ambiente));

        vistoriaRepository.saveAndFlush(vistoria);
    }

    private void adicionarFotoDemo(Vistoria vistoria, AmbienteVistoria ambiente) {
        MultipartFile arquivo = carregarImagemDemo();
        String fileName = vistoria.getId() + "_" + UUID.randomUUID() + ".jpg";
        String storedPath = storageService.store(arquivo, fileName);
        ImagemVistoria imagem = new ImagemVistoria(
                vistoria,
                ambiente,
                CategoriaEvidencia.VISAO_GERAL,
                storedPath,
                LocalDateTime.now(clock));
        // Essa foto é inserida direto (não passa por VistoriaService.uploadImagem),
        // então nenhum evento de análise é publicado pra ela — sem isso, ficaria
        // PENDENTE pra sempre e a tela mostraria "analisando" indefinidamente.
        // A análise de verdade acontece ao vivo no pitch; aqui só marcamos como
        // já concluída, sem achados, pra essa foto decorativa parecer pronta.
        imagem.registrarAnaliseIndividual(observacaoDemoJson(storedPath));
        vistoria.getImagens().add(imagem);
    }

    private String observacaoDemoJson(String storagePath) {
        try {
            return objectMapper.writeValueAsString(new AnaliseVistoriaDocumentFactory.ObservacaoImagem(
                    storagePath,
                    AnaliseVistoria.QualidadeEvidencia.SUFICIENTE,
                    "Cenário demonstrativo: evidência pré-carregada para a demonstração.",
                    List.of(),
                    null,
                    List.of()));
        } catch (IOException exception) {
            throw new UncheckedIOException(exception);
        }
    }

    private MultipartFile carregarImagemDemo() {
        try (InputStream in = new ClassPathResource(DEMO_IMAGEM_RESOURCE).getInputStream()) {
            return new ClasspathMultipartFile(in.readAllBytes());
        } catch (IOException exception) {
            throw new UncheckedIOException(
                    "Não foi possível carregar a imagem de exemplo do modo demo.", exception);
        }
    }

    /**
     * Implementação mínima de {@link MultipartFile} pra reaproveitar
     * {@link StorageService#store} com um recurso do classpath, sem
     * depender de {@code MockMultipartFile} (escopo de teste).
     */
    private static final class ClasspathMultipartFile implements MultipartFile {

        private final byte[] content;

        private ClasspathMultipartFile(byte[] content) {
            this.content = content;
        }

        @Override
        public String getName() {
            return "file";
        }

        @Override
        public String getOriginalFilename() {
            return "placeholder-ambiente.jpg";
        }

        @Override
        public String getContentType() {
            return "image/jpeg";
        }

        @Override
        public boolean isEmpty() {
            return content.length == 0;
        }

        @Override
        public long getSize() {
            return content.length;
        }

        @Override
        public byte[] getBytes() {
            return content;
        }

        @Override
        public InputStream getInputStream() {
            return new java.io.ByteArrayInputStream(content);
        }

        @Override
        public void transferTo(java.io.File dest) throws IOException {
            try (OutputStream out = Files.newOutputStream(dest.toPath())) {
                out.write(content);
            }
        }
    }
}

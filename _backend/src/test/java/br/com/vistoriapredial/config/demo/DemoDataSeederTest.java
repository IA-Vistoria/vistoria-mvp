package br.com.vistoriapredial.config.demo;

import br.com.vistoriapredial.storage.StorageService;
import br.com.vistoriapredial.usuario.domain.PerfilEnum;
import br.com.vistoriapredial.usuario.domain.Usuario;
import br.com.vistoriapredial.usuario.persistence.UsuarioRepository;
import br.com.vistoriapredial.vistoria.application.VistoriaService;
import br.com.vistoriapredial.vistoria.application.command.CriarVistoriaCommand;
import br.com.vistoriapredial.vistoria.domain.AmbienteVistoria;
import br.com.vistoriapredial.vistoria.domain.TipoAmbiente;
import br.com.vistoriapredial.vistoria.domain.TipoImovel;
import br.com.vistoriapredial.vistoria.domain.ImagemVistoria;
import br.com.vistoriapredial.vistoria.domain.StatusAnaliseImagem;
import br.com.vistoriapredial.vistoria.domain.Vistoria;
import br.com.vistoriapredial.vistoria.persistence.VistoriaRepository;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.MockitoAnnotations;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.Pageable;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.util.ReflectionTestUtils;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Optional;
import java.util.stream.IntStream;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class DemoDataSeederTest {

    @Mock
    private UsuarioRepository usuarioRepository;
    @Mock
    private VistoriaRepository vistoriaRepository;
    @Mock
    private VistoriaService vistoriaService;
    @Mock
    private StorageService storageService;
    @Mock
    private PasswordEncoder passwordEncoder;

    private DemoDataSeeder seeder;

    @BeforeEach
    void setUp() {
        MockitoAnnotations.openMocks(this);
        Clock clock = Clock.fixed(Instant.parse("2026-10-05T12:00:00Z"), ZoneOffset.UTC);
        seeder = new DemoDataSeeder(
                usuarioRepository, vistoriaRepository, vistoriaService, storageService,
                passwordEncoder, clock, new ObjectMapper(), "VistoriaDemo#2026");
    }

    @Test
    void deveCriarUsuarioEVistoriaDeExemploQuandoNaoExistem() throws Exception {
        when(usuarioRepository.findByEmail(DemoDataSeeder.DEMO_EMAIL)).thenReturn(Optional.empty());
        when(passwordEncoder.encode("VistoriaDemo#2026")).thenReturn("hash");
        Usuario demoSalvo = new Usuario("Conta demo", DemoDataSeeder.DEMO_EMAIL, "hash", PerfilEnum.ROLE_CLIENTE, null);
        ReflectionTestUtils.setField(demoSalvo, "id", 99L);
        when(usuarioRepository.save(any(Usuario.class))).thenReturn(demoSalvo);

        when(vistoriaRepository.findByCliente(eq(demoSalvo), any(Pageable.class)))
                .thenReturn(Page.empty());

        Vistoria vistoriaComRoteiro = comRoteiroDeQuatroAmbientes();
        when(vistoriaService.criarVistoria(eq(demoSalvo), any(CriarVistoriaCommand.class)))
                .thenReturn(vistoriaComRoteiro);

        when(storageService.store(any(), any())).thenReturn("uploads/fake.jpg");
        when(vistoriaRepository.saveAndFlush(any(Vistoria.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));

        seeder.run(null);

        verify(usuarioRepository).save(any(Usuario.class));

        ArgumentCaptor<CriarVistoriaCommand> commandCaptor = ArgumentCaptor.forClass(CriarVistoriaCommand.class);
        verify(vistoriaService).criarVistoria(eq(demoSalvo), commandCaptor.capture());
        assertThat(commandCaptor.getValue().endereco()).contains("Alvorada");
        assertThat(commandCaptor.getValue().tipoImovel()).isEqualTo(TipoImovel.APARTAMENTO);
        assertThat(commandCaptor.getValue().ambientes()).hasSize(4);

        verify(storageService, org.mockito.Mockito.times(2)).store(any(), any());
        assertThat(vistoriaComRoteiro.getImagens()).hasSize(2);
        // Essas fotos são inseridas direto (sem passar pelo upload normal, que
        // dispara o evento de análise) — sem marcar como já concluídas aqui,
        // ficariam PENDENTE pra sempre e a tela mostraria "analisando" sem fim.
        assertThat(vistoriaComRoteiro.getImagens())
                .extracting(ImagemVistoria::getStatusAnalise)
                .containsOnly(StatusAnaliseImagem.CONCLUIDA);
        assertThat(vistoriaComRoteiro.getImagens())
                .extracting(ImagemVistoria::getAnaliseJson)
                .allMatch(json -> json != null && !json.isBlank());
        verify(vistoriaRepository).saveAndFlush(vistoriaComRoteiro);
    }

    @Test
    void naoDeveDuplicarQuandoUsuarioDemoJaExisteComVistoria() {
        Usuario demoExistente = new Usuario("Conta demo", DemoDataSeeder.DEMO_EMAIL, "hash", PerfilEnum.ROLE_CLIENTE, null);
        ReflectionTestUtils.setField(demoExistente, "id", 99L);
        when(usuarioRepository.findByEmail(DemoDataSeeder.DEMO_EMAIL)).thenReturn(Optional.of(demoExistente));
        when(vistoriaRepository.findByCliente(eq(demoExistente), any(Pageable.class)))
                .thenReturn(new PageImpl<>(List.of(new Vistoria())));

        seeder.run(null);

        verify(usuarioRepository, never()).save(any());
        verify(vistoriaService, never()).criarVistoria(any(), any());
    }

    @Test
    void deveCriarVistoriaDeExemploSeUsuarioJaExisteMasAindaNaoTemNenhuma() {
        Usuario demoExistente = new Usuario("Conta demo", DemoDataSeeder.DEMO_EMAIL, "hash", PerfilEnum.ROLE_CLIENTE, null);
        ReflectionTestUtils.setField(demoExistente, "id", 99L);
        when(usuarioRepository.findByEmail(DemoDataSeeder.DEMO_EMAIL)).thenReturn(Optional.of(demoExistente));
        when(vistoriaRepository.findByCliente(eq(demoExistente), any(Pageable.class)))
                .thenReturn(Page.empty());
        when(vistoriaService.criarVistoria(eq(demoExistente), any(CriarVistoriaCommand.class)))
                .thenReturn(comRoteiroDeQuatroAmbientes());
        when(storageService.store(any(), any())).thenReturn("uploads/fake.jpg");
        when(vistoriaRepository.saveAndFlush(any(Vistoria.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));

        seeder.run(null);

        verify(usuarioRepository, never()).save(any());
        verify(vistoriaService).criarVistoria(eq(demoExistente), any(CriarVistoriaCommand.class));
    }

    private Vistoria comRoteiroDeQuatroAmbientes() {
        Vistoria vistoria = new Vistoria();
        ReflectionTestUtils.setField(vistoria, "id", 500L);
        List<AmbienteVistoria> ambientes = List.of(
                AmbienteVistoria.criar(TipoAmbiente.SALA, "Sala", 0),
                AmbienteVistoria.criar(TipoAmbiente.COZINHA, "Cozinha", 1),
                AmbienteVistoria.criar(TipoAmbiente.BANHEIRO, "Banheiro", 2),
                AmbienteVistoria.criar(TipoAmbiente.QUARTO, "Quarto", 3));
        vistoria.configurarRoteiro(TipoImovel.APARTAMENTO, ambientes);
        IntStream.range(0, ambientes.size())
                .forEach(index -> ReflectionTestUtils.setField(ambientes.get(index), "id", 10L + index));
        return vistoria;
    }
}

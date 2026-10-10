package br.com.vistoriapredial.usuario.application;

import br.com.vistoriapredial.config.security.JwtService;
import br.com.vistoriapredial.usuario.application.dto.LoginRequestDto;
import br.com.vistoriapredial.usuario.application.dto.RegisterRequestDto;
import br.com.vistoriapredial.usuario.application.dto.AuthResponseDto;
import br.com.vistoriapredial.usuario.application.exception.UsuarioConflictException;
import br.com.vistoriapredial.usuario.application.exception.InvalidGoogleTokenException;
import br.com.vistoriapredial.usuario.domain.PerfilEnum;
import br.com.vistoriapredial.usuario.domain.Usuario;
import br.com.vistoriapredial.usuario.persistence.UsuarioRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class UsuarioServiceTest {

    @Mock
    private UsuarioRepository usuarioRepository;

    @Mock
    private PasswordEncoder passwordEncoder;

    @Mock
    private JwtService jwtService;

    @Mock
    private GoogleTokenVerifier googleTokenVerifier;

    private UsuarioService usuarioService;

    @BeforeEach
    void setUp() {
        usuarioService = new UsuarioService(
                usuarioRepository,
                passwordEncoder,
                jwtService,
                googleTokenVerifier,
                new BuscaUsuarioPorEmail(usuarioRepository),
                false);
    }

    @Test
    @DisplayName("loginComGoogle cria usuário novo quando e-mail ainda não existe")
    void loginComGoogleCriaUsuarioNovo() {
        when(googleTokenVerifier.verificar("id-token-valido"))
                .thenReturn(new GoogleTokenVerifier.GoogleIdentity("novo@gmail.com", "Novo Usuário", true));
        when(usuarioRepository.findByEmail("novo@gmail.com")).thenReturn(Optional.empty());
        when(usuarioRepository.save(any())).thenAnswer(invocation -> invocation.getArgument(0));
        when(jwtService.generateToken(any(), any(), any())).thenReturn("token-google");

        AuthResponseDto response = usuarioService.loginComGoogle("id-token-valido");

        assertEquals("token-google", response.token());
        assertTrue(response.criadoAgora());
        verify(usuarioRepository).save(argThat(usuario ->
                usuario.getEmail().equals("novo@gmail.com")
                        && usuario.getSenha() == null
                        && usuario.getAuthProvider() == br.com.vistoriapredial.usuario.domain.AuthProviderEnum.GOOGLE));
    }

    @Test
    @DisplayName("loginComGoogle reaproveita conta existente sem criar outra")
    void loginComGoogleReaproveitaUsuarioExistente() {
        Usuario existente = Usuario.criarViaGoogle("Já Existe", "existe@gmail.com");
        when(googleTokenVerifier.verificar("id-token-valido"))
                .thenReturn(new GoogleTokenVerifier.GoogleIdentity("existe@gmail.com", "Já Existe", true));
        when(usuarioRepository.findByEmail("existe@gmail.com")).thenReturn(Optional.of(existente));
        when(jwtService.generateToken(any(), any(), any())).thenReturn("token-google");

        AuthResponseDto response = usuarioService.loginComGoogle("id-token-valido");

        assertFalse(response.criadoAgora());
        verify(usuarioRepository, never()).save(any());
    }

    @Test
    @DisplayName("Google com o mesmo e-mail assume a conta LOCAL, invalida a senha e revoga sessões")
    void loginComGoogleAssumeContaLocalComMesmoEmail() {
        Usuario local = new Usuario("Nome local", "local@example.test", "hash-local", PerfilEnum.ROLE_CLIENTE);
        when(googleTokenVerifier.verificar("id-token-valido"))
                .thenReturn(new GoogleTokenVerifier.GoogleIdentity("local@example.test", "Nome Google", true));
        when(usuarioRepository.findByEmail("local@example.test")).thenReturn(Optional.of(local));
        when(jwtService.generateToken(any(), any(), any(), any())).thenReturn("token-google");

        AuthResponseDto response = usuarioService.loginComGoogle("id-token-valido");

        assertEquals("token-google", response.token());
        assertFalse(response.criadoAgora());
        assertNull(local.getSenha());
        assertEquals(br.com.vistoriapredial.usuario.domain.AuthProviderEnum.GOOGLE, local.getAuthProvider());
        assertEquals(1L, local.getAuthVersion());
        assertEquals("Nome local", local.getNome());
        verify(jwtService).generateToken("local@example.test", null, "ROLE_CLIENTE", 1L);
        verify(usuarioRepository, never()).save(argThat(usuario -> usuario != local));
    }

    @Test
    @DisplayName("Google não assume conta LOCAL cujo e-mail difere só em maiúsculas")
    void loginComGoogleRecusaContaLocalQueDifereSoNaCaixa() {
        Usuario legado = new Usuario("Nome local", "Local@Example.test", "hash-local", PerfilEnum.ROLE_CLIENTE);
        when(googleTokenVerifier.verificar("id-token-valido"))
                .thenReturn(new GoogleTokenVerifier.GoogleIdentity("local@example.test", "Nome Google", true));
        when(usuarioRepository.findByEmail("local@example.test")).thenReturn(Optional.empty());
        when(usuarioRepository.findByEmailIgnoreCase("local@example.test")).thenReturn(java.util.List.of(legado));

        var conflict = assertThrows(UsuarioConflictException.class,
                () -> usuarioService.loginComGoogle("id-token-valido"));
        assertTrue(conflict.getMessage().contains("recupere o acesso"));
        assertEquals("hash-local", legado.getSenha());
        assertEquals(br.com.vistoriapredial.usuario.domain.AuthProviderEnum.LOCAL, legado.getAuthProvider());
        assertEquals(0L, legado.getAuthVersion());
        verify(usuarioRepository, never()).save(any());
        verifyNoInteractions(jwtService, passwordEncoder);
    }

    @Test
    @DisplayName("Google recusa quando contas antigas equivalentes incluem conta com senha")
    void loginComGoogleRecusaEquivalentesAmbiguosComContaLocal() {
        when(googleTokenVerifier.verificar("id-token-valido"))
                .thenReturn(new GoogleTokenVerifier.GoogleIdentity("a@x.com", "Nome Google", true));
        when(usuarioRepository.findByEmail("a@x.com")).thenReturn(Optional.empty());
        when(usuarioRepository.findByEmailIgnoreCase("a@x.com")).thenReturn(java.util.List.of(
                Usuario.criarViaGoogle("Google antigo", "A@x.com"),
                new Usuario("Local antigo", "a@X.com", "hash", PerfilEnum.ROLE_CLIENTE)));

        assertThrows(UsuarioConflictException.class, () -> usuarioService.loginComGoogle("id-token-valido"));
        verify(usuarioRepository, never()).save(any());
        verifyNoInteractions(jwtService);
    }

    @Test
    @DisplayName("loginComGoogle rejeita e-mail não verificado pelo Google")
    void loginComGoogleRejeitaEmailNaoVerificado() {
        when(googleTokenVerifier.verificar("id-token-nao-verificado"))
                .thenReturn(new GoogleTokenVerifier.GoogleIdentity("suspeito@gmail.com", "Suspeito", false));

        assertThrows(InvalidGoogleTokenException.class,
                () -> usuarioService.loginComGoogle("id-token-nao-verificado"));
        verify(usuarioRepository, never()).save(any());
    }

    @Test
    @DisplayName("Cadastro cria uma conta cliente")
    void cadastroCriaCliente() {
        RegisterRequestDto request = new RegisterRequestDto(
                "Nome", "email@ex.com", "123");
        
        when(usuarioRepository.findByEmailIgnoreCase(any())).thenReturn(java.util.List.of());
        when(passwordEncoder.encode(any())).thenReturn("encoded");
        
        Usuario mockSaved = new Usuario("Nome", "email@ex.com", "encoded", PerfilEnum.ROLE_CLIENTE);
        when(usuarioRepository.save(any())).thenReturn(mockSaved);
        when(jwtService.generateToken(any(), any(), any())).thenReturn("token");

        AuthResponseDto response = usuarioService.register(request);

        assertNotNull(response);
        assertEquals("ROLE_CLIENTE", response.perfil());
        verify(usuarioRepository).save(argThat(usuario -> usuario.getPerfil() == PerfilEnum.ROLE_CLIENTE));
    }

    @Test
    @DisplayName("Email duplicado lança UsuarioConflictException")
    void emailDuplicadoLancaConflito() {
        RegisterRequestDto request = new RegisterRequestDto(
                "Nome", "email@ex.com", "123");
        
        when(usuarioRepository.findByEmailIgnoreCase(any())).thenReturn(java.util.List.of(mock(Usuario.class)));

        assertThrows(UsuarioConflictException.class, () -> usuarioService.register(request));
    }

    @Test
    @DisplayName("loginDemo gera token pra conta demo quando o modo demo está ativo")
    void loginDemoGeraTokenQuandoModoAtivo() {
        UsuarioService comDemoAtivo = new UsuarioService(
                usuarioRepository, passwordEncoder, jwtService, googleTokenVerifier, new BuscaUsuarioPorEmail(usuarioRepository), true);
        Usuario demo = new Usuario(
                "Conta demo", "demo@vistoria.app", "hash", PerfilEnum.ROLE_CLIENTE);
        when(usuarioRepository.findByEmail("demo@vistoria.app")).thenReturn(Optional.of(demo));
        when(jwtService.generateToken(any(), any(), any())).thenReturn("token-demo");

        AuthResponseDto response = comDemoAtivo.loginDemo();

        assertEquals("token-demo", response.token());
        assertEquals("ROLE_CLIENTE", response.perfil());
    }

    @Test
    @DisplayName("loginDemo recusa quando o modo demo está desativado")
    void loginDemoRecusaQuandoModoDesativado() {
        assertThrows(
                org.springframework.security.authentication.BadCredentialsException.class,
                () -> usuarioService.loginDemo());
        verify(usuarioRepository, never()).findByEmail(any());
    }

    @Test
    @DisplayName("login local recusa conta criada via Google (sem senha) em vez de estourar erro")
    void loginLocalRecusaContaCriadaViaGoogle() {
        PasswordEncoder encoderReal = new org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder();
        UsuarioService comEncoderReal = new UsuarioService(
                usuarioRepository, encoderReal, jwtService, googleTokenVerifier, new BuscaUsuarioPorEmail(usuarioRepository), false);
        Usuario contaGoogle = Usuario.criarViaGoogle("Via Google", "viagoogle@gmail.com");
        when(usuarioRepository.findByEmail("viagoogle@gmail.com")).thenReturn(Optional.of(contaGoogle));

        LoginRequestDto request = new LoginRequestDto("viagoogle@gmail.com", "qualquer-senha");

        assertThrows(
                org.springframework.security.authentication.BadCredentialsException.class,
                () -> comEncoderReal.login(request));
        verify(jwtService, never()).generateToken(any(), any(), any());
    }

    @Test
    @DisplayName("loginDemo recusa quando a conta demo ainda não foi criada")
    void loginDemoRecusaQuandoContaNaoExiste() {
        UsuarioService comDemoAtivo = new UsuarioService(
                usuarioRepository, passwordEncoder, jwtService, googleTokenVerifier, new BuscaUsuarioPorEmail(usuarioRepository), true);
        when(usuarioRepository.findByEmail("demo@vistoria.app")).thenReturn(Optional.empty());

        assertThrows(
                org.springframework.security.authentication.BadCredentialsException.class,
                comDemoAtivo::loginDemo);
    }
    @ParameterizedTest
    @ValueSource(strings = {"demo@vistoria.app", "DEMO@VISTORIA.APP", " demo@vistoria.app "})
    void cadastroNaoCriaContaNemJwtParaEnderecoReservado(String email) {
        lenient().when(passwordEncoder.encode(any())).thenReturn("hash-fixture");
        lenient().when(usuarioRepository.save(any())).thenAnswer(i -> i.getArgument(0));
        assertThrows(UsuarioConflictException.class,
                () -> usuarioService.register(new RegisterRequestDto("Conta", email, "SenhaTeste123!")));
        verifyNoInteractions(passwordEncoder, jwtService);
        verify(usuarioRepository, never()).save(any());
    }
    @Test
    void modoAtivoTambemReservaEnderecoDoCadastroPublico() {
        var service = new UsuarioService(usuarioRepository, passwordEncoder, jwtService, googleTokenVerifier, new BuscaUsuarioPorEmail(usuarioRepository), true);
        lenient().when(passwordEncoder.encode(any())).thenReturn("hash-fixture");
        lenient().when(usuarioRepository.save(any())).thenAnswer(i -> i.getArgument(0));
        assertThrows(UsuarioConflictException.class,
                () -> service.register(new RegisterRequestDto("Conta", "DEMO@VISTORIA.APP", "SenhaTeste123!")));
        verifyNoInteractions(passwordEncoder, jwtService);
        verify(usuarioRepository, never()).save(any());
    }
}

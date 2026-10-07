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
                "convite-seguro",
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
    @DisplayName("loginComGoogle rejeita e-mail não verificado pelo Google")
    void loginComGoogleRejeitaEmailNaoVerificado() {
        when(googleTokenVerifier.verificar("id-token-nao-verificado"))
                .thenReturn(new GoogleTokenVerifier.GoogleIdentity("suspeito@gmail.com", "Suspeito", false));

        assertThrows(InvalidGoogleTokenException.class,
                () -> usuarioService.loginComGoogle("id-token-nao-verificado"));
        verify(usuarioRepository, never()).save(any());
    }

    @Test
    @DisplayName("ROLE_CLIENTE anula o CREA")
    void clienteAnulaCrea() {
        RegisterRequestDto request = new RegisterRequestDto(
                "Nome", "email@ex.com", "123", PerfilEnum.ROLE_CLIENTE, "CREA123", null);
        
        when(usuarioRepository.findByEmail(any())).thenReturn(Optional.empty());
        when(passwordEncoder.encode(any())).thenReturn("encoded");
        
        Usuario mockSaved = new Usuario("Nome", "email@ex.com", "encoded", PerfilEnum.ROLE_CLIENTE, null);
        when(usuarioRepository.save(any())).thenReturn(mockSaved);
        when(jwtService.generateToken(any(), any(), any())).thenReturn("token");

        AuthResponseDto response = usuarioService.register(request);

        assertNotNull(response);
        verify(usuarioRepository).save(argThat(usuario -> usuario.getCrea() == null));
    }

    @Test
    @DisplayName("ROLE_ENGENHEIRO sem CREA lança erro")
    void engenheiroSemCreaLancaErro() {
        RegisterRequestDto request = new RegisterRequestDto(
                "Nome", "email@ex.com", "123", PerfilEnum.ROLE_ENGENHEIRO, null, "convite-seguro");
        
        when(usuarioRepository.findByEmail(any())).thenReturn(Optional.empty());

        IllegalArgumentException ex = assertThrows(IllegalArgumentException.class, () -> usuarioService.register(request));
        assertEquals("Engenheiro deve informar o CREA", ex.getMessage());
    }

    @Test
    @DisplayName("Email duplicado lança UsuarioConflictException")
    void emailDuplicadoLancaConflito() {
        RegisterRequestDto request = new RegisterRequestDto(
                "Nome", "email@ex.com", "123", PerfilEnum.ROLE_CLIENTE, null, null);
        
        when(usuarioRepository.findByEmail(any())).thenReturn(Optional.of(mock(Usuario.class)));

        assertThrows(UsuarioConflictException.class, () -> usuarioService.register(request));
    }

    @Test
    @DisplayName("ROLE_ENGENHEIRO exige código de convite válido")
    void engenheiroExigeCodigoDeConviteValido() {
        RegisterRequestDto request = new RegisterRequestDto(
                "Nome", "email@ex.com", "123456", PerfilEnum.ROLE_ENGENHEIRO,
                "CREA123", "codigo-invalido");

        when(usuarioRepository.findByEmail(any())).thenReturn(Optional.empty());

        assertThrows(
                br.com.vistoriapredial.usuario.application.exception.EngineerRegistrationDeniedException.class,
                () -> usuarioService.register(request));
        verify(usuarioRepository, never()).save(any());
    }

    @Test
    @DisplayName("ROLE_ENGENHEIRO aceita convite configurado")
    void engenheiroAceitaConviteConfigurado() {
        RegisterRequestDto request = new RegisterRequestDto(
                "Nome", "email@ex.com", "123456", PerfilEnum.ROLE_ENGENHEIRO,
                "CREA123", "convite-seguro");
        when(usuarioRepository.findByEmail(any())).thenReturn(Optional.empty());
        when(passwordEncoder.encode(any())).thenReturn("encoded");
        Usuario saved = new Usuario(
                "Nome", "email@ex.com", "encoded", PerfilEnum.ROLE_ENGENHEIRO, "CREA123");
        when(usuarioRepository.save(any())).thenReturn(saved);
        when(jwtService.generateToken(any(), any(), any())).thenReturn("token");

        assertNotNull(usuarioService.register(request));
        verify(usuarioRepository).save(any());
    }

    @Test
    @DisplayName("loginDemo gera token pra conta demo quando o modo demo está ativo")
    void loginDemoGeraTokenQuandoModoAtivo() {
        UsuarioService comDemoAtivo = new UsuarioService(
                usuarioRepository, passwordEncoder, jwtService, googleTokenVerifier, "convite-seguro", true);
        Usuario demo = new Usuario(
                "Conta demo", "demo@vistoria.app", "hash", PerfilEnum.ROLE_CLIENTE, null);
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
                usuarioRepository, encoderReal, jwtService, googleTokenVerifier, "convite-seguro", false);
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
                usuarioRepository, passwordEncoder, jwtService, googleTokenVerifier, "convite-seguro", true);
        when(usuarioRepository.findByEmail("demo@vistoria.app")).thenReturn(Optional.empty());

        assertThrows(
                org.springframework.security.authentication.BadCredentialsException.class,
                comDemoAtivo::loginDemo);
    }
}

package br.com.vistoriapredial.usuario.application;

import br.com.vistoriapredial.config.demo.DemoDataSeeder;
import br.com.vistoriapredial.config.security.JwtService;
import br.com.vistoriapredial.usuario.application.dto.AuthResponseDto;
import br.com.vistoriapredial.usuario.application.dto.LoginRequestDto;
import br.com.vistoriapredial.usuario.application.dto.RegisterRequestDto;
import br.com.vistoriapredial.usuario.application.exception.UsuarioConflictException;
import br.com.vistoriapredial.usuario.application.exception.InvalidGoogleTokenException;
import br.com.vistoriapredial.usuario.domain.PerfilEnum;
import br.com.vistoriapredial.usuario.domain.AuthProviderEnum;
import br.com.vistoriapredial.usuario.domain.Usuario;
import br.com.vistoriapredial.usuario.persistence.UsuarioRepository;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class UsuarioService {

    private final UsuarioRepository usuarioRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final GoogleTokenVerifier googleTokenVerifier;
    private final BuscaUsuarioPorEmail buscaPorEmail;
    private final boolean demoModeEnabled;

    public UsuarioService(
            UsuarioRepository usuarioRepository,
            PasswordEncoder passwordEncoder,
            JwtService jwtService,
            GoogleTokenVerifier googleTokenVerifier,
            BuscaUsuarioPorEmail buscaPorEmail,
            @Value("${app.demo.mode:false}") boolean demoModeEnabled) {
        this.usuarioRepository = usuarioRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
        this.googleTokenVerifier = googleTokenVerifier;
        this.buscaPorEmail = buscaPorEmail;
        this.demoModeEnabled = demoModeEnabled;
    }

    @Transactional
    public AuthResponseDto register(RegisterRequestDto request) {
        if (request.email() != null && DemoDataSeeder.DEMO_EMAIL.equalsIgnoreCase(request.email().trim())) {
            throw new UsuarioConflictException("Endereço reservado para a conta demo.");
        }
        String email = BuscaUsuarioPorEmail.normalizar(request.email());
        if (!buscaPorEmail.equivalentes(email).isEmpty()) {
            throw new UsuarioConflictException("Email já cadastrado");
        }

        Usuario usuario = new Usuario(
                request.nome(),
                email,
                passwordEncoder.encode(request.senha()),
                PerfilEnum.ROLE_CLIENTE
        );

        usuario = usuarioRepository.save(usuario);

        String token = generateAuthToken(usuario);

        return new AuthResponseDto(token, usuario.getId(), usuario.getNome(), usuario.getPerfil().name());
    }

    @Transactional(readOnly = true)
    public AuthResponseDto login(LoginRequestDto request) {
        if (!demoModeEnabled && request.email() != null
                && DemoDataSeeder.DEMO_EMAIL.equalsIgnoreCase(request.email().trim())) {
            throw new BadCredentialsException("Credenciais inválidas");
        }
        Usuario usuario = buscaPorEmail.buscar(request.email())
                .orElseThrow(() -> new BadCredentialsException("Credenciais inválidas"));

        if (!passwordEncoder.matches(request.senha(), usuario.getSenha())) {
            throw new BadCredentialsException("Credenciais inválidas");
        }

        String token = generateAuthToken(usuario);

        return new AuthResponseDto(token, usuario.getId(), usuario.getNome(), usuario.getPerfil().name());
    }

    /**
     * Login/registro via Google: o id_token já chega validado pela porta
     * GoogleTokenVerifier. Cria a conta na primeira vez (perfil cliente,
     * sem senha local) e reaproveita somente contas GOOGLE nas seguintes.
     * Email de conta LOCAL não associa providers automaticamente. O response sinaliza
     * a criação pra o front levar a conta nova pro onboarding, igual um
     * cadastro comum.
     */
    @Transactional
    public AuthResponseDto loginComGoogle(String idToken) {
        GoogleTokenVerifier.GoogleIdentity identidade = googleTokenVerifier.verificar(idToken);

        if (!identidade.emailVerificado()) {
            throw new InvalidGoogleTokenException("E-mail do Google não verificado");
        }

        var existente = buscaPorEmail.buscar(identidade.email());
        // Sem conta única, qualquer conta com senha entre os equivalentes também bloqueia.
        boolean contaComSenha = existente
                .map(conta -> conta.getAuthProvider() != AuthProviderEnum.GOOGLE)
                .orElseGet(() -> buscaPorEmail.equivalentes(identidade.email()).stream()
                        .anyMatch(conta -> conta.getAuthProvider() != AuthProviderEnum.GOOGLE));
        if (contaComSenha) {
            throw new UsuarioConflictException(
                    "E-mail já cadastrado com senha. Entre com sua senha ou recupere o acesso.");
        }
        boolean criadoAgora = existente.isEmpty();
        Usuario usuario = existente.orElseGet(() -> usuarioRepository.save(Usuario.criarViaGoogle(
                identidade.nome(), BuscaUsuarioPorEmail.normalizar(identidade.email()))));

        String token = generateAuthToken(usuario);

        return new AuthResponseDto(token, "Bearer", usuario.getId(), usuario.getNome(), usuario.getPerfil().name(), criadoAgora);
    }

    @Transactional(readOnly = true)
    public AuthResponseDto loginDemo() {
        if (!demoModeEnabled) {
            throw new BadCredentialsException("Modo demo desativado.");
        }
        Usuario usuario = usuarioRepository.findByEmail(DemoDataSeeder.DEMO_EMAIL)
                .orElseThrow(() -> new BadCredentialsException("Conta demo ainda não disponível."));

        String token = generateAuthToken(usuario);

        return new AuthResponseDto(token, usuario.getId(), usuario.getNome(), usuario.getPerfil().name());
    }

    private String generateAuthToken(Usuario usuario) {
        if (usuario.getAuthVersion() == 0L) {
            return jwtService.generateToken(usuario.getEmail(), usuario.getId(), usuario.getPerfil().name());
        }
        return jwtService.generateToken(usuario.getEmail(), usuario.getId(), usuario.getPerfil().name(), usuario.getAuthVersion());
    }
}

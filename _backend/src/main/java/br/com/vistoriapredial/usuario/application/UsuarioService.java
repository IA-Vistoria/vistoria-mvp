package br.com.vistoriapredial.usuario.application;

import br.com.vistoriapredial.config.demo.DemoDataSeeder;
import br.com.vistoriapredial.config.security.JwtService;
import br.com.vistoriapredial.usuario.application.dto.AuthResponseDto;
import br.com.vistoriapredial.usuario.application.dto.LoginRequestDto;
import br.com.vistoriapredial.usuario.application.dto.RegisterRequestDto;
import br.com.vistoriapredial.usuario.application.exception.UsuarioConflictException;
import br.com.vistoriapredial.usuario.application.exception.EngineerRegistrationDeniedException;
import br.com.vistoriapredial.usuario.application.exception.InvalidGoogleTokenException;
import br.com.vistoriapredial.usuario.domain.PerfilEnum;
import br.com.vistoriapredial.usuario.domain.Usuario;
import br.com.vistoriapredial.usuario.persistence.UsuarioRepository;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;

@Service
public class UsuarioService {

    private final UsuarioRepository usuarioRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final GoogleTokenVerifier googleTokenVerifier;
    private final String engineerRegistrationCode;
    private final boolean demoModeEnabled;

    public UsuarioService(
            UsuarioRepository usuarioRepository,
            PasswordEncoder passwordEncoder,
            JwtService jwtService,
            GoogleTokenVerifier googleTokenVerifier,
            @Value("${app.engineer-registration-code:}") String engineerRegistrationCode,
            @Value("${app.demo.mode:false}") boolean demoModeEnabled) {
        this.usuarioRepository = usuarioRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
        this.googleTokenVerifier = googleTokenVerifier;
        this.engineerRegistrationCode = engineerRegistrationCode;
        this.demoModeEnabled = demoModeEnabled;
    }

    @Transactional
    public AuthResponseDto register(RegisterRequestDto request) {
        if (usuarioRepository.findByEmail(request.email()).isPresent()) {
            throw new UsuarioConflictException("Email já cadastrado");
        }

        String crea = request.crea();
        if (request.perfil() == PerfilEnum.ROLE_CLIENTE) {
            crea = null;
        } else if (request.perfil() == PerfilEnum.ROLE_ENGENHEIRO) {
            if (crea == null || crea.isBlank()) {
                throw new IllegalArgumentException("Engenheiro deve informar o CREA");
            }
            if (!codigoConviteValido(request.codigoConvite())) {
                throw new EngineerRegistrationDeniedException();
            }
        }

        Usuario usuario = new Usuario(
                request.nome(),
                request.email(),
                passwordEncoder.encode(request.senha()),
                request.perfil(),
                crea
        );

        usuario = usuarioRepository.save(usuario);

        String token = generateAuthToken(usuario);

        return new AuthResponseDto(token, usuario.getId(), usuario.getNome(), usuario.getPerfil().name());
    }

    @Transactional(readOnly = true)
    public AuthResponseDto login(LoginRequestDto request) {
        Usuario usuario = usuarioRepository.findByEmail(request.email())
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
     * sem senha local) e reaproveita nas seguintes. O response sinaliza
     * a criação pra o front levar a conta nova pro onboarding, igual um
     * cadastro comum.
     */
    @Transactional
    public AuthResponseDto loginComGoogle(String idToken) {
        GoogleTokenVerifier.GoogleIdentity identidade = googleTokenVerifier.verificar(idToken);

        if (!identidade.emailVerificado()) {
            throw new InvalidGoogleTokenException("E-mail do Google não verificado");
        }

        var existente = usuarioRepository.findByEmail(identidade.email());
        boolean criadoAgora = existente.isEmpty();
        Usuario usuario = existente.orElseGet(() -> usuarioRepository.save(
                Usuario.criarViaGoogle(identidade.nome(), identidade.email())));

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

    private boolean codigoConviteValido(String codigoInformado) {
        if (engineerRegistrationCode == null || engineerRegistrationCode.isBlank()
                || codigoInformado == null || codigoInformado.isBlank()) {
            return false;
        }
        return MessageDigest.isEqual(
                engineerRegistrationCode.getBytes(StandardCharsets.UTF_8),
                codigoInformado.getBytes(StandardCharsets.UTF_8));
    }

    private String generateAuthToken(Usuario usuario) {
        if (usuario.getAuthVersion() == 0L) {
            return jwtService.generateToken(usuario.getEmail(), usuario.getId(), usuario.getPerfil().name());
        }
        return jwtService.generateToken(usuario.getEmail(), usuario.getId(), usuario.getPerfil().name(), usuario.getAuthVersion());
    }
}

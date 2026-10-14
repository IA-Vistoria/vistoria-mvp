package br.com.vistoriapredial.usuario.application;

import br.com.vistoriapredial.config.demo.DemoDataSeeder;
import br.com.vistoriapredial.config.security.JwtService;
import br.com.vistoriapredial.storage.StorageService;
import br.com.vistoriapredial.usuario.application.dto.AuthResponseDto;
import br.com.vistoriapredial.usuario.application.dto.LoginRequestDto;
import br.com.vistoriapredial.usuario.application.dto.RegisterRequestDto;
import br.com.vistoriapredial.usuario.application.exception.UsuarioConflictException;
import br.com.vistoriapredial.usuario.application.exception.InvalidGoogleTokenException;
import br.com.vistoriapredial.usuario.application.exception.PasswordNotApplicableException;
import br.com.vistoriapredial.usuario.application.exception.TrocaSenhaInvalidaException;
import br.com.vistoriapredial.usuario.domain.PerfilEnum;
import br.com.vistoriapredial.usuario.domain.AuthProviderEnum;
import br.com.vistoriapredial.usuario.domain.Usuario;
import br.com.vistoriapredial.usuario.persistence.PasswordResetTokenRepository;
import br.com.vistoriapredial.usuario.persistence.UsuarioLegadoRepository;
import br.com.vistoriapredial.usuario.persistence.UsuarioRepository;
import br.com.vistoriapredial.usuario.web.dto.ExcluirContaRequestDto;
import br.com.vistoriapredial.usuario.web.dto.TrocarSenhaRequestDto;
import br.com.vistoriapredial.vistoria.application.exception.AnaliseEmAndamentoException;
import br.com.vistoriapredial.vistoria.domain.ImagemVistoria;
import br.com.vistoriapredial.vistoria.domain.Vistoria;
import br.com.vistoriapredial.vistoria.domain.VistoriaStatus;
import br.com.vistoriapredial.vistoria.persistence.VistoriaLegadoRepository;
import br.com.vistoriapredial.vistoria.persistence.VistoriaRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

@Service
public class UsuarioService {

    private static final Logger LOGGER = LoggerFactory.getLogger(UsuarioService.class);

    private final UsuarioRepository usuarioRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final GoogleTokenVerifier googleTokenVerifier;
    private final BuscaUsuarioPorEmail buscaPorEmail;
    private final boolean demoModeEnabled;

    private final VistoriaRepository vistoriaRepository;
    private final VistoriaLegadoRepository vistoriaLegadoRepository;
    private final UsuarioLegadoRepository usuarioLegadoRepository;
    private final PasswordResetTokenRepository passwordResetTokenRepository;
    private final StorageService storageService;
    @Autowired(required = false)
    private br.com.vistoriapredial.vistoria.persistence.ComplementoFotograficoRepository complementoRepository;

    @Autowired
    public UsuarioService(
            UsuarioRepository usuarioRepository,
            PasswordEncoder passwordEncoder,
            JwtService jwtService,
            GoogleTokenVerifier googleTokenVerifier,
            BuscaUsuarioPorEmail buscaPorEmail,
            @Value("${app.demo.mode:false}") boolean demoModeEnabled,
            VistoriaRepository vistoriaRepository,
            VistoriaLegadoRepository vistoriaLegadoRepository,
            UsuarioLegadoRepository usuarioLegadoRepository,
            PasswordResetTokenRepository passwordResetTokenRepository,
            StorageService storageService) {
        this.usuarioRepository = usuarioRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
        this.googleTokenVerifier = googleTokenVerifier;
        this.buscaPorEmail = buscaPorEmail;
        this.demoModeEnabled = demoModeEnabled;
        this.vistoriaRepository = vistoriaRepository;
        this.vistoriaLegadoRepository = vistoriaLegadoRepository;
        this.usuarioLegadoRepository = usuarioLegadoRepository;
        this.passwordResetTokenRepository = passwordResetTokenRepository;
        this.storageService = storageService;
    }

    public UsuarioService(
            UsuarioRepository usuarioRepository,
            PasswordEncoder passwordEncoder,
            JwtService jwtService,
            GoogleTokenVerifier googleTokenVerifier,
            BuscaUsuarioPorEmail buscaPorEmail,
            boolean demoModeEnabled) {
        this(usuarioRepository, passwordEncoder, jwtService, googleTokenVerifier, buscaPorEmail, demoModeEnabled,
                null, null, null, null, null);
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

    @Transactional
    public AuthResponseDto loginComGoogle(String idToken) {
        GoogleTokenVerifier.GoogleIdentity identidade = googleTokenVerifier.verificar(idToken);

        if (!identidade.emailVerificado()) {
            throw new InvalidGoogleTokenException("E-mail do Google não verificado");
        }

        String email = BuscaUsuarioPorEmail.normalizar(identidade.email());
        if (DemoDataSeeder.DEMO_EMAIL.equals(email)) {
            throw new UsuarioConflictException("Endereço reservado para a conta demo.");
        }
        Optional<Usuario> mesmoEmail = usuarioRepository.findByEmail(email);
        if (mesmoEmail.isPresent()) {
            Usuario usuario = mesmoEmail.get();
            if (usuario.getAuthProvider() == AuthProviderEnum.LOCAL) {
                usuario.vincularGoogle();
            }
            return respostaGoogle(usuario, false);
        }
        List<Usuario> equivalentes = buscaPorEmail.equivalentes(email);
        if (equivalentes.stream().anyMatch(conta -> conta.getAuthProvider() != AuthProviderEnum.GOOGLE)) {
            throw new UsuarioConflictException(
                    "E-mail já cadastrado com senha. Entre com sua senha ou recupere o acesso.");
        }
        if (equivalentes.size() == 1) {
            return respostaGoogle(equivalentes.get(0), false);
        }
        return respostaGoogle(usuarioRepository.save(Usuario.criarViaGoogle(identidade.nome(), email)), true);
    }

    private AuthResponseDto respostaGoogle(Usuario usuario, boolean criadoAgora) {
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

    @Transactional
    public AuthResponseDto trocarSenha(Usuario usuario, TrocarSenhaRequestDto request) {
        if (usuario.getAuthProvider() == AuthProviderEnum.GOOGLE) {
            throw new PasswordNotApplicableException("Contas autenticadas pelo Google não utilizam senha.");
        }
        if (!passwordEncoder.matches(request.senhaAtual(), usuario.getSenha())) {
            throw new TrocaSenhaInvalidaException("Senha atual incorreta.", "#/senhaAtual");
        }
        if (passwordEncoder.matches(request.novaSenha(), usuario.getSenha())) {
            throw new TrocaSenhaInvalidaException("A nova senha deve ser diferente da atual.", "#/novaSenha");
        }

        usuario.resetarSenha(passwordEncoder.encode(request.novaSenha()));
        Usuario atualizado = usuarioRepository.save(usuario);

        String novoToken = generateAuthToken(atualizado);
        return new AuthResponseDto(
                novoToken,
                "Bearer",
                atualizado.getId(),
                atualizado.getNome(),
                atualizado.getPerfil().name(),
                false
        );
    }

    @Transactional
    public void excluirConta(Usuario usuario, ExcluirContaRequestDto request) {
        if (DemoDataSeeder.DEMO_EMAIL.equalsIgnoreCase(usuario.getEmail())) {
            throw new UsuarioConflictException("Conta demo não pode ser excluída.");
        }

        if (request == null || !"EXCLUIR".equals(request.confirmacao())) {
            throw new TrocaSenhaInvalidaException("Digite EXCLUIR para confirmar.", "#/confirmacao");
        }

        if (usuario.getAuthProvider() == AuthProviderEnum.LOCAL) {
            if (request.senhaAtual() == null || request.senhaAtual().isBlank()) {
                throw new TrocaSenhaInvalidaException("Senha atual é obrigatória.", "#/senhaAtual");
            }
            if (!passwordEncoder.matches(request.senhaAtual(), usuario.getSenha())) {
                throw new TrocaSenhaInvalidaException("Senha atual incorreta.", "#/senhaAtual");
            }
        }

        List<Vistoria> vistorias = vistoriaRepository != null
                ? vistoriaRepository.findAllByCliente(usuario)
                : List.of();

        for (Vistoria vistoria : vistorias) {
            if (vistoria.getStatus() == VistoriaStatus.AGUARDANDO_IA) {
                throw new AnaliseEmAndamentoException("Aguarde a análise terminar para excluir a conta.");
            }
        }

        List<String> arquivosParaExcluir = new ArrayList<>();
        for (Vistoria vistoria : vistorias) {
            if (vistoria.getImagens() != null) {
                for (ImagemVistoria img : vistoria.getImagens()) {
                    if (img.getUrl() != null && !img.getUrl().isBlank()) {
                        arquivosParaExcluir.add(img.getUrl());
                    }
                }
            }
            if (vistoria.getRelatorioPdfPath() != null && !vistoria.getRelatorioPdfPath().isBlank()) {
                arquivosParaExcluir.add(vistoria.getRelatorioPdfPath());
            }
            if (vistoriaLegadoRepository != null) {
                vistoriaLegadoRepository.excluirPorVistoriaId(vistoria.getId());
            }
        }

        if (usuarioLegadoRepository != null) {
            usuarioLegadoRepository.excluirPorUsuarioId(usuario.getId());
        }

        if (passwordResetTokenRepository != null) {
            passwordResetTokenRepository.deleteByUsuarioId(usuario.getId());
        }

        if (complementoRepository != null) {
            // FKs para as fotos: os esclarecimentos saem antes das vistorias e de suas imagens.
            for (Vistoria vistoria : vistorias) {
                complementoRepository.deleteAll(
                        complementoRepository.findByVistoriaIdOrderByDataCriacaoAscIdAsc(vistoria.getId()));
            }
            complementoRepository.flush();
        }
        if (vistoriaRepository != null) {
            vistoriaRepository.deleteAll(vistorias);
        }

        usuarioRepository.delete(usuario);

        if (storageService != null) {
            if (TransactionSynchronizationManager.isSynchronizationActive()) {
                TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                    @Override
                    public void afterCommit() {
                        for (String arquivo : arquivosParaExcluir) {
                            try {
                                storageService.delete(arquivo);
                            } catch (RuntimeException cleanupFailure) {
                                LOGGER.error("Falha ao apagar arquivo {} na exclusão da conta {}.", arquivo, usuario.getId(), cleanupFailure);
                            }
                        }
                    }
                });
            } else {
                for (String arquivo : arquivosParaExcluir) {
                    try {
                        storageService.delete(arquivo);
                    } catch (RuntimeException cleanupFailure) {
                        LOGGER.error("Falha ao apagar arquivo {} na exclusão da conta {}.", arquivo, usuario.getId(), cleanupFailure);
                    }
                }
            }
        }
    }

    private String generateAuthToken(Usuario usuario) {
        if (usuario.getAuthVersion() == 0L) {
            return jwtService.generateToken(usuario.getEmail(), usuario.getId(), usuario.getPerfil().name());
        }
        return jwtService.generateToken(usuario.getEmail(), usuario.getId(), usuario.getPerfil().name(), usuario.getAuthVersion());
    }
}

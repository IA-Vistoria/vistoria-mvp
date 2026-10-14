package br.com.vistoriapredial.shared.web.error;

import br.com.vistoriapredial.storage.StorageException;
import br.com.vistoriapredial.storage.StorageFileNotFoundException;
import br.com.vistoriapredial.vistoria.application.exception.InvalidEvidenceException;
import br.com.vistoriapredial.vistoria.application.exception.IncompleteInspectionException;
import br.com.vistoriapredial.vistoria.application.exception.EvidenceAccessDeniedException;
import br.com.vistoriapredial.vistoria.application.exception.EvidenceNotFoundException;
import br.com.vistoriapredial.vistoria.application.exception.StaleInspectionException;
import br.com.vistoriapredial.vistoria.application.exception.VistoriaAccessDeniedException;
import br.com.vistoriapredial.vistoria.application.exception.VistoriaNotFoundException;
import br.com.vistoriapredial.vistoria.application.exception.FindingNotFoundException;
import br.com.vistoriapredial.vistoria.application.exception.IncompleteReviewException;
import br.com.vistoriapredial.vistoria.application.exception.InvalidReviewException;
import br.com.vistoriapredial.vistoria.application.exception.AnaliseNaoReprocessavelException;
import br.com.vistoriapredial.vistoria.application.exception.AnaliseEmAndamentoException;
import br.com.vistoriapredial.vistoria.application.exception.AnalysisRetryLimitException;
import br.com.vistoriapredial.vistoria.application.exception.RelatorioNaoFormalizadoException;
import br.com.vistoriapredial.vistoria.application.exception.RelatorioFinalizadoException;
import br.com.vistoriapredial.vistoria.domain.RoteiroVistoriaConflitoException;
import br.com.vistoriapredial.vistoria.domain.RoteiroVistoriaInvalidoException;
import br.com.vistoriapredial.vistoria.application.exception.DataVistoriaInvalidaException;
import br.com.vistoriapredial.usuario.application.exception.UsuarioConflictException;
import jakarta.servlet.http.HttpServletRequest;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.TypeMismatchException;
import org.springframework.dao.DataIntegrityViolationException;
import org.hibernate.exception.ConstraintViolationException;
import java.util.regex.Pattern;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.MediaType;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.multipart.MaxUploadSizeExceededException;
import org.springframework.web.context.request.ServletWebRequest;
import org.springframework.web.context.request.WebRequest;
import org.springframework.web.servlet.mvc.method.annotation.ResponseEntityExceptionHandler;
import org.springframework.security.authentication.BadCredentialsException;
import br.com.vistoriapredial.usuario.application.exception.InvalidGoogleTokenException;
import br.com.vistoriapredial.usuario.application.exception.PasswordRecoveryUnavailableException;
import org.springframework.security.access.AccessDeniedException;

import java.net.URI;
import java.util.List;
import java.util.stream.Collectors;
import java.util.stream.Stream;

/**
 * Centraliza a tradução de exceções da aplicação e do Spring MVC para
 * respostas HTTP no formato Problem Details (RFC 9457).
 *
 * <p>Com esse tratamento global, Controllers e Services permanecem responsáveis
 * apenas pelo fluxo normal, sem poluição de blocos {@code try/catch}.</p>
 */
@RestControllerAdvice
public class GlobalExceptionHandler extends ResponseEntityExceptionHandler {

    // H2 informa o índice derivado; Oracle informa a constraint, possivelmente com schema.
    private static final Pattern EMAIL_CONSTRAINT = Pattern.compile(
            "(?i)^\"?(?:[a-z0-9_$]+\\.)?uk_tb_usuario_email(?:_index_[0-9]+)?(?:\"|\\s|$)");

    private static final Logger LOGGER = LoggerFactory.getLogger(GlobalExceptionHandler.class);

    @ExceptionHandler(UsuarioConflictException.class)
    public ResponseEntity<ProblemDetail> handleUsuarioConflict(
            UsuarioConflictException exception,
            HttpServletRequest request) {
        return createResponse(
                HttpStatus.CONFLICT,
                ProblemTypes.EMAIL_ALREADY_EXISTS,
                "E-mail já cadastrado",
                exception.getMessage(),
                URI.create(request.getRequestURI())
        );
    }

    /**
     * Trata erros de invariantes e validações do construtor de entidades.
     */
    @ExceptionHandler(IllegalArgumentException.class)
    public ResponseEntity<ProblemDetail> handleIllegalArgument(
            IllegalArgumentException exception,
            HttpServletRequest request) {
        return createResponse(
                HttpStatus.BAD_REQUEST,
                ProblemTypes.INVALID_DOMAIN_STATE,
                "Invariante de domínio violada",
                exception.getMessage(),
                URI.create(request.getRequestURI())
        );
    }

    /**
     * Trata falhas na camada de persistência de arquivos.
     */
    @ExceptionHandler(StorageException.class)
    public ResponseEntity<ProblemDetail> handleStorageException(
            StorageException exception,
            HttpServletRequest request) {
        if (exception.getCause() instanceof java.io.IOException) {
            LOGGER.error("Falha de I/O no armazenamento de evidência.", exception);
            return createResponse(
                    HttpStatus.INTERNAL_SERVER_ERROR,
                    ProblemTypes.STORAGE_ERROR,
                    "Erro de armazenamento",
                    "Não foi possível acessar o armazenamento da evidência.",
                    URI.create(request.getRequestURI()));
        }
        return createResponse(
                HttpStatus.BAD_REQUEST,
                ProblemTypes.STORAGE_ERROR,
                "Erro de armazenamento",
                exception.getMessage(),
                URI.create(request.getRequestURI())
        );
    }

    @ExceptionHandler({EvidenceNotFoundException.class, StorageFileNotFoundException.class})
    public ResponseEntity<ProblemDetail> handleEvidenceNotFound(
            RuntimeException exception,
            HttpServletRequest request) {
        return createResponse(
                HttpStatus.NOT_FOUND,
                ProblemTypes.EVIDENCE_NOT_FOUND,
                "Evidência não encontrada",
                "A evidência solicitada não foi encontrada.",
                URI.create(request.getRequestURI())
        );
    }

    @ExceptionHandler(EvidenceAccessDeniedException.class)
    public ResponseEntity<ProblemDetail> handleEvidenceAccessDenied(
            EvidenceAccessDeniedException exception,
            HttpServletRequest request) {
        return createResponse(
                HttpStatus.FORBIDDEN,
                ProblemTypes.FORBIDDEN,
                "Acesso negado",
                exception.getMessage(),
                URI.create(request.getRequestURI())
        );
    }

    @ExceptionHandler(VistoriaNotFoundException.class)
    public ResponseEntity<ProblemDetail> handleVistoriaNotFound(
            VistoriaNotFoundException exception,
            HttpServletRequest request) {
        return createResponse(
                HttpStatus.NOT_FOUND,
                ProblemTypes.VISTORIA_NOT_FOUND,
                "Vistoria não encontrada",
                exception.getMessage(),
                URI.create(request.getRequestURI())
        );
    }

    @ExceptionHandler(VistoriaAccessDeniedException.class)
    public ResponseEntity<ProblemDetail> handleVistoriaAccessDenied(
            VistoriaAccessDeniedException exception,
            HttpServletRequest request) {
        return createResponse(
                HttpStatus.FORBIDDEN,
                ProblemTypes.FORBIDDEN,
                "Acesso negado",
                exception.getMessage(),
                URI.create(request.getRequestURI())
        );
    }

    @ExceptionHandler(StaleInspectionException.class)
    public ResponseEntity<ProblemDetail> handleStaleInspection(
            StaleInspectionException exception,
            HttpServletRequest request) {
        return createResponse(
                HttpStatus.CONFLICT,
                ProblemTypes.STALE_INSPECTION,
                "Vistoria desatualizada",
                "A vistoria já foi processada ou alterada por outra sessão.",
                URI.create(request.getRequestURI())
        );
    }

    @ExceptionHandler(br.com.vistoriapredial.vistoria.application.exception.ComplementoConflictException.class)
    public ResponseEntity<ProblemDetail> handleComplementoConflict(
            br.com.vistoriapredial.vistoria.application.exception.ComplementoConflictException exception,
            HttpServletRequest request) {
        return createResponse(
                HttpStatus.CONFLICT,
                ProblemTypes.COMPLEMENT_CONFLICT,
                "Esclarecimento indisponível",
                exception.getMessage(),
                URI.create(request.getRequestURI())
        );
    }

    @ExceptionHandler(br.com.vistoriapredial.vistoria.application.exception.ComplementoNotFoundException.class)
    public ResponseEntity<ProblemDetail> handleComplementoNotFound(
            br.com.vistoriapredial.vistoria.application.exception.ComplementoNotFoundException exception,
            HttpServletRequest request) {
        return createResponse(
                HttpStatus.NOT_FOUND,
                ProblemTypes.COMPLEMENT_NOT_FOUND,
                "Esclarecimento não encontrado",
                exception.getMessage(),
                URI.create(request.getRequestURI())
        );
    }

    @ExceptionHandler(AnaliseNaoReprocessavelException.class)
    public ResponseEntity<ProblemDetail> handleAnaliseNaoReprocessavel(
            AnaliseNaoReprocessavelException exception,
            HttpServletRequest request) {
        return createResponse(
                HttpStatus.CONFLICT,
                ProblemTypes.ANALYSIS_NOT_RETRYABLE,
                "Análise não pode ser refeita",
                exception.getMessage(),
                URI.create(request.getRequestURI())
        );
    }

    @ExceptionHandler(AnalysisRetryLimitException.class)
    public ResponseEntity<ProblemDetail> handleAnalysisRetryLimit(
            AnalysisRetryLimitException exception,
            HttpServletRequest request) {
        return createResponse(
                HttpStatus.CONFLICT,
                ProblemTypes.ANALYSIS_RETRY_LIMIT,
                "Limite de reanálises excedido",
                exception.getMessage(),
                URI.create(request.getRequestURI())
        );
    }

    @ExceptionHandler(br.com.vistoriapredial.vistoria.application.exception.QuotaFotosExcedidaException.class)
    public ResponseEntity<ProblemDetail> handleQuotaFotosExcedida(
            br.com.vistoriapredial.vistoria.application.exception.QuotaFotosExcedidaException exception,
            HttpServletRequest request) {
        return createResponse(
                HttpStatus.UNPROCESSABLE_ENTITY,
                ProblemTypes.QUOTA_EXCEEDED,
                "Limite de fotos excedido",
                exception.getMessage(),
                URI.create(request.getRequestURI())
        );
    }

    @ExceptionHandler(RelatorioNaoFormalizadoException.class)
    public ResponseEntity<ProblemDetail> handleRelatorioNaoFormalizado(
            RelatorioNaoFormalizadoException exception,
            HttpServletRequest request) {
        return createResponse(
                HttpStatus.CONFLICT,
                ProblemTypes.REPORT_NOT_FORMALIZED,
                "Relatório não formalizado",
                exception.getMessage(),
                URI.create(request.getRequestURI())
        );
    }

    @ExceptionHandler(RelatorioFinalizadoException.class)
    public ResponseEntity<ProblemDetail> handleRelatorioFinalizado(
            RelatorioFinalizadoException exception,
            HttpServletRequest request) {
        return createResponse(
                HttpStatus.CONFLICT,
                ProblemTypes.REPORT_FINALIZED,
                "Relatório já formalizado",
                exception.getMessage(),
                URI.create(request.getRequestURI())
        );
    }

    @ExceptionHandler(AnaliseEmAndamentoException.class)
    public ResponseEntity<ProblemDetail> handleAnaliseEmAndamento(
            AnaliseEmAndamentoException exception,
            HttpServletRequest request) {
        return createResponse(
                HttpStatus.CONFLICT,
                ProblemTypes.ANALYSIS_IN_PROGRESS,
                "Análise em andamento",
                exception.getMessage(),
                URI.create(request.getRequestURI())
        );
    }

    @ExceptionHandler(FindingNotFoundException.class)
    public ResponseEntity<ProblemDetail> handleFindingNotFound(
            FindingNotFoundException exception,
            HttpServletRequest request) {
        return createResponse(
                HttpStatus.NOT_FOUND,
                ProblemTypes.FINDING_NOT_FOUND,
                "Achado não encontrado",
                exception.getMessage(),
                URI.create(request.getRequestURI())
        );
    }

    @ExceptionHandler(IncompleteReviewException.class)
    public ResponseEntity<ProblemDetail> handleIncompleteReview(
            IncompleteReviewException exception,
            HttpServletRequest request) {
        return createResponse(
                HttpStatus.CONFLICT,
                ProblemTypes.INCOMPLETE_REVIEW,
                "Revisão incompleta",
                exception.getMessage(),
                URI.create(request.getRequestURI())
        );
    }

    @ExceptionHandler(InvalidReviewException.class)
    public ResponseEntity<ProblemDetail> handleInvalidReview(
            InvalidReviewException exception,
            HttpServletRequest request) {
        return createResponse(
                HttpStatus.UNPROCESSABLE_ENTITY,
                ProblemTypes.INVALID_REVIEW,
                "Revisão inválida",
                exception.getMessage(),
                URI.create(request.getRequestURI())
        );
    }

    @ExceptionHandler(InvalidEvidenceException.class)
    public ResponseEntity<ProblemDetail> handleInvalidEvidence(
            InvalidEvidenceException exception,
            HttpServletRequest request) {
        return createResponse(
                HttpStatus.UNPROCESSABLE_ENTITY,
                ProblemTypes.INVALID_EVIDENCE,
                "Evidência inválida",
                exception.getMessage(),
                URI.create(request.getRequestURI())
        );
    }

    @ExceptionHandler(IncompleteInspectionException.class)
    public ResponseEntity<ProblemDetail> handleIncompleteInspection(
            IncompleteInspectionException exception,
            HttpServletRequest request) {
        ProblemDetail problem = createProblem(
                HttpStatus.UNPROCESSABLE_ENTITY,
                ProblemTypes.INCOMPLETE_INSPECTION,
                "Vistoria incompleta",
                exception.getMessage(),
                URI.create(request.getRequestURI()));
        problem.setProperty("ambientesAusentes", exception.getAmbientesAusentes());
        return ResponseEntity.unprocessableEntity()
                .contentType(MediaType.APPLICATION_PROBLEM_JSON)
                .body(problem);
    }

    @ExceptionHandler(RoteiroVistoriaInvalidoException.class)
    public ResponseEntity<ProblemDetail> handleRoteiroInvalido(
            RoteiroVistoriaInvalidoException exception,
            HttpServletRequest request) {
        ProblemDetail problem = createProblem(
                HttpStatus.UNPROCESSABLE_ENTITY,
                ProblemTypes.INVALID_ROUTE,
                "Roteiro inválido",
                exception.getMessage(),
                URI.create(request.getRequestURI()));
        problem.setProperty("errors", List.of(
                new ValidationError(exception.getMessage(), "#/ambientes")));
        return ResponseEntity.unprocessableEntity()
                .contentType(MediaType.APPLICATION_PROBLEM_JSON)
                .body(problem);
    }

    @ExceptionHandler(DataVistoriaInvalidaException.class)
    public ResponseEntity<ProblemDetail> handleDataVistoriaInvalida(
            DataVistoriaInvalidaException exception,
            HttpServletRequest request) {
        ProblemDetail problem = createProblem(
                HttpStatus.UNPROCESSABLE_ENTITY,
                ProblemTypes.VALIDATION_ERROR,
                "Dados inválidos",
                "Um ou mais campos estão inválidos.",
                URI.create(request.getRequestURI()));
        problem.setProperty("errors", List.of(
                new ValidationError(exception.getMessage(), "#/dataVistoria")));
        return ResponseEntity.unprocessableEntity()
                .contentType(MediaType.APPLICATION_PROBLEM_JSON)
                .body(problem);
    }

    @ExceptionHandler(RoteiroVistoriaConflitoException.class)
    public ResponseEntity<ProblemDetail> handleRoteiroConflito(
            RoteiroVistoriaConflitoException exception,
            HttpServletRequest request) {
        return createResponse(
                HttpStatus.CONFLICT,
                ProblemTypes.ROUTE_CONFLICT,
                "Roteiro não pode ser alterado",
                exception.getMessage(),
                URI.create(request.getRequestURI()));
    }

    @Override
    protected ResponseEntity<Object> handleMaxUploadSizeExceededException(
            MaxUploadSizeExceededException exception,
            HttpHeaders headers,
            HttpStatusCode status,
            WebRequest request) {
        ProblemDetail problem = createProblem(
                HttpStatus.UNPROCESSABLE_ENTITY,
                ProblemTypes.INVALID_EVIDENCE,
                "Evidência inválida",
                "O arquivo de evidência deve ter no máximo 7 MB.",
                requestUri(request)
        );

        return createObjectResponse(problem, headers, HttpStatus.UNPROCESSABLE_ENTITY);
    }

    /**
     * Trata violações das anotações de Bean Validation presentes nos DTOs.
     * O status 422 indica que o JSON foi compreendido, mas seus dados não atendem ao contrato.
     */
    @Override
    protected ResponseEntity<Object> handleMethodArgumentNotValid(
            MethodArgumentNotValidException exception,
            HttpHeaders headers,
            HttpStatusCode status,
            WebRequest request) {
        List<ValidationError> errors = exception.getBindingResult()
                .getFieldErrors()
                .stream()
                .map(fieldError -> new ValidationError(
                        fieldError.getDefaultMessage() != null
                                ? fieldError.getDefaultMessage()
                                : "Valor inválido",
                        toJsonPointer(fieldError.getField())
                ))
                .sorted((first, second) -> first.pointer().compareTo(second.pointer()))
                .toList();

        ProblemDetail problem = createProblem(
                HttpStatus.UNPROCESSABLE_ENTITY,
                ProblemTypes.VALIDATION_ERROR,
                "Dados inválidos",
                "Um ou mais campos estão inválidos.",
                requestUri(request)
        );
        problem.setProperty("errors", errors);

        return createObjectResponse(problem, headers, HttpStatus.UNPROCESSABLE_ENTITY);
    }

    /**
     * Trata corpos JSON malformados ou incompatíveis com o DTO esperado.
     */
    @Override
    protected ResponseEntity<Object> handleHttpMessageNotReadable(
            HttpMessageNotReadableException exception,
            HttpHeaders headers,
            HttpStatusCode status,
            WebRequest request) {
        ProblemDetail problem = createProblem(
                HttpStatus.BAD_REQUEST,
                ProblemTypes.INVALID_REQUEST,
                "Requisição inválida",
                "O corpo da requisição contém JSON inválido ou incompatível.",
                requestUri(request)
        );

        return createObjectResponse(problem, headers, HttpStatus.BAD_REQUEST);
    }

    /**
     * Trata parâmetros que não podem ser convertidos para o tipo declarado no Controller.
     */
    @Override
    protected ResponseEntity<Object> handleTypeMismatch(
            TypeMismatchException exception,
            HttpHeaders headers,
            HttpStatusCode status,
            WebRequest request) {
        ProblemDetail problem = createProblem(
                HttpStatus.BAD_REQUEST,
                ProblemTypes.INVALID_REQUEST,
                "Requisição inválida",
                "Um parâmetro da requisição possui formato inválido.",
                requestUri(request)
        );

        return createObjectResponse(problem, headers, HttpStatus.BAD_REQUEST);
    }

    /**
     * Trata falhas inesperadas no servidor sem expor detalhes internos ao cliente.
     */
    @ExceptionHandler(Exception.class)
    public ResponseEntity<ProblemDetail> handleUnexpected(
            Exception exception,
            HttpServletRequest request) {
        if (exception instanceof DataIntegrityViolationException && emailConstraintViolated(exception)) {
            return createResponse(HttpStatus.CONFLICT, ProblemTypes.EMAIL_ALREADY_EXISTS,
                    "E-mail já cadastrado", "Email já cadastrado", URI.create(request.getRequestURI()));
        }
        LOGGER.error("Erro não tratado ao processar {}", request.getRequestURI(), exception);

        return createResponse(
                HttpStatus.INTERNAL_SERVER_ERROR,
                ProblemTypes.INTERNAL_ERROR,
                "Erro interno",
                "Ocorreu um erro interno inesperado.",
                URI.create(request.getRequestURI())
        );
    }

    private boolean emailConstraintViolated(Throwable exception) {
        for (Throwable cause = exception; cause != null; cause = cause.getCause()) {
            if (cause instanceof ConstraintViolationException violation) {
                String name = violation.getConstraintName();
                return name != null && EMAIL_CONSTRAINT.matcher(name).find();
            }
        }
        return false;
    }

    private ResponseEntity<ProblemDetail> createResponse(
            HttpStatus status,
            URI type,
            String title,
            String detail,
            URI instance) {
        ProblemDetail problem = createProblem(status, type, title, detail, instance);

        return ResponseEntity.status(status)
                .contentType(MediaType.APPLICATION_PROBLEM_JSON)
                .body(problem);
    }

    private ResponseEntity<Object> createObjectResponse(
            ProblemDetail problem,
            HttpHeaders headers,
            HttpStatus status) {
        HttpHeaders responseHeaders = new HttpHeaders();
        responseHeaders.putAll(headers);
        responseHeaders.setContentType(MediaType.APPLICATION_PROBLEM_JSON);

        return new ResponseEntity<>(problem, responseHeaders, status);
    }

    private ProblemDetail createProblem(
            HttpStatus status,
            URI type,
            String title,
            String detail,
            URI instance) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(status, detail);
        problem.setType(type);
        problem.setTitle(title);
        problem.setInstance(instance);
        return problem;
    }

    private URI requestUri(WebRequest request) {
        if (request instanceof ServletWebRequest servletWebRequest) {
            return URI.create(servletWebRequest.getRequest().getRequestURI());
        }
        return URI.create("/");
    }

    private String toJsonPointer(String field) {
        String normalized = field.replaceAll("\\[(\\d+)]", ".$1");
        return Stream.of(normalized.split("\\."))
                .map(this::escapeJsonPointerToken)
                .collect(Collectors.joining("/", "#/", ""));
    }

    private String escapeJsonPointerToken(String token) {
        return token.replace("~", "~0").replace("/", "~1");
    }

    @ExceptionHandler(BadCredentialsException.class)
    public ResponseEntity<ProblemDetail> handleBadCredentials(
            BadCredentialsException exception,
            HttpServletRequest request) {
        return createResponse(
                HttpStatus.UNAUTHORIZED,
                ProblemTypes.UNAUTHORIZED,
                "Não autenticado",
                exception.getMessage(),
                URI.create(request.getRequestURI())
        );
    }

    @ExceptionHandler(InvalidGoogleTokenException.class)
    public ResponseEntity<ProblemDetail> handleInvalidGoogleToken(
            InvalidGoogleTokenException exception,
            HttpServletRequest request) {
        return createResponse(
                HttpStatus.UNAUTHORIZED,
                ProblemTypes.UNAUTHORIZED,
                "Não autenticado",
                exception.getMessage(),
                URI.create(request.getRequestURI())
        );
    }

    @ExceptionHandler(PasswordRecoveryUnavailableException.class)
    public ResponseEntity<ProblemDetail> handlePasswordRecoveryUnavailable(
            PasswordRecoveryUnavailableException exception,
            HttpServletRequest request) {
        return createResponse(HttpStatus.SERVICE_UNAVAILABLE, URI.create("urn:vistoria:problem:password-recovery-unavailable"),
                "Recuperação indisponível", "Não foi possível processar a solicitação agora.",
                URI.create(request.getRequestURI()));
    }

    @ExceptionHandler(AccessDeniedException.class)
    public ResponseEntity<ProblemDetail> handleAccessDenied(
            AccessDeniedException exception,
            HttpServletRequest request) {
        return createResponse(
                HttpStatus.FORBIDDEN,
                ProblemTypes.FORBIDDEN,
                "Acesso negado",
                "Seu perfil não possui permissão para acessar este recurso.",
                URI.create(request.getRequestURI())
        );
    }

    @ExceptionHandler(br.com.vistoriapredial.usuario.application.exception.PasswordNotApplicableException.class)
    public ResponseEntity<ProblemDetail> handlePasswordNotApplicable(
            br.com.vistoriapredial.usuario.application.exception.PasswordNotApplicableException exception,
            HttpServletRequest request) {
        return createResponse(
                HttpStatus.CONFLICT,
                ProblemTypes.PASSWORD_NOT_APPLICABLE,
                "Senha não aplicável",
                exception.getMessage(),
                URI.create(request.getRequestURI())
        );
    }

    @ExceptionHandler(br.com.vistoriapredial.usuario.application.exception.TrocaSenhaInvalidaException.class)
    public ResponseEntity<ProblemDetail> handleTrocaSenhaInvalida(
            br.com.vistoriapredial.usuario.application.exception.TrocaSenhaInvalidaException exception,
            HttpServletRequest request) {
        ProblemDetail problem = createProblem(
                HttpStatus.UNPROCESSABLE_ENTITY,
                ProblemTypes.VALIDATION_ERROR,
                "Dados inválidos",
                "Um ou mais campos estão inválidos.",
                URI.create(request.getRequestURI())
        );
        problem.setProperty("errors", List.of(
                new ValidationError(exception.getMessage(), exception.getPointer())
        ));
        return ResponseEntity.unprocessableEntity()
                .contentType(MediaType.APPLICATION_PROBLEM_JSON)
                .body(problem);
    }
}

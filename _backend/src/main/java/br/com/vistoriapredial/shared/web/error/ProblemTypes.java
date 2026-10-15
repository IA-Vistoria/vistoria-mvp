package br.com.vistoriapredial.shared.web.error;

import java.net.URI;

/**
 * Catálogo central dos identificadores de problemas expostos pela API (RFC 9457).
 *
 * <p>As URNs funcionam como identificadores estáveis do contrato HTTP e não
 * dependem da existência de um domínio público.</p>
 */
public final class ProblemTypes {

    public static final URI USUARIO_NOT_FOUND =
            URI.create("urn:vistoria:problem:usuario-not-found");
    public static final URI EMAIL_ALREADY_EXISTS =
            URI.create("urn:vistoria:problem:email-already-exists");

    public static final URI INVALID_DOMAIN_STATE =
            URI.create("urn:vistoria:problem:invalid-domain-state");
    public static final URI INVALID_REQUEST =
            URI.create("urn:vistoria:problem:invalid-request");
    public static final URI UNAUTHORIZED =
            URI.create("urn:vistoria:problem:unauthorized");
    public static final URI VALIDATION_ERROR =
            URI.create("urn:vistoria:problem:validation-error");
    public static final URI STORAGE_ERROR =
            URI.create("urn:vistoria:problem:storage-error");
    public static final URI INVALID_EVIDENCE =
            URI.create("urn:vistoria:problem:invalid-evidence");
    public static final URI INCOMPLETE_INSPECTION =
            URI.create("urn:vistoria:problem:incomplete-inspection");
    public static final URI EVIDENCE_NOT_FOUND =
            URI.create("urn:vistoria:problem:evidence-not-found");
    public static final URI VISTORIA_NOT_FOUND =
            URI.create("urn:vistoria:problem:vistoria-not-found");
    public static final URI FORBIDDEN =
            URI.create("urn:vistoria:problem:forbidden");
    public static final URI STALE_INSPECTION =
            URI.create("urn:vistoria:problem:stale-inspection");
    public static final URI FINDING_NOT_FOUND =
            URI.create("urn:vistoria:problem:finding-not-found");
    public static final URI INCOMPLETE_REVIEW =
            URI.create("urn:vistoria:problem:incomplete-review");
    public static final URI REPORT_NOT_FORMALIZED =
            URI.create("urn:vistoria:problem:report-not-formalized");
    public static final URI ANALYSIS_NOT_RETRYABLE =
            URI.create("urn:vistoria:problem:analysis-not-retryable");
    public static final URI ANALYSIS_RETRY_LIMIT =
            URI.create("urn:vistoria:problem:analysis-retry-limit");
    public static final URI INVALID_REVIEW =
            URI.create("urn:vistoria:problem:invalid-review");
    public static final URI INVALID_ROUTE =
            URI.create("urn:vistoria:problem:invalid-route");
    public static final URI ROUTE_CONFLICT =
            URI.create("urn:vistoria:problem:route-conflict");
    public static final URI REPORT_FINALIZED =
            URI.create("urn:vistoria:problem:report-finalized");
    public static final URI ANALYSIS_IN_PROGRESS =
            URI.create("urn:vistoria:problem:analysis-in-progress");
    public static final URI INTERNAL_ERROR =
            URI.create("urn:vistoria:problem:internal-error");
    public static final URI PASSWORD_NOT_APPLICABLE =
            URI.create("urn:vistoria:problem:password-not-applicable");
    public static final URI QUOTA_EXCEEDED =
            URI.create("urn:vistoria:problem:quota-exceeded");

    public static final URI COMPLEMENT_CONFLICT =
            URI.create("urn:vistoria:problem:complemento-conflict");
    public static final URI COMPLEMENT_NOT_FOUND =
            URI.create("urn:vistoria:problem:complemento-not-found");

    private ProblemTypes() {
    }
}

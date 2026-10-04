import io
import json
import logging
import os

import oci
from fdk import response

logger = logging.getLogger()


def _strip_genai_statements(statements):
    return [s for s in statements if "generative-ai-family" not in s.lower()]


def handler(ctx, data: io.BytesIO = None):
    """Disparado pela Events Rule no alerta de 100% do budget do Vistoria.

    Remove a permissão "use generative-ai-family" das policies informadas em
    GENAI_POLICY_IDS, bloqueando qualquer chamada nova ao OCI Generative AI
    (IAM é checado por chamada, então o efeito é imediato). Para reverter,
    rode "terraform apply" no ambiente — as policies são gerenciadas pelo
    Terraform e o statement completo volta a existir.
    """
    policy_ids_raw = os.environ.get("GENAI_POLICY_IDS", "")
    policy_ids = [p.strip() for p in policy_ids_raw.split(",") if p.strip()]

    if not policy_ids:
        logger.error("GENAI_POLICY_IDS não configurado na Application — nada a fazer.")
        return response.Response(
            ctx,
            status_code=500,
            response_data=json.dumps({"error": "GENAI_POLICY_IDS não configurado"}),
            headers={"Content-Type": "application/json"},
        )

    signer = oci.auth.signers.get_resource_principals_signer()
    identity = oci.identity.IdentityClient(config={}, signer=signer)

    results = []
    for policy_id in policy_ids:
        policy = identity.get_policy(policy_id).data
        new_statements = _strip_genai_statements(policy.statements)

        if len(new_statements) == len(policy.statements):
            results.append({"policy_id": policy_id, "action": "sem generative-ai-family para remover"})
            continue

        identity.update_policy(
            policy_id,
            oci.identity.models.UpdatePolicyDetails(statements=new_statements),
        )
        results.append({"policy_id": policy_id, "action": "generative-ai-family removido"})

    logger.info("budget-enforcer: %s", results)

    return response.Response(
        ctx,
        status_code=200,
        response_data=json.dumps({"result": results}),
        headers={"Content-Type": "application/json"},
    )

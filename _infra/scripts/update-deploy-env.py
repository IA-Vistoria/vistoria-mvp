#!/usr/bin/env python3
"""Atualiza só as chaves gerenciadas pelo workflow, sem imprimir valores."""
import os
from pathlib import Path
import re
import sys
import tempfile

KEYS = ('GOOGLE_CLIENT_ID', 'DB_URL', 'DB_USERNAME', 'DB_PASSWORD', 'DB_DRIVER',
        'JPA_PLATFORM', 'FLYWAY_LOCATIONS', 'CORS_ALLOWED_ORIGINS')
GEMINI_KEYS = ('APP_IA_PROVIDER', 'GEMINI_API_KEY', 'GEMINI_MODEL_ID')
# Chaves de funcionalidade: liga/desliga explícito por variável pública do GitHub.
FEATURE_KEYS = ('APP_CAPTURA_COMPLEMENTO_ENABLED',)
RECOVERY_KEYS = ('PASSWORD_RECOVERY_PUBLIC_URL', 'PASSWORD_RECOVERY_SMTP_ENABLED',
                 'PASSWORD_RECOVERY_SMTP_HOST', 'PASSWORD_RECOVERY_SMTP_PORT',
                 'PASSWORD_RECOVERY_SMTP_USERNAME', 'PASSWORD_RECOVERY_SMTP_PASSWORD',
                 'PASSWORD_RECOVERY_SMTP_FROM', 'PASSWORD_RECOVERY_SMTP_AUTH',
                 'PASSWORD_RECOVERY_SMTP_STARTTLS', 'PASSWORD_RECOVERY_TRUSTED_PROXY_CIDRS',
                 'PASSWORD_RECOVERY_RATE_LIMIT', 'PASSWORD_RECOVERY_RATE_WINDOW')


def validate_recovery(values):
    if values.get('PASSWORD_RECOVERY_SMTP_ENABLED', 'false').lower() != 'true':
        return
    required = ('PASSWORD_RECOVERY_SMTP_HOST', 'PASSWORD_RECOVERY_SMTP_USERNAME',
                'PASSWORD_RECOVERY_SMTP_PASSWORD', 'PASSWORD_RECOVERY_SMTP_FROM',
                'PASSWORD_RECOVERY_PUBLIC_URL', 'PASSWORD_RECOVERY_TRUSTED_PROXY_CIDRS')
    if any(not values.get(key, '').strip() for key in required):
        raise ValueError('SMTP habilitado exige configuração de recuperação completa')
    if (not values['PASSWORD_RECOVERY_PUBLIC_URL'].startswith('https://')
            or values.get('PASSWORD_RECOVERY_SMTP_AUTH', 'true').lower() != 'true'
            or values.get('PASSWORD_RECOVERY_SMTP_STARTTLS', 'true').lower() != 'true'):
        raise ValueError('SMTP de produção exige URL HTTPS, autenticação e STARTTLS')


def validate_gemini(values):
    if values.get('APP_IA_PROVIDER', 'oci') != 'gemini':
        return
    if not values.get('GEMINI_API_KEY', '').strip():
        raise ValueError('Gemini habilitado exige chave privada configurada')
    if 'GEMINI_MODEL_ID' in values and not re.fullmatch(
            r'[a-zA-Z0-9][a-zA-Z0-9._-]{0,100}', values['GEMINI_MODEL_ID']):
        raise ValueError('Identificador do modelo Gemini inválido')


def validate_features(values):
    for key in FEATURE_KEYS:
        if key in values and values[key].strip().lower() not in ('true', 'false'):
            raise ValueError(f'{key} deve ser true ou false')


def env_value(value):
    if re.fullmatch(r'[A-Za-z0-9_:/.,@?=+%-]*', value):
        return value
    if '\\' in value:
        return '"' + value.replace('\\', '\\\\').replace('"', '\\"').replace('$', '$$') + '"'
    return "'" + value.replace("'", "\\'") + "'"


def update(target, check_only=False):
    values = {} if check_only else {key: os.environ[key] for key in KEYS if key in os.environ}
    # GitHub vars/secrets ausentes chegam como strings vazias. Não apagar o
    # SMTP/Gemini configurados manualmente; desativação é explícita.
    if not check_only:
        values.update({key: os.environ[key] for key in (*RECOVERY_KEYS, *GEMINI_KEYS, *FEATURE_KEYS)
                       if os.environ.get(key)})
        values['CORS_ALLOWED_ORIGINS'] = values.get('CORS_ALLOWED_ORIGINS') or 'https://vistoria-app.com,https://www.vistoria-app.com'
    for value in values.values():
        if '\n' in value or '\r' in value or '\0' in value:
            raise ValueError('Variável de deploy deve ocupar uma única linha')
    lines = target.read_text().splitlines() if target.exists() else []
    existing = {}
    for line in lines:
        key, separator, value = line.partition('=')
        if separator and key in (*RECOVERY_KEYS, *GEMINI_KEYS, *FEATURE_KEYS):
            value = value.strip()
            if value[:1] in ("'", '"') and (len(value) < 2 or value[-1] != value[0]):
                raise ValueError('Variável privada de deploy deve ocupar uma única linha')
            existing[key] = value.strip().strip("'\"")
    validate_recovery({**existing, **values})
    validate_gemini({**existing, **values})
    validate_features({**existing, **values})
    if check_only:
        return
    result = []
    emitted = set()
    for line in lines:
        key = line.partition('=')[0]
        if key in values:
            if key not in emitted:
                result.append(f'{key}={env_value(values[key])}')
                emitted.add(key)
        else:
            result.append(line)
    result.extend(f'{key}={env_value(value)}' for key, value in values.items() if key not in emitted)
    with tempfile.NamedTemporaryFile(mode='w', dir=target.parent, delete=False) as handle:
        handle.write('\n'.join(result) + '\n')
        temporary = Path(handle.name)
    temporary.chmod(0o600)
    temporary.replace(target)


if __name__ == '__main__':
    update(Path(sys.argv[1]), check_only='--check' in sys.argv[2:])

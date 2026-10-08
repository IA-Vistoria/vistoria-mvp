#!/usr/bin/env python3
"""Atualiza só as chaves gerenciadas pelo workflow, sem imprimir valores."""
import os
from pathlib import Path
import re
import sys
import tempfile

KEYS = ('GOOGLE_CLIENT_ID', 'DB_URL', 'DB_USERNAME', 'DB_PASSWORD', 'DB_DRIVER',
        'JPA_PLATFORM', 'FLYWAY_LOCATIONS', 'CORS_ALLOWED_ORIGINS')


def env_value(value):
    if re.fullmatch(r'[A-Za-z0-9_:/.,@?=+%-]*', value):
        return value
    return "'" + value.replace('\\', '\\\\').replace("'", "\\'") + "'"


def update(target):
    values = {key: os.environ[key] for key in KEYS if key in os.environ}
    values['CORS_ALLOWED_ORIGINS'] = values.get('CORS_ALLOWED_ORIGINS') or 'https://vistoria-app.com,https://www.vistoria-app.com'
    for value in values.values():
        if '\n' in value or '\r' in value or '\0' in value:
            raise ValueError('Variável de deploy deve ocupar uma única linha')
    lines = target.read_text().splitlines() if target.exists() else []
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
    update(Path(sys.argv[1]))

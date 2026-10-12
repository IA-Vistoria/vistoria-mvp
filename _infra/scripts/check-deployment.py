#!/usr/bin/env python3
"""Confere serviços/revisão, HTTP e escrita de uploads sem expor dados privados."""
import argparse
from datetime import datetime, timezone
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import tempfile
import time
from urllib.error import HTTPError, URLError
from urllib.request import urlopen


def command(directory, *args):
    return subprocess.run(args, cwd=directory, check=True, capture_output=True,
                          text=True, timeout=5).stdout.strip()


def services(directory):
    result = {}
    for name in ('nginx', 'frontend', 'backend'):
        result[name] = {'state': 'missing', 'sha': ''}
        try:
            container = command(directory, 'docker', 'compose', 'ps', '-q', name)
            if container:
                state, sha = command(directory, 'docker', 'inspect', '--format',
                                     '{{.State.Status}}|{{index .Config.Labels "org.opencontainers.image.revision"}}',
                                     container).split('|', 1)
                result[name] = {'state': state, 'sha': sha}
        except (subprocess.SubprocessError, OSError, ValueError):
            pass
    return result


def probe(url, api=False):
    try:
        with urlopen(url, timeout=2) as response:
            valid = response.status == 200
            if api:
                config = json.load(response)
                valid = (valid and isinstance(config, dict) and
                         type(config.get('demoMode')) is bool and
                         isinstance(config.get('googleClientId'), str))
            else:
                valid = valid and response.headers.get_content_type() == 'text/html'
            return {'status': response.status, 'valid': valid}
    except HTTPError as error:
        return {'status': error.code, 'valid': False}
    except (URLError, OSError, ValueError):
        return {'status': 0, 'valid': False}


def uploads_writable(directory):
    script = ('set -eu; dir="${STORAGE_UPLOAD_DIR-}"; '
              'test "$dir" = /app/uploads; '
              'probe="$(mktemp "$dir/.deploy-write-check.XXXXXX")"; '
              'trap \'rm -f "$probe"\' EXIT; '
              'printf x > "$probe"; test -s "$probe"')
    try:
        command(directory, 'docker', 'compose', 'exec', '-T', 'backend', 'sh', '-c', script)
        return True
    except (subprocess.SubprocessError, OSError):
        return False


def runtime_ai(directory):
    # A chave fica no processo do container. Só dois campos permitidos saem dele.
    script = ('case "${APP_IA_PROVIDER:-oci}" in '
              'gemini) provider=gemini ;; oci) provider=oci ;; *) provider=unknown ;; esac; '
              'configured=false; if [ -n "${GEMINI_API_KEY:-}" ]; then configured=true; fi; '
              'printf "%s|%s\\n" "$provider" "$configured"')
    try:
        provider, configured = command(directory, 'docker', 'compose', 'exec', '-T',
                                       'backend', 'sh', '-c', script).split('|', 1)
        if provider in ('oci', 'gemini') and configured in ('true', 'false'):
            return {'provider': provider, 'keyConfigured': configured == 'true'}
    except (subprocess.SubprocessError, OSError, ValueError):
        pass
    return {'provider': 'unknown', 'keyConfigured': False}


def record(directory, status):
    status['observedAt'] = datetime.now(timezone.utc).isoformat()
    with tempfile.NamedTemporaryFile(mode='w', dir=directory, delete=False) as output:
        json.dump(status, output, indent=2)
        output.write('\n')
        temporary = Path(output.name)
    temporary.replace(directory / 'deployment-status.json')


def check(args):
    expected_provider = os.environ.get('EXPECTED_IA_PROVIDER', '')
    status = {'sha': args.sha, 'ready': False,
              'qualityRun': os.environ.get('QUALITY_RUN_URL', ''), 'services': {}, 'http': {},
              'storage': {'writable': False}}
    record(args.directory, status)
    for attempt in range(args.attempts):
        status['services'] = services(args.directory)
        status['http'] = {'api': probe(args.base_url + '/api/config', api=True),
                          'frontend': probe(args.base_url + '/login')}
        status['storage'] = {'writable': uploads_writable(args.directory)}
        ai_ready = True
        if expected_provider:
            status['ia'] = runtime_ai(args.directory)
            ai_ready = (expected_provider in ('oci', 'gemini') and
                        status['ia']['provider'] == expected_provider and
                        (expected_provider != 'gemini' or status['ia']['keyConfigured']))
        status['ready'] = (all(s == {'state': 'running', 'sha': args.sha}
                               for s in status['services'].values()) and
                           all(p['valid'] for p in status['http'].values()) and
                           status['storage']['writable'] and ai_ready)
        record(args.directory, status)
        if status['ready']:
            print(f'Deploy pronto: {args.sha}')
            if expected_provider:
                print(f'IA configurada: {status["ia"]["provider"]}')
            return 0
        if attempt + 1 < args.attempts:
            time.sleep(args.interval)
    print(f'Readiness não confirmada para {args.sha}; consulte deployment-status.json', file=sys.stderr)
    return 1


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('directory', type=Path)
    parser.add_argument('sha')
    parser.add_argument('--base-url', default='http://127.0.0.1')
    parser.add_argument('--attempts', type=int, default=30)
    parser.add_argument('--interval', type=float, default=2)
    args = parser.parse_args()
    if not re.fullmatch(r'[0-9a-f]{40}', args.sha) or args.attempts < 1 or args.interval < 0:
        parser.error('SHA completo, tentativas positivas e intervalo não negativo são obrigatórios')
    args.base_url = args.base_url.rstrip('/')
    sys.exit(check(args))

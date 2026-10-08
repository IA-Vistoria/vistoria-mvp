#!/usr/bin/env python3
"""Confere serviços/revisão e HTTP local. Não imprime env, wallet ou respostas."""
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


def record(directory, status):
    status['observedAt'] = datetime.now(timezone.utc).isoformat()
    with tempfile.NamedTemporaryFile(mode='w', dir=directory, delete=False) as output:
        json.dump(status, output, indent=2)
        output.write('\n')
        temporary = Path(output.name)
    temporary.replace(directory / 'deployment-status.json')


def check(args):
    status = {'sha': args.sha, 'ready': False,
              'qualityRun': os.environ.get('QUALITY_RUN_URL', ''), 'services': {}, 'http': {}}
    record(args.directory, status)
    for attempt in range(args.attempts):
        status['services'] = services(args.directory)
        status['http'] = {'api': probe(args.base_url + '/api/config', api=True),
                          'frontend': probe(args.base_url + '/login')}
        status['ready'] = (all(s == {'state': 'running', 'sha': args.sha}
                               for s in status['services'].values()) and
                           all(p['valid'] for p in status['http'].values()))
        record(args.directory, status)
        if status['ready']:
            print(f'Deploy pronto: {args.sha}')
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

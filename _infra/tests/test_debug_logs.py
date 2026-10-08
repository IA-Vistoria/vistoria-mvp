"""T61: o diagnóstico lê ambos os serviços mesmo sem o env do deploy."""
import os
from pathlib import Path
import subprocess
import shlex
import tempfile
import time
import unittest
import uuid

import yaml

ROOT = Path(__file__).resolve().parents[2]


class DebugLogsIntegrationTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.temp = tempfile.TemporaryDirectory(prefix='vistoria-debug-')
        cls.directory = Path(cls.temp.name)
        cls.env = {**os.environ, 'COMPOSE_PROJECT_NAME': 'vistoria-debug-' + uuid.uuid4().hex[:10]}
        cls.env.pop('DEPLOY_SHA', None)
        cls.base = cls.directory / 'docker-compose.yml'
        cls.base.write_text(yaml.safe_dump({'services': {
            name: {'image': 'alpine:3.22', 'network_mode': 'none',
                   'command': ['sh', '-c', f'echo {name}-line1; echo {name}-line2; sleep 600']}
            for name in ('backend', 'nginx')}}))
        (cls.directory / 'docker-compose.override.yml').write_text(yaml.safe_dump({'services': {
            name: {'labels': {'org.opencontainers.image.revision': '${DEPLOY_SHA:?SHA aprovado ausente}'}}
            for name in ('backend', 'nginx')}}))
        cls.addClassCleanup(cls.temp.cleanup)
        cls.addClassCleanup(cls.compose, 'down', '--remove-orphans')
        result = cls.compose('up', '-d')
        if result.returncode:
            raise AssertionError(result.stderr)
        for attempt in range(20):
            if all(f'{name}-line2' in cls.compose('logs').stdout for name in ('backend', 'nginx')):
                break
            time.sleep(0.2)
        else:
            raise AssertionError('A fixture não iniciou os dois logs')

    @classmethod
    def compose(cls, *args):
        return subprocess.run(['docker', 'compose', '-f', str(cls.base), *args],
                              cwd=cls.directory, env=cls.env, capture_output=True, text=True, timeout=90)

    def execute(self, lines):
        workflow = yaml.load((ROOT / '.github/workflows/debug-logs.yml').read_text(), Loader=yaml.BaseLoader)
        script = workflow['jobs']['logs']['steps'][0]['run']
        script = script.replace('cd /opt/vistoria-app', 'cd "' + str(self.directory) + '"')
        script = script.replace('${{ github.event.inputs.lines }}', str(lines))
        # Compose da VM interpola o modelo inteiro antes de ler logs. Algumas
        # versões locais ignoram labels em logs; validar o mesmo modelo torna
        # o contrato independente dessa diferença entre versões do cliente.
        for line in script.splitlines():
            words = shlex.split(line)
            if words[:2] == ['docker', 'compose'] and 'logs' in words:
                config = subprocess.run(words[:words.index('logs')] + ['config', '--quiet'],
                                        cwd=self.directory, env=self.env, capture_output=True, text=True)
                self.assertEqual(config.returncode, 0, config.stderr)
        return subprocess.run(['bash', '-e', '-c', script], env=self.env,
                              capture_output=True, text=True, timeout=30)

    def test_le_logs_de_backend_e_nginx_sem_sha_do_deploy(self):
        result = self.execute(100)
        self.assertEqual(result.returncode, 0, result.stderr)
        for name in ('backend', 'nginx'):
            self.assertIn(f'{name}-line1', result.stdout)
            self.assertIn(f'{name}-line2', result.stdout)

    def test_preserva_limite_de_linhas_em_ambos_os_servicos(self):
        result = self.execute(1)
        self.assertEqual(result.returncode, 0, result.stderr)
        for name in ('backend', 'nginx'):
            self.assertNotIn(f'{name}-line1', result.stdout)
            self.assertIn(f'{name}-line2', result.stdout)


if __name__ == '__main__':
    unittest.main()

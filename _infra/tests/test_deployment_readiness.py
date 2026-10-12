"""T43: readiness HTTP e revisão dos containers, sem inferência real."""
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
from threading import Thread
import unittest
import yaml

ROOT = Path(__file__).resolve().parents[2]
SCRIPT = ROOT / '_infra/scripts/check-deployment.py'
SHA = 'a' * 40


class DeploymentReadinessTest(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        binary = self.root / 'docker'
        binary.write_text('#!' + sys.executable + '\n' + '''import os, subprocess, sys
if sys.argv[1:4] == ['compose', 'ps', '-q']:
    print(sys.argv[-1] + '-container')
elif sys.argv[1] == 'inspect':
    service = sys.argv[-1].split('-')[0]
    state = 'exited' if service == os.environ.get('EXITED_SERVICE') else 'running'
    sha = 'b' * 40 if service == os.environ.get('MISMATCH_SERVICE') else 'a' * 40
    print(state + '|' + sha)
elif sys.argv[1:5] == ['compose', 'exec', '-T', 'backend']:
    if 'GEMINI_API_KEY' in sys.argv[-1]:
        if os.environ.get('TEST_AI_PROBE_FAILURE') == 'true':
            sys.exit(1)
        container_env = dict(os.environ)
        container_env['APP_IA_PROVIDER'] = os.environ.get('TEST_AI_PROVIDER', 'oci')
        container_env['GEMINI_API_KEY'] = (os.environ.get('GEMINI_API_KEY', 'test-only-key')
                                         if os.environ.get('TEST_AI_KEY_CONFIGURED') == 'true' else '')
        sys.exit(subprocess.run(sys.argv[5:], env=container_env).returncode)
    elif os.environ.get('UPLOADS_WRITABLE') == 'false':
        sys.exit(1)
else:
    sys.exit(9)
''')
        binary.chmod(0o755)
        self.env = {**os.environ, 'PATH': str(self.root) + ':' + os.environ['PATH'],
                    'QUALITY_RUN_URL': 'https://github.com/IA-Vistoria/vistoria-mvp/actions/runs/123'}
        self.env.pop('EXPECTED_IA_PROVIDER', None)
        self.api_status, self.login_status = 200, 200
        self.config = {'demoMode': False, 'googleClientId': ''}
        owner = self

        class Handler(BaseHTTPRequestHandler):
            def do_GET(self):
                api = self.path == '/api/config'
                self.send_response(owner.api_status if api else owner.login_status)
                self.send_header('Content-Type', 'application/json' if api else 'text/html')
                self.end_headers()
                self.wfile.write(json.dumps(owner.config).encode() if api else b'<html>Login</html>')

            def log_message(self, *args):
                pass

        self.server = ThreadingHTTPServer(('127.0.0.1', 0), Handler)
        self.thread = Thread(target=self.server.serve_forever, daemon=True)
        self.thread.start()
        self.addCleanup(self.close_server)

    def close_server(self):
        self.server.shutdown()
        self.server.server_close()
        self.thread.join()

    def execute(self):
        return subprocess.run([sys.executable, str(SCRIPT), str(self.root), SHA,
                               '--base-url', f'http://127.0.0.1:{self.server.server_port}',
                               '--attempts', '1', '--interval', '0'], env=self.env,
                              capture_output=True, text=True)

    def receipt(self):
        return json.loads((self.root / 'deployment-status.json').read_text())

    def test_pronto_registra_sha_servicos_http_e_execucao_qualidade(self):
        result = self.execute()
        self.assertEqual(result.returncode, 0, result.stderr)
        receipt = self.receipt()
        self.assertEqual(receipt['sha'], SHA)
        self.assertTrue(receipt['ready'])
        self.assertEqual(receipt['qualityRun'], self.env['QUALITY_RUN_URL'])
        for service in ('nginx', 'frontend', 'backend'):
            self.assertEqual(receipt['services'][service], {'state': 'running', 'sha': SHA})
        self.assertEqual(receipt['http'], {'api': {'status': 200, 'valid': True},
                                          'frontend': {'status': 200, 'valid': True}})
        self.assertEqual(receipt['storage'], {'writable': True})
        self.assertTrue(receipt['observedAt'].endswith('+00:00'))

    def test_servico_com_outro_sha_falha_sem_pronto_ficticio(self):
        self.env['MISMATCH_SERVICE'] = 'frontend'
        result = self.execute()
        self.assertNotEqual(result.returncode, 0)
        self.assertFalse(self.receipt()['ready'])
        self.assertEqual(self.receipt()['services']['frontend']['sha'], 'b' * 40)

    def test_container_caido_bloqueia_readiness(self):
        self.env['EXITED_SERVICE'] = 'backend'
        self.assertNotEqual(self.execute().returncode, 0)
        self.assertFalse(self.receipt()['ready'])
        self.assertEqual(self.receipt()['services']['backend']['state'], 'exited')

    def test_backend_sem_escrita_em_uploads_bloqueia_readiness(self):
        self.env['UPLOADS_WRITABLE'] = 'false'
        result = self.execute()

        self.assertNotEqual(result.returncode, 0)
        self.assertFalse(self.receipt()['ready'])
        self.assertEqual(self.receipt()['storage'], {'writable': False})

    def test_proxy_ou_frontend_indisponivel_bloqueia_readiness(self):
        for api, login in ((503, 200), (200, 503)):
            with self.subTest(api=api, login=login):
                self.api_status, self.login_status = api, login
                self.assertNotEqual(self.execute().returncode, 0)
                self.assertFalse(self.receipt()['ready'])
                self.assertEqual(self.receipt()['http']['api']['status'], api)
                self.assertEqual(self.receipt()['http']['frontend']['status'], login)

    def test_http_200_com_contrato_errado_nao_e_pronto(self):
        self.config = {'error': 'JWT_SECRET=sentinela-nao-publicar'}
        result = self.execute()
        self.assertNotEqual(result.returncode, 0)
        self.assertFalse(self.receipt()['ready'])
        self.assertEqual(self.receipt()['http']['api'], {'status': 200, 'valid': False})
        self.assertNotIn('sentinela-nao-publicar', result.stdout + result.stderr)
        self.assertNotIn('sentinela-nao-publicar', (self.root / 'deployment-status.json').read_text())

    def test_gemini_esperado_exige_provider_e_chave_sem_expor_segredo(self):
        self.env.update(EXPECTED_IA_PROVIDER='gemini', TEST_AI_PROVIDER='gemini',
                        TEST_AI_KEY_CONFIGURED='true', GEMINI_API_KEY='private-test-no-log')
        result = self.execute()
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertTrue(self.receipt()['ready'])
        self.assertEqual(self.receipt()['ia'], {'provider': 'gemini', 'keyConfigured': True})
        self.assertIn('IA configurada: gemini', result.stdout)
        self.assertNotIn('private-test-no-log', result.stdout + result.stderr +
                         (self.root / 'deployment-status.json').read_text())

    def test_provider_divergente_bloqueia_mesmo_com_http_saudavel(self):
        self.env.update(EXPECTED_IA_PROVIDER='gemini', TEST_AI_PROVIDER='oci',
                        TEST_AI_KEY_CONFIGURED='true')
        result = self.execute()
        self.assertNotEqual(result.returncode, 0)
        self.assertFalse(self.receipt()['ready'])
        self.assertEqual(self.receipt()['ia']['provider'], 'oci')
        self.assertTrue(all(probe['valid'] for probe in self.receipt()['http'].values()))

    def test_gemini_sem_chave_bloqueia_readiness(self):
        self.env.update(EXPECTED_IA_PROVIDER='gemini', TEST_AI_PROVIDER='gemini',
                        TEST_AI_KEY_CONFIGURED='false')
        self.assertNotEqual(self.execute().returncode, 0)
        self.assertFalse(self.receipt()['ready'])
        self.assertEqual(self.receipt()['ia'], {'provider': 'gemini', 'keyConfigured': False})

    def test_falha_na_consulta_do_provider_nao_aprova_deploy(self):
        self.env.update(EXPECTED_IA_PROVIDER='gemini', TEST_AI_PROBE_FAILURE='true')
        self.assertNotEqual(self.execute().returncode, 0)
        self.assertFalse(self.receipt()['ready'])

    def test_workflow_exige_provider_configurado_na_var(self):
        workflow = yaml.load((ROOT / '.github/workflows/deploy.yml').read_text(), Loader=yaml.BaseLoader)
        step = next(step for step in workflow['jobs']['deploy']['steps']
                    if 'check-deployment.py' in step.get('run', ''))
        self.assertEqual(step.get('env', {}).get('EXPECTED_IA_PROVIDER'), '${{ vars.APP_IA_PROVIDER }}')


if __name__ == '__main__':
    unittest.main()

"""QA-14/15/17/18: CI roda Oracle e todas as configurações E2E isoladas."""
import os
from pathlib import Path
import subprocess
import tempfile
import unittest
import yaml

ROOT = Path(__file__).resolve().parents[2]
SCRIPT = ROOT / 'scripts/check-browser.sh'


class BrowserPipelineTest(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        for name in ('scripts', '_frontend', 'bin'):
            (self.root / name).mkdir()
        self.marker = self.root / 'commands'
        self.env = {**os.environ, 'PATH': str(self.root / 'bin') + ':' + os.environ['PATH'],
                    'BROWSER_MARKER': str(self.marker), 'COMPOSE_PROJECT_NAME': 'vistoria-ci-test'}
        stack = self.root / 'scripts/e2e-stack.sh'
        stack.write_text('''#!/bin/sh
printf 'stack|%s|%s|%s|%s|%s\n' "$*" "$COMPOSE_PROJECT_NAME" "${APP_IA_MOCK_FAIL_ALL:-false}" "${E2E_SPRING_PROFILES:-demo,test,e2e}" "${E2E_GOOGLE_CLIENT_ID:-}" >> "$BROWSER_MARKER"
exit 0
''')
        stack.chmod(0o755)
        npx = self.root / 'bin/npx'
        npx.write_text('''#!/bin/sh
printf 'browser|%s|%s|%s|%s|%s\n' "$*" "$E2E_BASE_URL" "$E2E_FAILURE_BASE_URL" "$E2E_GOOGLE_BASE_URL" "$PLAYWRIGHT_BLOB_OUTPUT_DIR" >> "$BROWSER_MARKER"
if [ "${BROWSER_EXIT:-0}" != 0 ]; then exit "$BROWSER_EXIT"; fi
exit 0
''')
        npx.chmod(0o755)

    def execute(self):
        return subprocess.run(['bash', str(SCRIPT), str(self.root)], env=self.env,
                              capture_output=True, text=True)

    def test_tres_configuracoes_rodam_com_urls_dados_e_relatorios_isolados(self):
        result = self.execute()
        self.assertEqual(result.returncode, 0, result.stderr)
        lines = self.marker.read_text().splitlines()
        ups = [line for line in lines if line.startswith('stack|up|')]
        self.assertEqual(ups, ['stack|up|vistoria-ci-test|false|demo,test,e2e|',
                              'stack|up|vistoria-ci-test|true|demo,test,e2e|',
                              'stack|up|vistoria-ci-test|false|demo,e2e|e2e-client.apps.googleusercontent.com'])
        browsers = [line for line in lines if line.startswith('browser|')]
        self.assertEqual(len(browsers), 3)
        self.assertIn('/(?!auth-google\\.spec\\.ts$|relatorio-falha\\.spec\\.ts$)[^/]+\\.spec\\.ts$', browsers[0])
        self.assertIn('relatorio-falha.spec.ts --reporter=list,blob', browsers[1])
        self.assertIn('auth-google.spec.ts --reporter=list,blob', browsers[2])
        for suite, line in zip(('common', 'failure', 'google'), browsers):
            self.assertIn('|http://127.0.0.1:8180|http://127.0.0.1:8180|http://127.0.0.1:8180|', line)
            self.assertTrue(line.endswith('/quality-results/browser-' + suite))
        self.assertGreaterEqual(sum(line.startswith('stack|down|') for line in lines), 3)
        self.assertTrue(lines[-1].startswith('stack|down|'))

    def test_falha_browser_preserva_exit_code_limpa_e_bloqueia_suites_seguintes(self):
        self.env['BROWSER_EXIT'] = '27'
        result = self.execute()
        self.assertEqual(result.returncode, 27)
        lines = self.marker.read_text().splitlines()
        self.assertEqual(sum(line.startswith('browser|') for line in lines), 1)
        self.assertEqual(sum(line.startswith('stack|up|') for line in lines), 1)
        self.assertEqual(sum(line.startswith('stack|logs|') for line in lines), 1)
        self.assertTrue((self.root / 'quality-results/stack-common.log').exists())
        self.assertTrue(lines[-1].startswith('stack|down|vistoria-ci-test|'))

    def test_flaky_real_bloqueia_gate_e_controle_estavel_passa(self):
        frontend = self.root / '_frontend'
        (frontend / 'node_modules').symlink_to(ROOT / '_frontend/node_modules', target_is_directory=True)
        cases = frontend / 'e2e'
        cases.mkdir()
        config = frontend / 'playwright.config.cjs'
        config.write_text("module.exports = { testDir: './e2e', retries: 1, workers: 1 };\n")
        stable = "import { test, expect } from '@playwright/test';\ntest('entrada estavel do gate', () => {});\n"
        common = cases / 'jornada.spec.ts'
        common.write_text("import { test, expect } from '@playwright/test';\ntest('falha antes do retry', () => expect(test.info().retry).toBe(1));\n")
        for name in ('relatorio-falha.spec.ts', 'auth-google.spec.ts'):
            (cases / name).write_text(stable)
        self.env['PW_REAL_CLI'] = str(ROOT / '_frontend/node_modules/playwright/cli.js')
        self.env['PW_GATE_CONFIG'] = str(config)
        wrapper = self.root / 'bin/npx'
        wrapper.write_text('''#!/bin/sh
printf 'browser|%s\\n' "$*" >> "$BROWSER_MARKER"
shift
exec node "$PW_REAL_CLI" "$@" --config "$PW_GATE_CONFIG" --retries=1 --workers=1
''')
        wrapper.chmod(0o755)
        result = self.execute()
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertIn('1 flaky', result.stdout, result.stdout + result.stderr)
        lines = self.marker.read_text().splitlines()
        self.assertEqual(sum(line.startswith('browser|') for line in lines), 1)
        self.assertEqual(sum(line.startswith('stack|logs|') for line in lines), 1)
        self.assertTrue((self.root / 'quality-results/stack-common.log').exists())
        self.assertTrue(lines[-1].startswith('stack|down|'))
        common.write_text(stable)
        self.marker.unlink()
        control = self.execute()
        self.assertEqual(control.returncode, 0, control.stdout + control.stderr)
        lines = self.marker.read_text().splitlines()
        self.assertEqual(sum(line.startswith('browser|') for line in lines), 3)
        self.assertEqual(sum(line.startswith('stack|logs|') for line in lines), 0)

    def test_falha_oracle_nao_vira_sucesso_pelo_tee(self):
        backend = self.root / '_backend'
        backend.mkdir()
        wrapper = backend / 'mvnw'
        wrapper.write_text('#!/bin/sh\nexit 25\n')
        wrapper.chmod(0o755)
        (self.root / 'quality-results').mkdir()
        workflow = yaml.load((ROOT / '.github/workflows/quality.yml').read_text(), Loader=yaml.BaseLoader)
        oracle = next(s for s in workflow['jobs']['quality']['steps'] if '-Poracle-it' in s.get('run', ''))
        result = subprocess.run(['bash', '-c', oracle['run']], cwd=self.root, env=self.env,
                                capture_output=True, text=True)
        self.assertEqual(result.returncode, 25)
        self.assertTrue((self.root / 'quality-results/oracle.log').exists())

    def test_workflow_exige_oracle_browser_cleanup_e_artefatos(self):
        workflow = yaml.load((ROOT / '.github/workflows/quality.yml').read_text(), Loader=yaml.BaseLoader)
        job = workflow['jobs']['quality']
        steps = job['steps']
        oracle = next(s for s in steps if '-Poracle-it' in s.get('run', ''))
        self.assertIn('./mvnw -Poracle-it verify', oracle['run'])
        install = next(s for s in steps if 'playwright install' in s.get('run', ''))
        self.assertIn('--with-deps chromium', install['run'])
        browser = next(s for s in steps if 'check-browser.sh' in s.get('run', ''))
        self.assertNotIn('continue-on-error', browser)
        cleanup = next(s for s in steps if 'e2e-stack.sh down' in s.get('run', ''))
        self.assertEqual(cleanup['if'], 'always()')
        artifact = next(s for s in steps if s.get('uses', '').startswith('actions/upload-artifact@'))
        self.assertIn('quality-results/', artifact['with']['path'])
        self.assertEqual(artifact['if'], 'always()')
        self.assertEqual(job['env']['COMPOSE_PROJECT_NAME'], 'vistoria-ci-${{ github.run_id }}-${{ github.run_attempt }}')


if __name__ == '__main__':
    unittest.main()

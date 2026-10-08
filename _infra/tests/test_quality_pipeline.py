"""QA-17/18: falha de comando bloqueia sequência em executor isolado."""
import os
from pathlib import Path
import subprocess
import tempfile
import unittest

import yaml

ROOT = Path(__file__).resolve().parents[2]
SCRIPT = ROOT / 'scripts/check-quality.sh'


class QualityPipelineTest(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        for name in ('_backend', '_frontend', 'bin'):
            (self.root / name).mkdir()
        self.marker = self.root / 'commands'
        self.env = {**os.environ, 'PATH': str(self.root / 'bin') + ':' + os.environ['PATH'],
                    'QUALITY_MARKER': str(self.marker)}
        self.stub(self.root / '_backend/mvnw', 'mvnw')
        for name in ('npm', 'npx', 'python3'):
            self.stub(self.root / 'bin' / name, name)

    def stub(self, path, name):
        path.write_text('#!/bin/sh\nprintf "%s|%s|%s\\n" "' + name + '" "$*" "${NEXT_PUBLIC_API_URL:-unset}" >> "$QUALITY_MARKER"\n'
                        + ('exit "${BACKEND_EXIT:-0}"\n' if name == 'mvnw' else 'exit 0\n'))
        path.chmod(0o755)

    def execute(self):
        return subprocess.run(['bash', str(SCRIPT), str(self.root)], env=self.env,
                              capture_output=True, text=True)

    def test_falha_backend_produz_exit_vermelho_e_nao_executa_etapas_seguintes(self):
        self.env['BACKEND_EXIT'] = '23'
        result = self.execute()
        self.assertEqual(result.returncode, 23)
        self.assertEqual(self.marker.read_text().splitlines(), ['mvnw|verify|unset'])

    def test_fluxo_verde_executa_build_tipos_lint_testes_e_ambas_bases(self):
        result = self.execute()
        self.assertEqual(result.returncode, 0, result.stderr)
        lines = self.marker.read_text().splitlines()
        self.assertIn('mvnw|verify|unset', lines)
        self.assertIn('npm|run lint|unset', lines)
        self.assertIn('npx|tsc --noEmit|unset', lines)
        self.assertIn('npm|test|http://localhost:8080/api', lines)
        self.assertIn('npm|test|/api', lines)
        self.assertIn('npm|run build|/api', lines)
        self.assertTrue(any(line.startswith('python3|-m unittest discover -s _infra/tests') for line in lines))

    def test_checkout_limpo_gera_tipos_antes_de_tsc(self):
        self.env['QUALITY_TYPES'] = str(self.root / '_frontend/types-generated')
        npx = self.root / 'bin/npx'
        npx.write_text('#!/bin/sh\nprintf "%s|%s|%s\\n" npx "$*" "${NEXT_PUBLIC_API_URL:-unset}" >> "$QUALITY_MARKER"\nif [ "$*" = "next typegen" ]; then\n  : > "$QUALITY_TYPES"\nelif [ "$*" = "tsc --noEmit" ] && [ ! -f "$QUALITY_TYPES" ]; then\n  exit 42\nfi\n')
        npx.chmod(0o755)
        result = self.execute()
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertTrue(Path(self.env['QUALITY_TYPES']).exists())
        lines = self.marker.read_text().splitlines()
        self.assertLess(lines.index('npx|next typegen|unset'), lines.index('npx|tsc --noEmit|unset'))

    def test_falha_typegen_bloqueia_tsc_testes_e_build(self):
        npx = self.root / 'bin/npx'
        npx.write_text('#!/bin/sh\nprintf "%s|%s|%s\\n" npx "$*" "${NEXT_PUBLIC_API_URL:-unset}" >> "$QUALITY_MARKER"\n[ "$*" = "next typegen" ] && exit 31\nexit 0\n')
        npx.chmod(0o755)
        result = self.execute()
        self.assertEqual(result.returncode, 31)
        lines = self.marker.read_text().splitlines()
        self.assertEqual(lines[-1], 'npx|next typegen|unset')
        self.assertNotIn('npx|tsc --noEmit|unset', lines)
        self.assertFalse(any('npm|test|' in line or 'npm|run build|' in line for line in lines))

    def test_workflow_isolado_sem_secrets_e_publica_relatorios_mesmo_em_falha(self):
        path = ROOT / '.github/workflows/quality.yml'
        content = path.read_text()
        workflow = yaml.load(content, Loader=yaml.BaseLoader)
        self.assertIn('pull_request', workflow['on'])
        self.assertEqual(workflow['jobs']['quality']['runs-on'], 'ubuntu-24.04')
        self.assertNotIn('secrets.', content)
        self.assertNotIn('self-hosted', content)
        uploads = [s for s in workflow['jobs']['quality']['steps'] if s.get('uses', '').startswith('actions/upload-artifact@')]
        self.assertEqual(len(uploads), 1)
        self.assertEqual(uploads[0]['if'], 'always()')
        self.assertEqual(workflow['permissions'], {'contents': 'read'})


if __name__ == '__main__':
    unittest.main()

"""Configuração Gemini privada: workflow → .env → container sem rede."""
import os
from pathlib import Path
import re
import subprocess
import sys
import tempfile
import unittest

import yaml

ROOT = Path(__file__).resolve().parents[2]
SCRIPT = ROOT / '_infra/scripts/update-deploy-env.py'
GEMINI = {'APP_IA_PROVIDER': 'gemini', 'GEMINI_API_KEY': "test-only$literal'key",
          'GEMINI_MODEL_ID': 'gemini-3.8-flash'}


class GeminiDeployTest(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.path = Path(self.temp.name) / '.env'
        self.path.write_text('JWT_SECRET=test-only-jwt\nDB_PASSWORD=test-only-db\nAPP_DEMO_MODE=false\n')
        managed = ('GOOGLE_CLIENT_ID', 'DB_URL', 'DB_USERNAME', 'DB_PASSWORD', 'DB_DRIVER',
                   'JPA_PLATFORM', 'FLYWAY_LOCATIONS', 'CORS_ALLOWED_ORIGINS', *GEMINI)
        self.env = {key: value for key, value in os.environ.items()
                    if key not in managed and not key.startswith('PASSWORD_RECOVERY_')}

    def update(self, values, *options):
        return subprocess.run([sys.executable, str(SCRIPT), str(self.path), *options],
                              env={**self.env, **values}, capture_output=True, text=True)

    def consumer(self):
        compose = Path(self.temp.name) / 'compose.yml'
        compose.write_text('services:\n  backend:\n    image: alpine:3.22\n    network_mode: none\n    env_file: .env\n')
        result = subprocess.run(['docker', 'compose', '-f', str(compose), 'run', '--rm',
                                 '--no-deps', 'backend', 'env'], env=self.env,
                                capture_output=True, text=True)
        self.assertEqual(result.returncode, 0, result.stderr)
        return dict(line.split('=', 1) for line in result.stdout.splitlines() if '=' in line)

    def workflow_values(self):
        workflow = yaml.load((ROOT / '.github/workflows/deploy.yml').read_text(), Loader=yaml.BaseLoader)
        step = next(step for step in workflow['jobs']['deploy']['steps']
                    if 'update-deploy-env.py' in step.get('run', ''))
        contexts = {'vars': {**GEMINI, 'GEMINI_API_KEY': 'wrong-public-value'},
                    'secrets': {'GEMINI_API_KEY': GEMINI['GEMINI_API_KEY']}}
        values = {}
        for key in GEMINI:
            expression = step['env'].get(key, '')
            match = re.fullmatch(r'\$\{\{ (vars|secrets)\.([A-Z_]+) \}\}', expression)
            self.assertIsNotNone(match, f'{key} não encaminhado pelo workflow')
            values[key] = contexts[match[1]][match[2]]
        return values

    def assert_rejected_without_write(self, values, secret=GEMINI['GEMINI_API_KEY'], *options):
        before = self.path.read_bytes()
        result = self.update(values, *options)
        self.assertNotEqual(result.returncode, 0)
        self.assertEqual(self.path.read_bytes(), before)
        self.assertNotIn(secret, result.stdout + result.stderr)

    def test_workflow_entrega_secret_literal_ao_container_preservando_banco_e_jwt(self):
        result = self.update(self.workflow_values())
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stdout + result.stderr, '')
        config = self.consumer()
        for key, expected in GEMINI.items():
            with self.subTest(key=key):
                self.assertEqual(config.get(key), expected)
        self.assertEqual(config['JWT_SECRET'], 'test-only-jwt')
        self.assertEqual(config['DB_PASSWORD'], 'test-only-db')
        self.assertEqual(config['APP_DEMO_MODE'], 'false')

    def test_secret_e_modelo_ausentes_ou_vazios_preservam_configuracao_privada(self):
        self.path.write_text('JWT_SECRET=test-only-jwt\nDB_PASSWORD=test-only-db\n'
                             'APP_IA_PROVIDER=gemini\nGEMINI_API_KEY=stored-test-only\n'
                             'GEMINI_MODEL_ID=gemini-3.8-flash\n')
        for values in ({}, {key: '' for key in GEMINI}, {'APP_IA_PROVIDER': 'gemini'}):
            with self.subTest(keys=list(values)):
                self.assertEqual(self.update(values).returncode, 0)
                config = self.consumer()
                self.assertEqual(config['GEMINI_API_KEY'], 'stored-test-only')
                self.assertEqual(config['GEMINI_MODEL_ID'], GEMINI['GEMINI_MODEL_ID'])
                self.assertEqual(config['DB_PASSWORD'], 'test-only-db')

    def test_ativacao_sem_chave_ou_so_espacos_falha_antes_de_gravar(self):
        for key in ('', '   '):
            with self.subTest(blank=len(key)):
                self.assert_rejected_without_write({'APP_IA_PROVIDER': 'gemini', 'GEMINI_API_KEY': key})

    def test_configuracao_incompleta_persistida_bloqueia_update_e_check(self):
        self.path.write_text('APP_IA_PROVIDER=gemini\n')
        self.assert_rejected_without_write({})
        self.assert_rejected_without_write({'APP_IA_PROVIDER': 'oci'}, GEMINI['GEMINI_API_KEY'], '--check')

    def test_multiline_na_chave_nao_expoe_segredo_nem_muta_arquivo(self):
        for suffix in ('\nsecond', '\rsecond'):
            with self.subTest(separator=repr(suffix[:1])):
                self.assert_rejected_without_write({**GEMINI, 'GEMINI_API_KEY': 'private-test' + suffix},
                                                   'private-test')

    def test_modelo_invalido_nao_grava_nem_expoe_chave(self):
        for model in ('models/gemini-3.8-flash', '../bad', 'a' * 102):
            with self.subTest(model_length=len(model)):
                self.assert_rejected_without_write({**GEMINI, 'GEMINI_MODEL_ID': model})

    def test_rollback_explicito_oci_preserva_chave_existente(self):
        self.path.write_text('APP_IA_PROVIDER=gemini\nGEMINI_API_KEY=stored-test-only\n')
        self.assertEqual(self.update({'APP_IA_PROVIDER': 'oci', 'GEMINI_API_KEY': ''}).returncode, 0)
        config = self.consumer()
        self.assertEqual(config['APP_IA_PROVIDER'], 'oci')
        self.assertEqual(config['GEMINI_API_KEY'], 'stored-test-only')

    def test_atualizacao_idempotente_deduplica_chaves_e_restringe_permissao(self):
        self.path.write_text('JWT_SECRET=test-only-jwt\nAPP_IA_PROVIDER=oci\nAPP_IA_PROVIDER=oci\n'
                             'GEMINI_API_KEY=old-test-only\nGEMINI_API_KEY=old-test-only\n')
        self.assertEqual(self.update(GEMINI).returncode, 0)
        first = self.path.read_bytes()
        for key in GEMINI:
            self.assertEqual(first.count((key + '=').encode()), 1)
        self.assertEqual(self.path.stat().st_mode & 0o777, 0o600)
        self.assertEqual(self.update(GEMINI).returncode, 0)
        self.assertEqual(self.path.read_bytes(), first)


if __name__ == '__main__':
    unittest.main()

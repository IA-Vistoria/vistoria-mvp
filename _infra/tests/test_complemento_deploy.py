"""Complemento fotográfico: a chave chega do workflow ao container e só liga explicitamente."""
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
CHAVE = 'APP_CAPTURA_COMPLEMENTO_ENABLED'


class ComplementoDeployTest(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.path = Path(self.temp.name) / '.env'
        self.path.write_text('JWT_SECRET=test-only-jwt\nDB_PASSWORD=test-only-db\n')
        managed = ('GOOGLE_CLIENT_ID', 'DB_URL', 'DB_USERNAME', 'DB_PASSWORD', 'DB_DRIVER', 'JPA_PLATFORM',
                   'FLYWAY_LOCATIONS', 'CORS_ALLOWED_ORIGINS', 'APP_IA_PROVIDER', 'GEMINI_API_KEY',
                   'GEMINI_MODEL_ID', CHAVE)
        self.env = {key: value for key, value in os.environ.items()
                    if key not in managed and not key.startswith('PASSWORD_RECOVERY_')}

    def update(self, values):
        return subprocess.run([sys.executable, str(SCRIPT), str(self.path)],
                              env={**self.env, **values}, capture_output=True, text=True)

    def test_variavel_true_entra_no_env(self):
        result = self.update({CHAVE: 'true'})
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertIn(f'{CHAVE}=true\n', self.path.read_text())

    def test_variavel_ausente_ou_vazia_nao_muda_o_que_ja_esta_configurado(self):
        self.path.write_text(self.path.read_text() + f'{CHAVE}=true\n')
        for valor in ({}, {CHAVE: ''}):
            with self.subTest(valor=valor):
                result = self.update(valor)
                self.assertEqual(result.returncode, 0, result.stderr)
                self.assertEqual(self.path.read_text().count(f'{CHAVE}=true\n'), 1)

    def test_desligar_e_explicito(self):
        self.path.write_text(self.path.read_text() + f'{CHAVE}=true\n')
        result = self.update({CHAVE: 'false'})
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertIn(f'{CHAVE}=false\n', self.path.read_text())
        self.assertNotIn(f'{CHAVE}=true', self.path.read_text())

    def test_valor_que_nao_e_booleano_e_recusado_sem_gravar(self):
        antes = self.path.read_bytes()
        result = self.update({CHAVE: 'sim'})
        self.assertNotEqual(result.returncode, 0)
        self.assertEqual(self.path.read_bytes(), antes)

    def test_workflow_encaminha_a_variavel_publica(self):
        workflow = yaml.load((ROOT / '.github/workflows/deploy.yml').read_text(), Loader=yaml.BaseLoader)
        step = next(step for step in workflow['jobs']['deploy']['steps']
                    if 'update-deploy-env.py' in step.get('run', ''))
        self.assertRegex(step['env'].get(CHAVE, ''), r'^\$\{\{ vars\.' + CHAVE + r' \}\}$')

    def test_compose_entrega_ao_backend_com_padrao_desligado(self):
        compose = yaml.safe_load((ROOT / 'docker-compose.yml').read_text())
        valor = compose['services']['backend']['environment'].get(CHAVE, '')
        self.assertEqual(valor, '${' + CHAVE + ':-false}')


if __name__ == '__main__':
    unittest.main()

"""QA-04: o .env gerado deve permitir a origem real e preservar segredos."""
import os
import jinja2
import yaml
from pathlib import Path
import subprocess
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[2]
SCRIPT = ROOT / '_infra/scripts/update-deploy-env.py'


class DeployEnvTest(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.file = Path(self.temp.name) / '.env'
        self.file.write_text('JWT_SECRET=sentinela-jwt\nAPP_DEMO_MODE=false\nDB_PASSWORD=anterior\n')
        self.env = {key: value for key, value in os.environ.items() if key not in (
            'CORS_ALLOWED_ORIGINS', 'DB_PASSWORD', 'DB_URL', 'DB_USERNAME', 'DB_DRIVER',
            'JPA_PLATFORM', 'FLYWAY_LOCATIONS', 'GOOGLE_CLIENT_ID')}

    def run_script(self):
        subprocess.run(['python3', str(SCRIPT), str(self.file)], env=self.env, check=True)

    def test_default_inclui_origem_real_sem_wildcard(self):
        self.run_script()
        self.assertIn('CORS_ALLOWED_ORIGINS=https://vistoria-app.com,https://www.vistoria-app.com\n', self.file.read_text())
        self.assertNotIn('CORS_ALLOWED_ORIGINS=*', self.file.read_text())

    def test_redeploy_idempotente_preserva_config_nao_gerenciada(self):
        self.env['DB_PASSWORD'] = 'novo-teste'
        self.run_script()
        first = self.file.read_bytes()
        self.run_script()
        self.assertEqual(first, self.file.read_bytes())
        self.assertIn(b'JWT_SECRET=sentinela-jwt\nAPP_DEMO_MODE=false\n', first)
        self.assertEqual(first.count(b'DB_PASSWORD='), 1)

    def test_valor_literal_e_permissao_restrita(self):
        self.env['DB_PASSWORD'] = "a|b&c$nao-expandir'ultimo"
        self.run_script()
        self.assertIn("DB_PASSWORD='a|b&c$nao-expandir\\'ultimo'\n", self.file.read_text())
        self.assertEqual(self.file.stat().st_mode & 0o777, 0o600)

    def test_chaves_ausentes_nao_apagam_senha_existente(self):
        self.run_script()
        self.assertIn('DB_PASSWORD=anterior\n', self.file.read_text())

    def test_origem_explicita_substitui_default(self):
        self.env['CORS_ALLOWED_ORIGINS'] = 'https://vistoria-app.com,http://localhost:3000'
        self.run_script()
        self.assertIn('CORS_ALLOWED_ORIGINS=https://vistoria-app.com,http://localhost:3000\n', self.file.read_text())
        self.assertNotIn('https://www.vistoria-app.com', self.file.read_text())

    def test_ansible_env_utiliza_o_mesmo_default_cors(self):
        defaults = yaml.safe_load((ROOT / '_infra/ansible/roles/app/defaults/main.yml').read_text())
        template = jinja2.Environment(undefined=jinja2.StrictUndefined).from_string(
            (ROOT / '_infra/ansible/roles/app/templates/.env.j2').read_text())
        defaults['app_jwt_secret'] = 'somente-teste'
        rendered = template.render(**defaults)
        cors = next(line for line in rendered.splitlines() if line.startswith('CORS_ALLOWED_ORIGINS='))
        self.assertEqual(cors, 'CORS_ALLOWED_ORIGINS=https://vistoria-app.com,https://www.vistoria-app.com')

    def test_compose_recebe_senha_literal_sem_interpolar(self):
        self.env['DB_PASSWORD'] = "a|b&c$nao-expandir'ultimo"
        self.run_script()
        compose = Path(self.temp.name) / 'compose.yml'
        compose.write_text('services:\n  backend:\n    image: alpine:3.22\n    network_mode: none\n    environment:\n      DB_PASSWORD: ${DB_PASSWORD}\n')
        result = subprocess.run(['docker', 'compose', '--env-file', str(self.file), '-f',
                                 str(compose), 'run', '--rm', '--no-deps', 'backend', 'printenv', 'DB_PASSWORD'],
                                env={key: value for key, value in self.env.items() if key != 'DB_PASSWORD'},
                                check=True, capture_output=True, text=True)
        self.assertEqual(result.stdout.rstrip('\n'), self.env['DB_PASSWORD'])


if __name__ == '__main__':
    unittest.main()

"""QA-21/22: configuração real de implantação do SMTP, sem envio externo."""
import os
from pathlib import Path
import subprocess
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[2]
SCRIPT = ROOT / '_infra/scripts/update-deploy-env.py'
RECOVERY = {
    'PASSWORD_RECOVERY_SMTP_ENABLED': 'true',
    'PASSWORD_RECOVERY_SMTP_HOST': 'smtp.provider.test',
    'PASSWORD_RECOVERY_SMTP_PORT': '587',
    'PASSWORD_RECOVERY_SMTP_USERNAME': 'smtp-test-user',
    'PASSWORD_RECOVERY_SMTP_PASSWORD': "test-only$literal'back\\slash",
    'PASSWORD_RECOVERY_SMTP_FROM': 'recuperacao@vistoria.test',
    'PASSWORD_RECOVERY_PUBLIC_URL': 'https://vistoria.test',
    'PASSWORD_RECOVERY_TRUSTED_PROXY_CIDRS': '172.29.0.2/32',
    'PASSWORD_RECOVERY_SMTP_AUTH': 'true',
    'PASSWORD_RECOVERY_SMTP_STARTTLS': 'true',
}


class SmtpDeployEnvTest(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.path = Path(self.temp.name) / '.env'
        self.path.write_text('JWT_SECRET=test-only-jwt\nAPP_DEMO_MODE=false\n')
        self.env = {key: value for key, value in os.environ.items()
                    if not key.startswith('PASSWORD_RECOVERY_')}

    def update(self, values, *options):
        return subprocess.run(['python3', str(SCRIPT), str(self.path), *options],
                              env={**self.env, **values}, capture_output=True, text=True)

    def consumer(self):
        compose = Path(self.temp.name) / 'compose.yml'
        compose.write_text('services:\n  backend:\n    image: alpine:3.22\n    network_mode: none\n    env_file: .env\n')
        result = subprocess.run(['docker', 'compose', '-f', str(compose), 'run', '--rm', '--no-deps', 'backend', 'env'],
                                env=self.env, capture_output=True, text=True, check=True)
        return dict(line.split('=', 1) for line in result.stdout.splitlines() if '=' in line)

    def test_configuracao_completa_chega_literal_ao_container_sem_saida(self):
        result = self.update(RECOVERY)
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stdout, '')
        self.assertEqual(result.stderr, '')
        config = self.consumer()
        for key, expected in RECOVERY.items():
            with self.subTest(key=key):
                self.assertEqual(config.get(key), expected)
        self.assertEqual(config['JWT_SECRET'], 'test-only-jwt')
        self.assertEqual(self.path.stat().st_mode & 0o777, 0o600)
        first = self.path.read_bytes()
        self.assertEqual(self.update(RECOVERY).returncode, 0)
        self.assertEqual(self.path.read_bytes(), first)

    def test_valores_ausentes_ou_vazios_preservam_smtp_manual(self):
        self.path.write_text('JWT_SECRET=test-only-jwt\n' + '\n'.join(
            f'{key}={value}' for key, value in RECOVERY.items()
            if key != 'PASSWORD_RECOVERY_SMTP_PASSWORD') + '\nPASSWORD_RECOVERY_SMTP_PASSWORD=manual-only\n')
        before = self.path.read_bytes()
        self.assertEqual(self.update({key: '' for key in RECOVERY}).returncode, 0)
        self.assertEqual(self.path.read_bytes(), before + b'CORS_ALLOWED_ORIGINS=https://vistoria-app.com,https://www.vistoria-app.com\n')
        self.assertEqual(self.consumer()['PASSWORD_RECOVERY_SMTP_PASSWORD'], 'manual-only')

    def test_ativacao_incompleta_falha_antes_de_gravar_sem_expor_valores(self):
        for missing in ('PASSWORD_RECOVERY_SMTP_HOST', 'PASSWORD_RECOVERY_SMTP_USERNAME',
                        'PASSWORD_RECOVERY_SMTP_PASSWORD', 'PASSWORD_RECOVERY_SMTP_FROM',
                        'PASSWORD_RECOVERY_PUBLIC_URL', 'PASSWORD_RECOVERY_TRUSTED_PROXY_CIDRS'):
            with self.subTest(missing=missing):
                values = {key: value for key, value in RECOVERY.items() if key != missing}
                before = self.path.read_bytes()
                result = self.update(values)
                self.assertNotEqual(result.returncode, 0)
                self.assertEqual(self.path.read_bytes(), before)
                self.assertNotIn(RECOVERY['PASSWORD_RECOVERY_SMTP_PASSWORD'], result.stdout + result.stderr)

    def test_configuracao_insegura_nao_habilita_smtp(self):
        for key, value in (('PASSWORD_RECOVERY_PUBLIC_URL', 'http://vistoria.test'),
                           ('PASSWORD_RECOVERY_SMTP_AUTH', 'false'),
                           ('PASSWORD_RECOVERY_SMTP_STARTTLS', 'false')):
            with self.subTest(key=key):
                before = self.path.read_bytes()
                result = self.update({**RECOVERY, key: value})
                self.assertNotEqual(result.returncode, 0)
                self.assertEqual(self.path.read_bytes(), before)

    def test_desativado_nao_exige_credenciais(self):
        self.assertEqual(self.update({'PASSWORD_RECOVERY_SMTP_ENABLED': 'false'}).returncode, 0)
        self.assertEqual(self.consumer().get('PASSWORD_RECOVERY_SMTP_ENABLED'), 'false')
        self.assertNotIn('PASSWORD_RECOVERY_SMTP_PASSWORD', self.consumer())

    def test_configuracao_invalida_persistida_bloqueia_redeploy(self):
        self.path.write_text('PASSWORD_RECOVERY_SMTP_ENABLED=true\nPASSWORD_RECOVERY_SMTP_PASSWORD=manual-secret-only\n')
        before = self.path.read_bytes()
        result = self.update({})
        self.assertNotEqual(result.returncode, 0)
        self.assertEqual(self.path.read_bytes(), before)
        self.assertNotIn('manual-secret-only', result.stdout + result.stderr)

    def test_quebra_de_linha_na_senha_nao_muta_arquivo_nem_expoe_segredo(self):
        before = self.path.read_bytes()
        result = self.update({**RECOVERY, 'PASSWORD_RECOVERY_SMTP_PASSWORD': 'secret-only\nsecond-line'})
        self.assertNotEqual(result.returncode, 0)
        self.assertEqual(self.path.read_bytes(), before)
        self.assertNotIn('secret-only', result.stdout + result.stderr)

    def test_check_valida_arquivo_sem_regravar_ou_considerar_ambiente(self):
        self.path.write_text('PASSWORD_RECOVERY_SMTP_ENABLED=false\nCORS_ALLOWED_ORIGINS=https://custom.test\n')
        before = self.path.read_bytes()
        result = self.update({'PASSWORD_RECOVERY_SMTP_ENABLED': 'true'}, '--check')
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(self.path.read_bytes(), before)

    def test_check_rejeita_ativacao_persistida_incompleta(self):
        self.path.write_text('PASSWORD_RECOVERY_SMTP_ENABLED=true\n')
        before = self.path.read_bytes()
        self.assertNotEqual(self.update({}, '--check').returncode, 0)
        self.assertEqual(self.path.read_bytes(), before)


if __name__ == '__main__':
    unittest.main()

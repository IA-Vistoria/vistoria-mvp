"""QA-21/22: configuração real de implantação do SMTP, sem envio externo."""
import os
import base64
from pathlib import Path
import re
import subprocess
import tempfile
import unittest
import jinja2
import yaml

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
                                env=self.env, capture_output=True, text=True)
        self.assertEqual(result.returncode, 0, result.stderr)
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

    def workflow_values(self, variables, secrets):
        workflow = yaml.load((ROOT / '.github/workflows/deploy.yml').read_text(), Loader=yaml.BaseLoader)
        step = next(step for step in workflow['jobs']['deploy']['steps']
                    if 'update-deploy-env.py' in step.get('run', ''))
        values = {}
        for key, expression in step['env'].items():
            match = re.fullmatch(r'\$\{\{ (vars|secrets)\.([A-Z_]+) \}\}', expression)
            self.assertIsNotNone(match)
            context = variables if match[1] == 'vars' else secrets
            values[key] = context.get(match[2], '')
        return values

    def ansible_render(self, configured, existing=b''):
        defaults = yaml.safe_load((ROOT / '_infra/ansible/roles/app/defaults/main.yml').read_text())
        defaults.update(app_jwt_secret='test-only-jwt', app_password_recovery_env=configured,
                        app_existing_env={'content': base64.b64encode(existing).decode()})
        environment = jinja2.Environment(undefined=jinja2.StrictUndefined)
        environment.filters['b64decode'] = lambda value: base64.b64decode(value).decode()
        tasks = yaml.safe_load((ROOT / '_infra/ansible/roles/app/tasks/main.yml').read_text())
        task = next(task for task in tasks if task.get('ansible.builtin.template', {}).get('src') == '.env.j2')
        expression = task.get('vars', {}).get('app_existing_env_lines', '{{ [] }}')
        defaults['app_existing_env_lines'] = environment.compile_expression(expression[2:-2])(**defaults)
        template = environment.from_string((ROOT / '_infra/ansible/roles/app/templates/.env.j2').read_text())
        return template.render(**defaults)

    def test_workflow_encaminha_vars_e_secrets_ao_consumer(self):
        secrets = {key: RECOVERY[key] for key in ('PASSWORD_RECOVERY_SMTP_USERNAME', 'PASSWORD_RECOVERY_SMTP_PASSWORD')}
        variables = {**RECOVERY, 'PASSWORD_RECOVERY_SMTP_USERNAME': 'wrong-public-user',
                     'PASSWORD_RECOVERY_SMTP_PASSWORD': 'wrong-public-secret'}
        result = self.update(self.workflow_values(variables, secrets))
        self.assertEqual(result.returncode, 0, result.stderr)
        config = self.consumer()
        for key, expected in RECOVERY.items():
            with self.subTest(key=key):
                self.assertEqual(config.get(key), expected)

    def test_workflow_sem_vars_preserva_configuracao_manual(self):
        self.assertEqual(self.update(RECOVERY).returncode, 0)
        self.assertEqual(self.update(self.workflow_values({}, {})).returncode, 0)
        config = self.consumer()
        for key, expected in RECOVERY.items():
            with self.subTest(key=key):
                self.assertEqual(config.get(key), expected)

    def test_ansible_config_explicita_chega_literal_ao_consumer(self):
        self.path.write_text(self.ansible_render(RECOVERY))
        result = self.update({}, '--check')
        self.assertEqual(result.returncode, 0, result.stderr)
        config = self.consumer()
        for key, expected in RECOVERY.items():
            with self.subTest(key=key):
                self.assertEqual(config.get(key), expected)

    def test_ansible_ausencias_preservam_smtp_privado_existente(self):
        self.assertEqual(self.update(RECOVERY).returncode, 0)
        self.path.write_text(self.ansible_render({key: '' for key in RECOVERY}, self.path.read_bytes()))
        config = self.consumer()
        for key, expected in RECOVERY.items():
            with self.subTest(key=key):
                self.assertEqual(config.get(key), expected)

    def test_ansible_defaults_nao_habilitam_envio(self):
        self.path.write_text(self.ansible_render({}))
        self.assertEqual(self.update({}, '--check').returncode, 0)
        self.assertEqual(self.consumer().get('PASSWORD_RECOVERY_SMTP_ENABLED', 'false'), 'false')

    def test_ansible_credencial_multiline_e_config_incompleta_nao_passam_check(self):
        for values in ({**RECOVERY, 'PASSWORD_RECOVERY_SMTP_PASSWORD': 'private-test\nsecond-line'},
                       {'PASSWORD_RECOVERY_SMTP_ENABLED': 'true'}):
            with self.subTest(multiline='PASSWORD_RECOVERY_SMTP_PASSWORD' in values):
                self.path.write_text(self.ansible_render(values))
                before = self.path.read_bytes()
                result = self.update({}, '--check')
                self.assertNotEqual(result.returncode, 0)
                self.assertEqual(self.path.read_bytes(), before)
                self.assertNotIn('private-test', result.stdout + result.stderr)

    def test_senha_com_barra_final_ou_antes_de_aspas_permanece_literal(self):
        for password in ('test-final\\', "test-before\\'quote", 'test-double"quote$literal'):
            with self.subTest(password_case=len(password)):
                values = {**RECOVERY, 'PASSWORD_RECOVERY_SMTP_PASSWORD': password}
                self.assertEqual(self.update(values).returncode, 0)
                self.assertEqual(self.consumer()['PASSWORD_RECOVERY_SMTP_PASSWORD'], password)
                self.path.write_text(self.ansible_render(values))
                self.assertEqual(self.update({}, '--check').returncode, 0)
                self.assertEqual(self.consumer()['PASSWORD_RECOVERY_SMTP_PASSWORD'], password)

    def test_ansible_le_config_privada_e_valida_antes_de_subir(self):
        tasks = yaml.safe_load((ROOT / '_infra/ansible/roles/app/tasks/main.yml').read_text())
        rendered = next(i for i, task in enumerate(tasks) if task.get('ansible.builtin.template', {}).get('src') == '.env.j2')
        slurp = next((i for i, task in enumerate(tasks) if task.get('ansible.builtin.slurp', {}).get('src') == '{{ app_deploy_dir }}/.env'), None)
        self.assertIsNotNone(slurp)
        self.assertLess(slurp, rendered)
        self.assertEqual(tasks[slurp]['register'], 'app_existing_env')
        self.assertTrue(tasks[slurp]['no_log'])
        self.assertTrue(tasks[rendered]['no_log'])
        self.assertEqual(tasks[rendered]['ansible.builtin.template']['mode'], '0600')
        validated = next((i for i, task in enumerate(tasks) if '--check' in task.get('ansible.builtin.command', {}).get('cmd', '')), None)
        self.assertIsNotNone(validated)
        startup = next(i for i, task in enumerate(tasks) if 'up -d --build' in task.get('ansible.builtin.command', {}).get('cmd', ''))
        self.assertLess(rendered, validated)
        self.assertLess(validated, startup)
        self.assertTrue(tasks[validated]['no_log'])


if __name__ == '__main__':
    unittest.main()

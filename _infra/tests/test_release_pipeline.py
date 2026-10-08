"""QA-17/20: somente o SHA aprovado pode chegar à VM e ficar pronto."""
import json
import os
from pathlib import Path
import subprocess
import tempfile
from types import SimpleNamespace
import unittest
import yaml

ROOT = Path(__file__).resolve().parents[2]
WORKFLOW = yaml.load((ROOT / '.github/workflows/deploy.yml').read_text(), Loader=yaml.BaseLoader)
CHECKOUT = ROOT / '_infra/scripts/checkout-release.sh'


class ReleaseWorkflowTest(unittest.TestCase):
    def allowed(self, **changes):
        run = dict(conclusion='success', event='push', head_branch='main',
                   head_repository=SimpleNamespace(full_name='IA-Vistoria/vistoria-mvp'))
        run.update(changes)
        github = SimpleNamespace(repository='IA-Vistoria/vistoria-mvp',
                                 event=SimpleNamespace(workflow_run=SimpleNamespace(**run)))
        condition = WORKFLOW['jobs']['deploy']['if'].strip().removeprefix('${{').removesuffix('}}')
        return eval(condition.replace('&&', ' and '), {'__builtins__': {}}, {'github': github})

    def test_trigger_exclusivo_da_qualidade_concluida_na_main(self):
        quality = yaml.load((ROOT / '.github/workflows/quality.yml').read_text(), Loader=yaml.BaseLoader)
        self.assertEqual(WORKFLOW['on'], {'workflow_run': {
            'workflows': [quality['name']], 'types': ['completed'], 'branches': ['main']}})
        self.assertEqual(WORKFLOW['permissions'], {'contents': 'read'})
        self.assertEqual(WORKFLOW['concurrency']['cancel-in-progress'], 'false')

    def test_push_aprovado_do_proprio_repositorio_pode_implantar(self):
        self.assertTrue(self.allowed())

    def test_falha_cancelamento_e_pr_nao_chegam_ao_runner_producao(self):
        for changes in ({'conclusion': 'failure'}, {'conclusion': 'cancelled'},
                        {'conclusion': 'timed_out'}, {'event': 'pull_request'},
                        {'head_branch': 'feature/teste'},
                        {'head_repository': SimpleNamespace(full_name='externo/vistoria-mvp')}):
            with self.subTest(changes=changes):
                self.assertFalse(self.allowed(**changes))

    def test_checkout_e_labels_usam_sha_da_execucao_aprovada(self):
        job = WORKFLOW['jobs']['deploy']
        self.assertEqual(job['env']['DEPLOY_SHA'], '${{ github.event.workflow_run.head_sha }}')
        steps = job['steps']
        checkout = next(s for s in steps if s.get('uses', '').startswith('actions/checkout@'))
        self.assertEqual(checkout['with']['ref'], '${{ github.event.workflow_run.head_sha }}')
        self.assertEqual(checkout['with']['persist-credentials'], 'false')
        transfer = next(s for s in steps if 'checkout-release.sh' in s.get('run', ''))
        self.assertIn('"$GITHUB_WORKSPACE" "$DEPLOY_DIR/src" "$DEPLOY_SHA"', transfer['run'])
        override = next(s['run'] for s in steps if 'docker-compose.override.yml' in s.get('run', ''))
        compose = yaml.load(override.split("<<'EOF'\n", 1)[1].rsplit('EOF', 1)[0], Loader=yaml.BaseLoader)
        for service in ('nginx', 'frontend', 'backend'):
            self.assertEqual(compose['services'][service]['labels']['org.opencontainers.image.revision'],
                             '${DEPLOY_SHA:?SHA aprovado ausente}')
        self.assertIn('/opt/vistoria-app/wallet:/opt/vistoria-app/wallet:ro', compose['services']['backend']['volumes'])
        self.assertIn('/opt/vistoria-app/uploads:/app/uploads', compose['services']['backend']['volumes'])
        runs = [s.get('run', '') for s in steps]
        startup = next(i for i, text in enumerate(runs) if 'up -d --build --force-recreate' in text)
        readiness = next(i for i, text in enumerate(runs) if 'check-deployment.py' in text)
        prune = next(i for i, text in enumerate(runs) if 'docker image prune' in text)
        self.assertLess(startup, readiness)
        self.assertLess(readiness, prune)

    def test_override_renderizado_mantem_sha_e_rejeita_sha_ausente(self):
        override = next(s['run'] for s in WORKFLOW['jobs']['deploy']['steps']
                        if 'docker-compose.override.yml' in s.get('run', ''))
        with tempfile.TemporaryDirectory() as directory:
            base = Path(directory) / 'compose.yml'
            base.write_text('services:\n  nginx:\n    image: nginx:alpine\n  frontend:\n    image: alpine\n  backend:\n    image: alpine\n')
            extra = Path(directory) / 'override.yml'
            extra.write_text(override.split("<<'EOF'\n", 1)[1].rsplit('EOF', 1)[0])
            command = ['docker', 'compose', '-f', str(base), '-f', str(extra), 'config', '--format', 'json']
            env = {**os.environ, 'DEPLOY_SHA': 'a' * 40}
            result = subprocess.run(command, env=env, capture_output=True, text=True)
            self.assertEqual(result.returncode, 0, result.stderr)
            rendered = json.loads(result.stdout)
            for service in ('nginx', 'frontend', 'backend'):
                self.assertEqual(rendered['services'][service]['labels']['org.opencontainers.image.revision'], 'a' * 40)
            mounts = rendered['services']['backend']['volumes']
            wallet = next(mount for mount in mounts if mount['target'] == '/opt/vistoria-app/wallet')
            self.assertEqual(wallet['type'], 'bind')
            self.assertEqual(wallet['source'], '/opt/vistoria-app/wallet')
            self.assertTrue(wallet['read_only'])
            env['DEPLOY_SHA'] = ''
            self.assertNotEqual(subprocess.run(command, env=env, capture_output=True).returncode, 0)


class CheckoutApprovedShaTest(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        self.source, self.target = self.root / 'approved', self.root / 'deployed'
        self.git('init', '-b', 'main', str(self.source))
        self.git('-C', str(self.source), 'config', 'user.email', 'infra@vistoria.test')
        self.git('-C', str(self.source), 'config', 'user.name', 'Infra test')
        (self.source / 'version.txt').write_text('aprovado\n')
        self.git('-C', str(self.source), 'add', '.')
        self.git('-C', str(self.source), 'commit', '-m', 'approved')
        self.sha = self.git('-C', str(self.source), 'rev-parse', 'HEAD')
        (self.source / 'version.txt').write_text('main mais nova sem gate\n')
        self.git('-C', str(self.source), 'commit', '-am', 'new unapproved main')
        self.new_sha = self.git('-C', str(self.source), 'rev-parse', 'HEAD')
        self.git('clone', str(self.source), str(self.target))

    def git(self, *args):
        return subprocess.run(['git', *args], capture_output=True, text=True, check=True).stdout.strip()

    def execute(self, sha):
        return subprocess.run(['bash', str(CHECKOUT), str(self.source), str(self.target), sha],
                              capture_output=True, text=True)

    def test_implanta_aprovado_mesmo_com_main_mais_nova(self):
        self.git('-C', str(self.source), 'checkout', '--detach', self.sha)
        result = self.execute(self.sha)
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(self.git('-C', str(self.target), 'rev-parse', 'HEAD'), self.sha)
        self.assertEqual((self.target / 'version.txt').read_text(), 'aprovado\n')
        self.assertEqual(self.git('-C', str(self.source), 'rev-parse', 'main'), self.new_sha)

    def test_checkout_divergente_bloqueia_transferencia(self):
        result = self.execute(self.sha)
        self.assertNotEqual(result.returncode, 0)
        self.assertEqual(self.git('-C', str(self.target), 'rev-parse', 'HEAD'), self.new_sha)
        self.assertEqual((self.target / 'version.txt').read_text(), 'main mais nova sem gate\n')

    def test_sha_ausente_ou_ref_mutavel_e_rejeitado(self):
        for sha in ('', 'main', self.sha[:12]):
            with self.subTest(sha=sha):
                self.assertNotEqual(self.execute(sha).returncode, 0)
                self.assertEqual(self.git('-C', str(self.target), 'rev-parse', 'HEAD'), self.new_sha)


if __name__ == '__main__':
    unittest.main()

"""QA-10: preservação antes de montar uploads e bytes depois de recreate."""
import json
import os
from pathlib import Path
import runpy
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch
import uuid

import jinja2
import yaml

ROOT = Path(__file__).resolve().parents[2]
SCRIPT = ROOT / '_infra/scripts/prepare-uploads.py'
IMAGE = 'vistoria-upload-runtime-test:local'


class UploadDurabilityTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        subprocess.run(['docker', 'build', '-q', '-t', IMAGE, '-f',
                        str(ROOT / '_infra/tests/fixtures/upload-runtime.Dockerfile'),
                        str(ROOT / '_infra/tests/fixtures')], check=True, capture_output=True)

    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.dir = Path(self.temp.name)
        self.addCleanup(self.restore_fixture_ownership)
        self.project = 'vistoriauploads' + uuid.uuid4().hex[:10]
        self.compose_file = self.dir / 'docker-compose.yml'
        self.service = {'image': IMAGE, 'stop_grace_period': '1s',
                        'environment': {'STORAGE_UPLOAD_DIR': '/app/uploads'},
                        'command': ['sh', '-c', 'trap "exit 0" TERM; sleep 600 & wait']}
        self.write_compose()
        self.addCleanup(lambda: self.compose('down', '--volumes', check=False))

    def docker(self, *args, check=True):
        return subprocess.run(['docker', *args], capture_output=True, text=True, check=check)

    def compose(self, *args, check=True):
        return self.docker('compose', '-p', self.project, '-f', str(self.compose_file), *args, check=check)

    def restore_fixture_ownership(self):
        # Apenas a fixture descartável; uploads reais continuam privados ao runtime.
        self.docker('run', '--rm', '--network', 'none', '--user', '0',
                    '-v', f'{self.dir}:/fixture', IMAGE, 'sh', '-c',
                    'chown -R "$1:$2" /fixture && chmod -R u+rwX /fixture',
                    'sh', str(os.getuid()), str(os.getgid()))

    def inspect_uploads(self, *args):
        return subprocess.run(['docker', 'run', '--rm', '--network', 'none',
                               '-v', f'{self.dir}/uploads:/app/uploads:ro',
                               IMAGE, *args], capture_output=True, check=True).stdout

    def write_compose(self):
        self.compose_file.write_text(yaml.safe_dump({'services': {'backend': self.service}}))

    def container(self):
        return self.compose('ps', '-a', '-q', 'backend').stdout.strip()

    def start_with_photo(self):
        self.compose('up', '-d')
        self.docker('exec', self.container(), 'sh', '-c', 'printf foto-original > /app/uploads/foto.jpg')

    def prepare(self, check=True):
        return subprocess.run([sys.executable, str(SCRIPT), str(self.dir), '--project-name', self.project],
                              capture_output=True, text=True, check=check)

    def test_template_preserva_bytes_apos_recreate(self):
        defaults = yaml.safe_load((ROOT / '_infra/ansible/roles/app/defaults/main.yml').read_text())
        defaults['app_deploy_dir'] = str(self.dir)
        rendered = jinja2.Environment(undefined=jinja2.StrictUndefined).from_string(
            (ROOT / '_infra/ansible/roles/app/templates/docker-compose.yml.j2').read_text()).render(**defaults)
        volumes = yaml.safe_load(rendered)['services']['backend'].get('volumes', [])
        self.assertIn(f'{self.dir}/uploads:/app/uploads', volumes)
        self.service['volumes'] = volumes
        self.write_compose()
        self.prepare()
        self.start_with_photo()
        before = self.container()
        mounts = json.loads(self.docker('inspect', '--format', '{{json .Mounts}}', before).stdout)
        self.assertTrue(any(m['Destination'] == '/app/uploads' and m['Source'] == str(self.dir / 'uploads') for m in mounts))
        self.compose('up', '-d', '--force-recreate')
        self.assertNotEqual(before, self.container())
        self.assertEqual(self.docker('exec', self.container(), 'id', '-u').stdout.strip(), '10001')
        self.docker('exec', self.container(), 'sh', '-c', 'printf nova-foto > /app/uploads/nova.jpg')
        self.assertEqual(self.inspect_uploads('cat', '/app/uploads/nova.jpg'), b'nova-foto')
        self.assertEqual(self.docker('exec', self.container(), 'cat', '/app/uploads/foto.jpg').stdout, 'foto-original')

    def test_preserva_container_sem_mount_antes_da_primeira_montagem(self):
        self.start_with_photo()
        self.prepare()
        self.assertEqual(self.docker('inspect', '--format', '{{.State.Running}}', self.container()).stdout.strip(), 'false')
        self.assertEqual(self.inspect_uploads('cat', '/app/uploads/foto.jpg'), b'foto-original')
        backups = list((self.dir / 'uploads-backups').glob('*/foto.jpg'))
        self.assertEqual(len(backups), 1)
        self.assertEqual(backups[0].read_bytes(), b'foto-original')
        self.service['volumes'] = [f'{self.dir}/uploads:/app/uploads']
        self.write_compose()
        self.compose('up', '-d', '--force-recreate')
        self.assertEqual(self.docker('exec', self.container(), 'cat', '/app/uploads/foto.jpg').stdout, 'foto-original')
        self.prepare()
        self.assertEqual(self.inspect_uploads('cat', '/app/uploads/foto.jpg'), b'foto-original')

    def test_conflito_aborta_sem_sobrescrever_foto_e_libera_container(self):
        self.start_with_photo()
        (self.dir / 'uploads').mkdir()
        (self.dir / 'uploads/foto.jpg').write_bytes(b'foto-diferente')
        result = self.prepare(check=False)
        self.assertNotEqual(result.returncode, 0)
        self.assertEqual((self.dir / 'uploads/foto.jpg').read_bytes(), b'foto-diferente')
        self.assertEqual(self.docker('inspect', '--format', '{{.State.Paused}}', self.container()).stdout.strip(), 'false')
        self.assertEqual(self.docker('inspect', '--format', '{{.State.Running}}', self.container()).stdout.strip(), 'true')
        self.assertEqual(self.docker('exec', self.container(), 'cat', '/app/uploads/foto.jpg').stdout, 'foto-original')

    def test_primeiro_deploy_sem_container_cria_diretorio_idempotente(self):
        self.prepare()
        self.prepare()
        self.assertTrue((self.dir / 'uploads').is_dir())
        self.assertEqual(self.inspect_uploads('ls', '-A', '/app/uploads'), b'')
        self.assertEqual(self.inspect_uploads('id', '-u').strip(), b'10001')
        self.assertEqual(self.inspect_uploads('stat', '-c', '%a', '/app/uploads').strip(), b'700')

    def test_prepara_permissoes_para_backend_com_imagem_nomeada_e_frontend(self):
        self.compose_file.write_text(yaml.safe_dump({'services': {
            'frontend': {'image': 'alpine:3.22'},
            'backend': self.service,
        }}, sort_keys=False))

        self.prepare()

        self.assertEqual(self.inspect_uploads('stat', '-c', '%u:%g %a', '/app/uploads').strip(),
                         b'10001:10001 700')

    def test_prepara_permissoes_para_backend_compilado_pelo_compose(self):
        self.service.pop('image')
        self.service['build'] = {
            'context': str(ROOT / '_infra/tests/fixtures'),
            'dockerfile': 'upload-runtime.Dockerfile',
        }
        self.write_compose()
        self.compose('build', 'backend')

        self.prepare()

        self.assertEqual(self.inspect_uploads('stat', '-c', '%u:%g %a', '/app/uploads').strip(),
                         b'10001:10001 700')

    def test_readiness_confirma_escrita_real_sem_deixar_arquivo_de_teste(self):
        self.prepare()
        self.service['volumes'] = [f'{self.dir}/uploads:/app/uploads']
        self.write_compose()
        self.compose('up', '-d')
        writable = runpy.run_path(str(ROOT / '_infra/scripts/check-deployment.py'))['uploads_writable']

        with patch.dict(os.environ, {'COMPOSE_PROJECT_NAME': self.project}):
            self.assertTrue(writable(self.dir))
            self.assertEqual(self.inspect_uploads('ls', '-A', '/app/uploads'), b'')
            self.service['volumes'] = [f'{self.dir}/uploads:/app/uploads:ro']
            self.write_compose()
            self.compose('up', '-d', '--force-recreate')
            self.assertFalse(writable(self.dir))

    def test_readiness_rejeita_uploads_fora_do_volume_persistente(self):
        self.prepare()
        self.service['volumes'] = [f'{self.dir}/uploads:/app/uploads']
        self.service['environment'] = {'STORAGE_UPLOAD_DIR': '/tmp'}
        self.write_compose()
        self.compose('up', '-d')
        writable = runpy.run_path(str(ROOT / '_infra/scripts/check-deployment.py'))['uploads_writable']

        with patch.dict(os.environ, {'COMPOSE_PROJECT_NAME': self.project}):
            self.assertFalse(writable(self.dir))
            self.assertEqual(self.inspect_uploads('ls', '-A', '/app/uploads'), b'')

    def test_readiness_rejeita_diretorio_de_upload_vazio_ou_ausente(self):
        self.prepare()
        self.service['volumes'] = [f'{self.dir}/uploads:/app/uploads']
        self.service['environment'] = {'STORAGE_UPLOAD_DIR': ''}
        self.write_compose()
        self.compose('up', '-d')
        writable = runpy.run_path(str(ROOT / '_infra/scripts/check-deployment.py'))['uploads_writable']

        with patch.dict(os.environ, {'COMPOSE_PROJECT_NAME': self.project}):
            self.assertFalse(writable(self.dir))
            self.service.pop('environment')
            self.write_compose()
            self.compose('up', '-d', '--force-recreate')
            self.assertFalse(writable(self.dir))


if __name__ == '__main__':
    unittest.main()

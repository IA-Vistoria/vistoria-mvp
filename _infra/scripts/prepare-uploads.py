#!/usr/bin/env python3
"""Preserva uploads do backend antes de montar o diretório persistente."""
import argparse
import filecmp
import json
from pathlib import Path
import shutil
import subprocess
import tempfile


def docker(*args):
    return subprocess.run(['docker', *args], check=True, capture_output=True, text=True).stdout.strip()


def prepare(deploy_dir, project_name=None):
    upload_dir = deploy_dir / 'uploads'
    if upload_dir.is_symlink():
        raise RuntimeError('Diretório uploads não pode ser um link simbólico')
    upload_dir.mkdir(exist_ok=True)
    compose = ['compose']
    if project_name:
        compose += ['-p', project_name]
    compose += ['-f', str(deploy_dir / 'docker-compose.yml')]
    container = docker(*compose, 'ps', '-a', '-q', 'backend')
    # "config --images backend" não filtra por serviço nesta versão do
    # Compose (v5.6.0) -- devolve a imagem de TODOS os serviços (frontend
    # antes de backend). Pegar [0] silenciosamente usava a imagem errada
    # (frontend), chownando /app/uploads para o uid/gid do frontend em vez
    # do backend -- achado ao vivo em produção (AccessDeniedException no
    # upload, pasta com dono 100:101 em vez de 1001:1001). Filtrar
    # explicitamente pelo nome em vez de confiar na ordem.
    images = docker(*compose, 'config', '--images').splitlines()
    image = next(line for line in images if line.strip().endswith('-backend'))
    uid = int(docker('run', '--rm', '--network', 'none', '--entrypoint', 'id', image, '-u'))
    gid = int(docker('run', '--rm', '--network', 'none', '--entrypoint', 'id', image, '-g'))

    def prepare_permissions():
        docker('run', '--rm', '--network', 'none', '--user', '0', '-v',
               str(upload_dir) + ':/uploads', 'alpine:3.22', 'sh', '-c',
               f'chown -R {uid}:{gid} /uploads && chmod -R u+rwX,go-rwx /uploads')

    if container:
        mounts = json.loads(docker('inspect', '--format', '{{json .Mounts}}', container))
        already_mounted = any(m['Destination'] == '/app/uploads' and
                              Path(m['Source']).resolve() == upload_dir.resolve() for m in mounts)
        if not already_mounted:
            backups = deploy_dir / 'uploads-backups'
            backups.mkdir(mode=0o700, exist_ok=True)
            backup = Path(tempfile.mkdtemp(prefix=container[:12] + '-', dir=backups))
            was_running = docker('inspect', '--format', '{{.State.Running}}', container) == 'true'
            if was_running:
                docker('stop', '--time', '30', container)
            try:
                docker('cp', container + ':/app/uploads/.', str(backup))
                for source in backup.rglob('*'):
                    if source.is_symlink():
                        raise RuntimeError('Backup contém link simbólico; implantação interrompida')
                    if not source.is_file():
                        continue
                    target = upload_dir / source.relative_to(backup)
                    if target.exists() and not filecmp.cmp(source, target, shallow=False):
                        raise RuntimeError('Conflito de arquivo em uploads; backup preservado, implantação interrompida')
                for source in backup.rglob('*'):
                    if source.is_file():
                        target = upload_dir / source.relative_to(backup)
                        target.parent.mkdir(parents=True, exist_ok=True)
                        if not target.exists():
                            shutil.copy2(source, target)
                        if not filecmp.cmp(source, target, shallow=False):
                            raise RuntimeError('Verificação do backup falhou; implantação interrompida')
                prepare_permissions()
            except Exception:
                if was_running:
                    docker('start', container)
                raise
            # Sucesso deixa a instância antiga parada até compose up, evitando
            # novas fotos na janela entre snapshot e recriação.
        else:
            prepare_permissions()
    else:
        prepare_permissions()
    print('Uploads preservados e permissões do runtime preparadas')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('deploy_dir', type=Path)
    parser.add_argument('--project-name')
    args = parser.parse_args()
    prepare(args.deploy_dir.resolve(), args.project_name)

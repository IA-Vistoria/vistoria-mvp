#!/usr/bin/env bash
set -euo pipefail
cd /mnt/c/Users/User/Documents/projetos/VistoApto/_infra/ansible
export ANSIBLE_ROLES_PATH="$PWD/roles"
export ANSIBLE_HOST_KEY_CHECKING=False
ansible-playbook -i inventory/dev.ini playbooks/site.yml \
  -e "app_demo_mode=true" \
  -e "app_git_branch=feature/analise-incremental-por-ambiente"

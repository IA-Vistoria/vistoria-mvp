"""Valida o setup compartilhado de agentes sem modificar a instalação local."""

import os
from pathlib import Path
import subprocess
import tempfile
import unittest


ROOT = Path(__file__).resolve().parents[2]
SCRIPT = ROOT / "scripts/check-antigravity-setup.sh"
CONTRACT = ROOT / "AGENTS.md"
DESIGN = ROOT / ".specs/features/configuracao-antigravity-agentes/design.md"
TASKS = ROOT / ".specs/features/configuracao-antigravity-agentes/tasks.md"

REQUIRED_SKILLS = (
    "using-superpowers",
    "brainstorming",
    "tlc-spec-driven",
    "writing-plans",
    "executing-plans",
    "systematic-debugging",
    "test-driven-development",
    "verification-before-completion",
    "pipeline-revisao-backend",
    "revisor-spring-sql",
    "pipeline-revisao-frontend",
    "frontend-design",
    "vercel-react-best-practices",
    "readme-java",
)


class AntigravitySetupTest(unittest.TestCase):
    def run_checker(self, skills_dir: Path, *arguments: str) -> subprocess.CompletedProcess[str]:
        env = {**os.environ, "ANTIGRAVITY_SKILLS_DIR": str(skills_dir)}
        return subprocess.run(
            ["bash", str(SCRIPT), *arguments],
            cwd=ROOT,
            env=env,
            capture_output=True,
            text=True,
            check=False,
        )

    @staticmethod
    def create_complete_fixture(skills_dir: Path) -> None:
        for skill in REQUIRED_SKILLS:
            skill_dir = skills_dir / skill
            skill_dir.mkdir(parents=True)
            (skill_dir / "SKILL.md").write_text(f"# {skill}\n", encoding="utf-8")

    def test_complete_setup_passes(self):
        with tempfile.TemporaryDirectory() as temporary:
            skills_dir = Path(temporary)
            self.create_complete_fixture(skills_dir)

            result = self.run_checker(skills_dir, "--skills")

        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertIn("14 skills obrigatórias disponíveis", result.stdout)

    def test_incomplete_setup_lists_every_missing_skill(self):
        with tempfile.TemporaryDirectory() as temporary:
            skills_dir = Path(temporary)
            installed = skills_dir / "using-superpowers"
            installed.mkdir()
            (installed / "SKILL.md").write_text("# presente\n", encoding="utf-8")
            before = sorted(path.relative_to(skills_dir) for path in skills_dir.rglob("*"))

            result = self.run_checker(skills_dir, "--skills")
            after = sorted(path.relative_to(skills_dir) for path in skills_dir.rglob("*"))

        self.assertNotEqual(result.returncode, 0)
        for skill in REQUIRED_SKILLS[1:]:
            self.assertIn(skill, result.stderr)
        self.assertEqual(after, before, "o verificador não pode alterar a instalação")

    def test_skills_path_with_spaces(self):
        with tempfile.TemporaryDirectory(prefix="skills com espacos ") as temporary:
            skills_dir = Path(temporary)
            self.create_complete_fixture(skills_dir)

            result = self.run_checker(skills_dir, "--skills")

        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)

    def test_contract_contains_required_sections(self):
        contract = CONTRACT.read_text(encoding="utf-8")
        required_sections = (
            "## Ordem de precedência",
            "## Matriz de ativação",
            "## Fluxo governado por `.specs/`",
            "## Autonomia local contínua",
            "## Operações que continuam protegidas",
            "## Evidência de conclusão",
        )

        for section in required_sections:
            with self.subTest(section=section):
                self.assertIn(section, contract)
        self.assertNotIn("/Users/", contract)

    def test_lock_has_no_competing_coordinators(self):
        result = subprocess.run(
            ["bash", str(SCRIPT), "--check-lock"],
            cwd=ROOT,
            capture_output=True,
            text=True,
            check=False,
        )

        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertIn("somente as duas skills locais aprovadas", result.stdout)

    def test_completed_plan_matches_versioned_design(self):
        design = DESIGN.read_text(encoding="utf-8")
        tasks = TASKS.read_text(encoding="utf-8")

        self.assertIn("### 2. Dependências versionadas", design)
        self.assertIn("**Status**: Done", tasks)
        self.assertNotIn("- [ ]", tasks)


if __name__ == "__main__":
    unittest.main()

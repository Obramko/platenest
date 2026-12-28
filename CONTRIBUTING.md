# Contributing

## Branches

- `dev` — where work lands. Branch from `dev` and open pull requests against `dev`.
- `main` — released code only; it moves forward from `dev` when a stable version is released.

## Before a pull request

```bash
pip install -e ".[dev]"
ruff check . && ruff format --check .
pytest
```

- The packer depends on `numpy` and `opencv-python-headless` and nothing else; `platenest.bambu3mf` on the standard
  library only. Tests pin both.
- No printer or slicer data goes into the package: work zones and settings are the caller's.
- The implementation is original. Do not port code from other packers; several are under licences this project
  cannot take.
- `rust/sparrow.wasm` is built from `rust/` and committed. After a change there run `rust/build.sh` (needs `rustup`)
  and, when the crates changed, `python rust/licenses.py > rust/LICENSES.txt`. CI builds it again and compares.
- `typescript/` needs Node 24: `npm ci`, `npm run check`, `npm test`, and `python cases/check.py node
  typescript/cases/run-case.ts` for the shared cases.
- A test of what a layout must be goes into `cases/`, where ports to other languages run it too; a test of how this
  library works inside stays in `tests/`.
- Test fixtures are generated in code. Do not commit model files.
- A behaviour change comes with a test that fails without it and a line in `CHANGELOG.md` under `[Unreleased]`.
- Conventional commits: `feat`, `fix`, `docs`, `test`, `refactor`, `chore`.

## Releases

Versions are `X.Y.Z` for stable releases and `X.Y.ZaN` / `X.Y.ZbN` / `X.Y.ZrcN` for pre-releases.

1. Set `version` in `pyproject.toml`, run `npm version --no-git-tag-version <version>` in `typescript/` (`0.4.0b1` is
   `0.4.0-beta.1` there) and rename `[Unreleased]` in `CHANGELOG.md` to `## [<version>] - <date>`
   (leave a new empty `[Unreleased]` above it).
2. Merge to `dev`, wait for CI to be green there. For a stable version, fast-forward `main` to `dev`.
3. Tag that commit `v<version>` and push the tag.

The tag runs `.github/workflows/release.yml`: the whole CI again, then `tools/release.py` checks that the tag equals
the package version and that the changelog has a section for it, a stable tag must be on `main`, and only then the
wheel and the source archive are published to PyPI and attached to a GitHub release, and the npm package is published
last (a pre-release under the `next` tag). Both registries use trusted publishing — no token is stored anywhere. Tags are never moved or deleted: a broken release is followed by the next version.

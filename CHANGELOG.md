# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).  
One repository hosts three packages, so releases are tagged per ecosystem (`ruby-vX.Y.Z` for the RubyGems gem, `python-vX.Y.Z` for the PyPI library, `npm-vX.Y.Z` for the npm package).

## 2.0.0 - 2027-01-02

The second major release of the RubyGems gem, the PyPI library and the npm package. Existing commands keep working. Library methods with several arguments now take them by name, which breaks some existing calls.

### 1. Changed

- **Breaking (library):** methods with more than one argument take all of them by name, so that a call says what each value is. The commands and their options are unchanged.
  - RubyGems: `SpreenPr::PullRequest::Opener.new(repository:, head:, base:)`, `Opener#open(client:, assignees:, draft:)`, `Opener#update(client:, pull:)` and `Template.load(repository:, path:)`.
  - PyPI: the same methods, e.g. `Opener(repository=…, head=…)`, and `main(argv=…, client=…)` of `pr-open`.
  - npm: `new Opener({ repository, head, base })`, `opener.open({ client, assignees, draft })`, `opener.update({ client, pull })`, `Template.load({ repository, path })`, `CLI.start({ argv, streams })` and `PullRequestCLI.start({ argv, client })`.
  - All three: the methods of `Repository` and `Client` with several arguments, such as `Repository#commits` and `Client#post`.

## 1.0.0 (RubyGem and PyPI) - 2026-12-31

The first stable release of the RubyGems gem and the PyPI library, next to the npm package 1.0.0. Their code is the same as in 0.2.0.

### 1. Changed

- The commands, their options and the public API are stable: a breaking change comes with a new major version only.
- PyPI lists the library as `Production/Stable` instead of `Beta`.

## 1.0.0 (npm) - 2026-12-31

The first release of the npm package. The RubyGems gem and the PyPI library are unchanged.

### 1. Added

- The npm package `spreen-pr` with the same commands, `pr-title` and `pr-open`, options and output as the RubyGems gem and the PyPI library.
- A library with type definitions, published as ES modules for Node.js 22.18 or later. It has no runtime dependencies.
- Release automation: `.github/workflows/release--npm.yml` publishes on `npm-v*` tags through npm trusted publishing, with the OIDC grant isolated in an `npm`-environment publish job.

## 0.2.0 - 2026-12-31

### 1. Added

- `pr-open` opens the pull request of a pushed topic branch: the title comes from the branch name, the description from the diff, the commit messages and the pull request template, and its author is assigned (Ruby and Python).
- `--dry-run` and `--body PATH` show the description without opening anything; `--update` rewrites the description of an open pull request.

## 0.1.3 - 2026-12-31

A maintenance release for both packages — the `pr-title` CLI and the library behaviour are unchanged from 0.1.2.

### 1. Changed

- Renamed the GitHub Actions workflows to the job-first naming convention: files `<ecosystem>--<job>.yml` -> `<job>--<ecosystem>.yml` (e.g. `ci--pypi.yml`) and workflow names `<Ecosystem> - <Job>` -> `<Job> - <Ecosystem>` (e.g. `CI - PyPI`), with the README status badges updated to match.
- The release workflows are now `release--rubygem.yml` and `release--pypi.yml`; the RubyGems and PyPI Trusted Publishers are registered against the new filenames.
- The `Release - RubyGem` workflow declares the `rubygems` environment, so gem releases are listed under the GitHub deployments like the PyPI ones.
- The daily workflows run [`runtime-and-dependency-bump-action`](https://github.com/hayat01sh1da/runtime-and-dependency-bump-action) instead of the shell scripts under `.github/scripts/`, which are removed.

## 0.1.2 - 2026-08-06

A maintenance release for both packages — the `pr-title` CLI and the library behaviour are unchanged from 0.1.1.

### 1. Changed

- Development toolchain moved to CPython 3.14.7 (`PyPI/.python-version`) and the pinned development dependencies were refreshed (`RubyGem/Gemfile.lock`, `PyPI/requirements.lock`); Gemfile and Bundler moved 4.0.16 -> 4.0.18. Runtime dependencies are unchanged, and the published `requires-python` (`>= 3.10`) and `required_ruby_version` (`>= 3.4`) floors are untouched.
- The per-ecosystem READMEs shipped inside the packages restate the refreshed toolchain versions.

## 0.1.1 - 2026-07-21

The first release published through CI rather than by hand — the packaged code is unchanged from 0.1.0, so upgrading is optional.

### 1. Added

- Automated releases with Trusted Publishing (OIDC, no API keys): `RubyGem - Release` (`rubygem--release.yml`, triggered by `ruby-v*` tags, `rubygems/release-gem@v1`) and `PyPI - Release` (`pypi--release.yml`, triggered by `python-v*` tags, split into a `build` job and a `publish` job bound to the `pypi` environment holding the only `id-token: write` grant).
- Package icon (`assets/spreen-pr-icon.svg`): the origami falcon stooping from the branch tip into the golden merge across the falcon's-eye stone, now shown in the root README.
- Ecosystem-scoped toolchain version files `RubyGem/.ruby-version` (4.0.6) and `PyPI/.python-version` (3.14.6), so each package pins its own runtime rather than inheriting the repository-root files.

### 2. Changed

- Restructured the root README around the story and the quickstart — `Origin of the Name` explaining **stoop + preen = spreen**, then `Quickstart` leading with the no-argument in-branch invocation, with the branch-name convention and the per-language development guides following.
- `RubyGem/Rakefile` now requires `lib/spreen_pr` before `Bundler::GemHelper.install_tasks`, so the release tasks resolve `SpreenPr::VERSION` and `rake release` tags `ruby-vX.Y.Z` correctly.
- `.github/scripts/dependency_report.sh` labels ecosystems by registry name (`PyPI` / `RubyGems` / `npm`) instead of by package-manager binary (`pip` / `gem` / `pnpm`), matching the `RubyGem - *` / `PyPI - *` workflow naming.
- Bumped the development dependency `concurrent-ruby` 1.3.7 → 1.3.8.

## 0.1.0 - 2026-07-18

### 1. Added

- `pr-title` CLI with an optional `BRANCH_NAME` argument defaulting to the current git branch (`git branch --show-current`), a `--format text|json` flag exposing the labels separately from the title (`{"title": ..., "labels": [...]}`), plus `--version` and `--help`, replacing the interactive `rake run_pr_title_printer` / `invoke run_pr_title_printer` prompts as the packaged entry point (Ruby and Python).
- Branch-name validation: a branch that does not match `{user}/{issue}/{category}/{summary}` (hotfix: `{user}/{issue}/hotfix/{category}/{summary}`) now fails with a clear error instead of raising a bare `IndexError` (Python) or printing a broken title (Ruby).
- Ruby gem packaging: `SpreenPr` module under `RubyGem/lib/`, `require 'spreen-pr'` shim, `spreen-pr.gemspec`, `exe/pr-title`, and RBS signatures shipped in the gem.
- Python packaging: `spreen_pr` package under `PyPI/src/`, full PyPI metadata in `pyproject.toml`, `pr-title` console script, and the `py.typed` marker.

### 2. Changed

- Named the packages **`spreen-pr`** per the `spreen-<function>` family naming, following the repository rename from `pr-title-printers` (2026-07-17): RubyGem `spreen-pr` (`SpreenPr`), PyPI `spreen-pr` (`spreen_pr`), CLI `pr-title`.
- Renamed the ecosystem directories and workflow prefixes — `ruby/` → `RubyGem/` (`Ruby - *` → `RubyGem - *` workflows) and `python/` → `PyPI/` (`Python - *` → `PyPI - *`) — aligning the CI and daily-update workflows with the `rubygem--release.yml` / `pypi--release.yml` release-workflow convention.
- Hotfix detection now anchors on the third-from-last segment instead of the third-from-left, so the hotfix special case is recognised regardless of extra leading segments.
- READMEs document the branch-name convention, the opinionated title/label mapping, and the packaged installation (`gem install spreen-pr` / `pipx install spreen-pr`) in-repo instead of only the external HackMD article, and the Actions Status badges point at the renamed repository.

### 3. Removed

- Flat `RubyGem/src/` and `PyPI/src/application.py` script layouts and the interactive Rake/Invoke tasks (superseded by the packages and the CLI above); the `invoke` dependency is gone.

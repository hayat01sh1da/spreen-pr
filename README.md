[![Actions Status: CI - npm](https://github.com/hayat01sh1da/spreen-pr/workflows/CI%20-%20npm/badge.svg)](https://github.com/hayat01sh1da/spreen-pr/actions?query=workflow%3A%22CI%20-%20npm%22)
[![Actions Status: CI - PyPI](https://github.com/hayat01sh1da/spreen-pr/workflows/CI%20-%20PyPI/badge.svg)](https://github.com/hayat01sh1da/spreen-pr/actions?query=workflow%3A%22CI%20-%20PyPI%22)
[![Actions Status: CI - RubyGem](https://github.com/hayat01sh1da/spreen-pr/workflows/CI%20-%20RubyGem/badge.svg)](https://github.com/hayat01sh1da/spreen-pr/actions?query=workflow%3A%22CI%20-%20RubyGem%22)
[![Actions Status: CodeQL](https://github.com/hayat01sh1da/spreen-pr/workflows/CodeQL/badge.svg)](https://github.com/hayat01sh1da/spreen-pr/actions?query=workflow%3A%22CodeQL%22)
[![Actions Status: Daily Dependencies Update - npm](https://github.com/hayat01sh1da/spreen-pr/workflows/Daily%20Dependencies%20Update%20-%20npm/badge.svg)](https://github.com/hayat01sh1da/spreen-pr/actions?query=workflow%3A%22Daily%20Dependencies%20Update%20-%20npm%22)
[![Actions Status: Daily Dependencies Update - PyPI](https://github.com/hayat01sh1da/spreen-pr/workflows/Daily%20Dependencies%20Update%20-%20PyPI/badge.svg)](https://github.com/hayat01sh1da/spreen-pr/actions?query=workflow%3A%22Daily%20Dependencies%20Update%20-%20PyPI%22)
[![Actions Status: Daily Dependencies Update - RubyGem](https://github.com/hayat01sh1da/spreen-pr/workflows/Daily%20Dependencies%20Update%20-%20RubyGem/badge.svg)](https://github.com/hayat01sh1da/spreen-pr/actions?query=workflow%3A%22Daily%20Dependencies%20Update%20-%20RubyGem%22)
[![Actions Status: Daily README Update](https://github.com/hayat01sh1da/spreen-pr/workflows/Daily%20README%20Update/badge.svg)](https://github.com/hayat01sh1da/spreen-pr/actions?query=workflow%3A%22Daily%20README%20Update%22)
[![Actions Status: Daily Runtime Update - npm](https://github.com/hayat01sh1da/spreen-pr/workflows/Daily%20Runtime%20Update%20-%20npm/badge.svg)](https://github.com/hayat01sh1da/spreen-pr/actions?query=workflow%3A%22Daily%20Runtime%20Update%20-%20npm%22)
[![Actions Status: Daily Runtime Update - PyPI](https://github.com/hayat01sh1da/spreen-pr/workflows/Daily%20Runtime%20Update%20-%20PyPI/badge.svg)](https://github.com/hayat01sh1da/spreen-pr/actions?query=workflow%3A%22Daily%20Runtime%20Update%20-%20PyPI%22)
[![Actions Status: Daily Runtime Update - RubyGem](https://github.com/hayat01sh1da/spreen-pr/workflows/Daily%20Runtime%20Update%20-%20RubyGem/badge.svg)](https://github.com/hayat01sh1da/spreen-pr/actions?query=workflow%3A%22Daily%20Runtime%20Update%20-%20RubyGem%22)

# spreen-pr

<img src="./assets/spreen-pr-icon.svg" align="center" width="300" alt="spreen-pr: an origami falcon stooping from the branch tip into the golden merge across a falcon's-eye stone, leaving it preened clean" />

Turns a topic branch into a pull request.  
`pr-title` derives the title and the labels from a branch name that follows the `{user}/{issue}/{category}/{summary}` convention.  
`pr-open` opens the pull request with that title, a description written from the diff and your template, and its author as assignee.

The tool ships three times with identical behaviour: as the RubyGems gem, the PyPI library and the npm package **`spreen-pr`**.  
All of them install the same two commands.

## 1. Origin of the Name

**stoop + preen = spreen** — dive on the scattered branch name, then groom it into a polished title.  
The icon tells the story: the origami falcon (隼 /hayabusa/) mid-stoop across the falcon's-eye stone, diving from the topic branch's tip commit into the golden merge, gleams of the preen sparkling in its wake — the pull request, settled and clean.

The full legend behind the `spreen` name — the falcon man, the stone in the rice field, and the falcon's-eye quartz — is told in [spreen-wiki's README](https://github.com/hayat01sh1da/spreen-wiki#1-origin-of-the-name).  
spreen-pr is part of the `spreen-*` toolchain ([spreen-wiki](https://github.com/hayat01sh1da/spreen-wiki), spreen-pr, [spreen-tracks](https://github.com/hayat01sh1da/spreen-tracks), [spreen-clean](https://github.com/hayat01sh1da/spreen-clean)): tools that take something scattered and return it settled.

## 2. Quickstart

Install one of the three implementations:

```command
$ gem install spreen-pr
```

```command
$ pipx install spreen-pr
```

(`pip install spreen-pr` works too if you prefer managing the environment yourself.)

```command
$ npm install --global spreen-pr
```

Run it inside your topic branch — with no argument the current git branch (`git branch --show-current`) is used, which is the day-to-day case:

```command
$ git switch hayat01sh1da/issue-89/service/improve-onboarding-flow
$ pr-title
[service] Improve Onboarding Flow
```

Or pass a branch name explicitly; `--format json` prints the title and the labels separately for scripting and CI:

```command
$ pr-title hayat01sh1da/issue-90/hotfix/service/fix_login_crash --format json
{"title":"[Hotfix][service] Fix Login Crash","labels":["Hotfix","service"]}
```

Push the branch and open its pull request, or look at the result first with `--dry-run`:

```command
$ git push -u origin hayat01sh1da/issue-89/service/improve-onboarding-flow
$ pr-open --dry-run
$ GH_TOKEN=... pr-open
Opened https://github.com/hayat01sh1da/spreen-pr/pull/90
```

Run either command with `--help` for the full flag list; `--version` prints the version.  
All packages also expose the logic as a library — see the per-language READMEs in § 6.

## 3. Branch-Name Convention

The tool is opinionated: it assumes topic branches are named

```text
{user}/{issue}/{category}/{summary}
```

with the hotfix special case

```text
{user}/{issue}/hotfix/{category}/{summary}
```

The `{summary}` may be snake_case or kebab-case; each word is capitalised into the title.  
The `{category}` becomes the PR label verbatim; `hotfix` additionally becomes a capitalised `Hotfix` label.

|Branch Name |PR Title |Labels |
|:-|:-|:-|
|`hayat01sh1da/issue-89/service/improve-onboarding-flow` |`[service] Improve Onboarding Flow` |`service` |
|`hayat01sh1da/issue-89/service/improve_onboarding_flow` |`[service] Improve Onboarding Flow` |`service` |
|`hayat01sh1da/issue-90/hotfix/service/fix_login_crash` |`[Hotfix][service] Fix Login Crash` |`Hotfix`, `service` |

Branch names that do not match the shape fail with a clear error instead of producing a broken title.

## 4. Pull Request Descriptions

`pr-open` fills in the sections of `.github/PULL_REQUEST_TEMPLATE.md` that it knows by their heading, and leaves every other part as written.  
Without a template it uses these four sections:

|Section |Headings that contain |Content |
|:-|:-|:-|
|Overview |overview, description, purpose, background |The topic, and the reasons given in the commit messages |
|Key Changes & Differences |change, difference |One row per file: before, after, and what is added, changed or removed |
|Summary |summary |The commits, the number of files and lines, and whether tests changed |
|References |reference, link |The issue in the branch name, the changed files and the full comparison |

Everything comes from git, so the same branch always gives the same description.  
A diff does not say *why* it was made: write that in the commit messages, or replace the comment that `pr-open` leaves in the Overview.

- The branch must be pushed first; `pr-open` never commits or pushes.
- `GH_TOKEN` or `GITHUB_TOKEN` needs write access to pull requests. `--dry-run` needs no token.
- An open pull request is left alone unless you pass `--update`, which rewrites its description.
- `--assignee LOGIN` assigns somebody else. GitHub ignores users who cannot be assigned, and `pr-open` tells you who they are.

## 5. GitHub Actions

[PR from Branch](https://github.com/hayat01sh1da/pr-from-branch-action) runs `pr-open` when a topic branch is pushed.  
[PR Title from Branch](https://github.com/hayat01sh1da/pr-title-from-branch-action) sets the title and the labels of a pull request you open yourself.

## 6. Development

- Common environment: WSL (Ubuntu 25.10)
- [Ruby implementation](./RubyGem/README.md) — gem sources under [./RubyGem/](./RubyGem/)
- [Python implementation](./PyPI/README.md) — package sources under [./PyPI/](./PyPI/)
- [Node.js implementation](./npm/README.md) — package sources under [./npm/](./npm/)
- Release notes live in [CHANGELOG.md](./CHANGELOG.md)

## 7. Background

The story behind the tool: __[Creation of A Shorthand Command to Generate Pull Request Title with Label from a Topic Branch Name](https://hackmd.io/@hayat01sh1da/creation-of-a-shorthand-command-to-generate-pull-request-title-with-label-from-a-topic-branch-name)__

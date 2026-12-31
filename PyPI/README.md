## 1. Environment

- Python 3.15.3
- pip 26.3.1

## 2. Installation

```command
$ pipx install spreen-pr
```

(`pip install spreen-pr` works too if you prefer managing the environment yourself.)

For development, install the dependencies via requirements.txt:

```command
$ pip install -r requirements.txt
```

## 3. Execution

```command
$ pr-title hayat01sh1da/issue-89/service/improve-onboarding-flow
[service] Improve Onboarding Flow
```

With no argument, the current git branch is used:

```command
$ git switch hayat01sh1da/issue-90/hotfix/service/fix_login_crash
$ pr-title
[Hotfix][service] Fix Login Crash
```

`--format json` exposes the labels separately for scripting and CI:

```command
$ pr-title hayat01sh1da/issue-90/hotfix/service/fix_login_crash --format json
{"title": "[Hotfix][service] Fix Login Crash", "labels": ["Hotfix", "service"]}
```

`pr-open` opens the pull request of the current branch, which has to be pushed first:

```command
$ pr-open --dry-run
$ GH_TOKEN=... pr-open --assignee hayat01sh1da
Opened https://github.com/hayat01sh1da/spreen-pr/pull/90
```

|Option |Description |
|:-|:-|
|`--base BRANCH` |Branch to merge into (default: the default branch) |
|`--head BRANCH` |Topic branch (default: the current branch) |
|`--title TITLE` |Title (default: derived from the branch name) |
|`--template PATH` |Template (default: `.github/PULL_REQUEST_TEMPLATE.md`) |
|`--assignee LOGIN` |User to assign, repeatable (default: the author) |
|`--draft` |Open the pull request as a draft |
|`--update` |Rewrite the description when the pull request is already open |
|`--body PATH` |Also write the description to PATH |
|`--dry-run` |Print the title and the description without opening anything |

As a library:

```python
from spreen_pr import Application

Application.run(branch_name='hayat01sh1da/issue-89/service/improve-onboarding-flow')
# => '[service] Improve Onboarding Flow'

application = Application(branch_name='hayat01sh1da/issue-90/hotfix/service/fix_login_crash')
application.title   # => '[Hotfix][service] Fix Login Crash'
application.labels  # => ['Hotfix', 'service']
```

## 4. Unit Test

```command
$ pytest
```

## 5. Static Code Analysis

```command
$ flake8 .
$ autoflake8 --in-place --remove-duplicate-keys --remove-unused-variables --recursive .
$ autopep8 --in-place --aggressive --aggressive --recursive .
```

## 6. Type Checks

```command
$ mypy .
Success: no issues found in 6 source files
```

## 7. Build

```command
$ python -m build
$ pipx install ./dist/spreen_pr-1.0.0-py3-none-any.whl
```

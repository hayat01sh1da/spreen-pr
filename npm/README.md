## 1. Environment

- Node.js v26.15.1
- pnpm 12.31.0

## 2. Installation

```command
$ npm install --global spreen-pr
```

Or run it without installing: `npx --package spreen-pr pr-title`.  
Requires Node.js 22.18 or later.

For development, install the dependencies with pnpm:

```command
$ pnpm install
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
{"title":"[Hotfix][service] Fix Login Crash","labels":["Hotfix","service"]}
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

As a library (ES modules, with type definitions):

```ts
import { Application } from 'spreen-pr';

Application.run({ branchName: 'hayat01sh1da/issue-89/service/improve-onboarding-flow' });
// => "[service] Improve Onboarding Flow"

const application = new Application({ branchName: 'hayat01sh1da/issue-90/hotfix/service/fix_login_crash' });
application.title;  // => "[Hotfix][service] Fix Login Crash"
application.labels; // => ["Hotfix", "service"]
```

## 4. Unit Test

```command
$ pnpm test
```

## 5. Static Code Analysis

```command
$ pnpm lint
```

## 6. Type Checks

```command
$ pnpm typecheck
```

## 7. Build & Release

```command
$ pnpm pack
$ npm install --global ./spreen-pr-2.0.0.tgz
```

Releases are tagged `npm-vX.Y.Z`; update [CHANGELOG.md](https://github.com/hayat01sh1da/spreen-pr/blob/master/CHANGELOG.md) with every release.

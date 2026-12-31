## 1. Environment

- Ruby 4.1.0
- Gemfile 4.1.0.beta1
- Bundler 4.1.0.beta1

## 2. Installation

```command
$ gem install spreen-pr
```

For development, install the dependencies via Gemfile and Bundler:

```command
$ bundle install
$ bundle lock --add-checksums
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

As a library:

```ruby
require 'spreen_pr' # or require 'spreen-pr'

SpreenPr::Application.run(branch_name: 'hayat01sh1da/issue-89/service/improve-onboarding-flow')
# => "[service] Improve Onboarding Flow"

application = SpreenPr::Application.new(branch_name: 'hayat01sh1da/issue-90/hotfix/service/fix_login_crash')
application.title  # => "[Hotfix][service] Fix Login Crash"
application.labels # => ["Hotfix", "service"]
```

## 4. Unit Test

```command
$ bundle exec rake
```

## 5. Static Code Analysis

```command
$ bundle exec rubocop
```

## 6. Type Checks

```command
$ bundle exec rbs-inline --output sig/generated/ .
🎉 Generated 7 RBS files under sig/generated
$ bundle exec steep check
# Type checking files:

..............

No type error detected. 🫖
```

## 7. Build

```command
$ gem build spreen-pr.gemspec
$ gem install ./spreen-pr-0.2.0.gem
```

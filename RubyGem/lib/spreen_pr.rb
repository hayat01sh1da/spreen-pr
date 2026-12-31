# frozen_string_literal: true
# rbs_inline: enabled

require_relative 'spreen_pr/version'
require_relative 'spreen_pr/application'
require_relative 'spreen_pr/cli'
require_relative 'spreen_pr/error'
require_relative 'spreen_pr/markdown'
require_relative 'spreen_pr/client'
require_relative 'spreen_pr/repository'
require_relative 'spreen_pr/pull_request/change'
require_relative 'spreen_pr/pull_request/row'
require_relative 'spreen_pr/pull_request/template'
require_relative 'spreen_pr/pull_request/description'
require_relative 'spreen_pr/pull_request/opener'
require_relative 'spreen_pr/pull_request/cli'

# Spreens a pull request — the falcon's stoop, then the preen: derives a PR
# title and labels from a topic branch name shaped
# `{user}/{issue}/{category}/{summary}` (with a hotfix special case) and
# prints them as plain text or JSON, or opens the pull request with a
# description written from the diff.
module SpreenPr
end

# frozen_string_literal: true
# rbs_inline: enabled

require 'open3'

module SpreenPr
  # The git repository the pull request is opened from. Only reads: it never
  # commits or pushes.
  class Repository
    Commit = Struct.new(:subject, :body, :files, keyword_init: true)

    attr_reader :root #: String

    # @rbs root: String
    # @rbs return: void
    def initialize(root = '.')
      @root = root
    end

    # @rbs return: String
    def branch
      name = git('branch', '--show-current').strip
      raise Error, 'No branch is checked out; pass --head BRANCH' if name.empty?

      name
    end

    # The default branch of the remote, as far as the clone knows it.
    # @rbs return: String
    def default_branch
      head = try('symbolic-ref', '--short', 'refs/remotes/origin/HEAD').to_s.strip
      return head.delete_prefix('origin/') unless head.empty?

      %w[master main].find { |name| commit(name) } ||
        raise(Error, 'The base branch could not be detected; pass --base BRANCH')
    end

    # `owner/name` on GitHub.
    # @rbs return: String
    def slug
      from_ci = ENV.fetch('GITHUB_REPOSITORY', '')
      return from_ci unless from_ci.empty?

      url = try('remote', 'get-url', 'origin').to_s.strip
      url[%r{[:/]([^/:]+/[^/]+?)(?:\.git)?/?\z}, 1] ||
        raise(Error, 'The GitHub repository could not be read from the remote `origin`')
    end

    # The commit of a branch, the remote copy first.
    # @rbs name: String
    # @rbs return: String?
    def commit(name)
      ["refs/remotes/origin/#{name}", "refs/heads/#{name}"].each do |ref|
        sha = try('rev-parse', '--verify', '--quiet', "#{ref}^{commit}").to_s.strip
        return sha unless sha.empty?
      end
      nil
    end

    # @rbs return: String
    def head_commit
      git('rev-parse', '--verify', 'HEAD').strip
    end

    # What the remote has for the branch right now, nil when it is not pushed.
    # @rbs name: String
    # @rbs return: String?
    def pushed_commit(name)
      git('ls-remote', 'origin', "refs/heads/#{name}").split.first
    end

    # The commit both branches have in common.
    # @rbs base: String
    # @rbs head: String
    # @rbs return: String
    def merge_base(base:, head:)
      sha = commit(base)
      common = try('merge-base', sha, head).to_s.strip if sha
      return common if common && !common.empty?

      raise Error, "No common history with `#{base}`; fetch it first (actions/checkout needs fetch-depth: 0)"
    end

    # @rbs from: String
    # @rbs to: String
    # @rbs return: Array[Commit]
    def commits(from:, to:)
      log = git('log', '--reverse', '--no-merges', '--format=%H%x1f%s%x1f%b%x1e', "#{from}..#{to}")
      log.split("\x1e").map(&:strip).reject(&:empty?).map do |entry|
        sha, subject, body = entry.split("\x1f", 3)
        files = git('diff-tree', '--no-commit-id', '--root', '--name-only', '-r', '-z', sha.to_s).split("\0")
        Commit.new(subject: subject.to_s, body: body.to_s.strip, files:)
      end
    end

    # @rbs from: String
    # @rbs to: String
    # @rbs return: Array[PullRequest::Change]
    def changes(from:, to:)
      range   = ['-M', '--no-ext-diff', '--no-textconv', '--no-color', '--submodule=short', from, to]
      status  = git('diff', '--name-status', '-z', *range).split("\0")
      patches = git('diff', '--unified=0', *range).split(/^diff --git /).drop(1)
      patches.map do |patch|
        kind     = status.shift.to_s[0].to_s
        old_path = status.shift.to_s
        path     = %w[R C].include?(kind) ? status.shift.to_s : old_path
        PullRequest::Change.new(kind:, path:, old_path:, patch:)
      end
    end

    # The number of lines a file has in a commit.
    # @rbs commit: String
    # @rbs path: String
    # @rbs return: Integer
    def line_count(commit:, path:)
      try('show', "#{commit}:#{path}").to_s.lines.length
    end

    # @rbs path: String
    # @rbs return: String?
    def read(path)
      full = File.expand_path(path, root)
      File.read(full, encoding: 'UTF-8').scrub.gsub("\r\n", "\n") if File.file?(full)
    end

    private

    # @rbs *arguments: String
    # @rbs return: String
    def git(*arguments)
      output, error, status = Open3.capture3('git', '-C', root, *arguments, binmode: true)
      raise Error, "git #{arguments.first}: #{error.strip}" unless status.success?

      output.force_encoding(Encoding::UTF_8).scrub
    rescue SystemCallError
      raise Error, 'git is not installed'
    end

    # @rbs *arguments: String
    # @rbs return: String?
    def try(*)
      git(*)
    rescue Error
      nil
    end
  end
end

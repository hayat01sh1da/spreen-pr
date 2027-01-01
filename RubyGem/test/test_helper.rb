# frozen_string_literal: true
# rbs_inline: enabled

require 'fileutils'
require 'json'
require 'minitest/autorun'
require 'tmpdir'
require_relative '../lib/spreen_pr'

# Answers like the GitHub API and remembers what it was asked.
class FakeClient
  attr_reader :calls #: Array[untyped]

  # @rbs open_pulls: Array[untyped]
  # @rbs assignable: Array[String]
  # @rbs return: void
  def initialize(open_pulls: [], assignable: ['octocat'])
    @open_pulls = open_pulls
    @assignable = assignable
    @calls      = [] #: Array[untyped]
  end

  # @rbs path: String
  # @rbs return: untyped
  def get(path)
    calls << [:get, path]
    @open_pulls
  end

  # @rbs path: String
  # @rbs payload: Hash[Symbol, untyped]
  # @rbs return: untyped
  def post(path:, payload:)
    calls << [:post, path, payload]
    if path.end_with?('/assignees')
      return { 'assignees' => (payload[:assignees] & @assignable).map { |login| { 'login' => login } } }
    end

    { 'number' => 7, 'html_url' => 'https://github.com/me/tool/pull/7', 'user' => { 'login' => 'octocat' } }
  end

  # @rbs path: String
  # @rbs payload: Hash[Symbol, untyped]
  # @rbs return: untyped
  def patch(path:, payload:)
    calls << [:patch, path, payload]
    {}
  end
end

# A pushed topic branch next to its remote.
class TopicBranchTest < Minitest::Test
  BRANCH = 'me/issue-12/service/improve-login'

  def setup
    @environment = ENV.to_h
    %w[GITHUB_REPOSITORY GITHUB_OUTPUT GITHUB_SERVER_URL GITHUB_API_URL].each { |name| ENV.delete(name) }
    @root  = Dir.mktmpdir
    @start = Dir.pwd
    @work  = File.join(root, 'work')
    system('git', 'init', '--quiet', '--bare', '--initial-branch=master', File.join(root, 'me', 'tool.git'),
           exception: true)
    system('git', 'init', '--quiet', '--initial-branch=master', work, exception: true)
    git('remote', 'add', 'origin', File.join(root, 'me', 'tool.git'))
    commit({ 'lib/login.rb' => "def old\nend\n", 'version.txt' => "1.0\n", 'gone.txt' => "x\n" }, 'Start')
    git('push', '--quiet', 'origin', 'master')
    git('switch', '--quiet', '--create', BRANCH)
    Dir.chdir(work)
  end

  def teardown
    Dir.chdir(@start)
    FileUtils.remove_entry(root)
    ENV.replace(@environment)
  end

  private

  attr_reader :root #: String
  attr_reader :work #: String

  # @rbs files: Hash[String, String]
  # @rbs message: String
  # @rbs return: void
  def commit(files, message)
    files.each do |path, content|
      FileUtils.mkdir_p(File.dirname(File.join(work, path)))
      File.binwrite(File.join(work, path), content)
    end
    git('add', '--all')
    git('-c', 'user.name=test', '-c', 'user.email=test@example.invalid', '-c', 'commit.gpgsign=false',
        'commit', '--quiet', '--message', message)
  end

  # @rbs *arguments: String
  # @rbs return: void
  def git(*)
    system('git', '-C', work, *, exception: true)
  end
end

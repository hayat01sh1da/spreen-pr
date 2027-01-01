# frozen_string_literal: true
# rbs_inline: enabled

require 'uri'

module SpreenPr
  module PullRequest
    # Opens the pull request of a pushed branch and assigns it.
    class Opener
      attr_reader :head #: String
      attr_reader :base #: String

      # @rbs repository: Repository
      # @rbs head: String?
      # @rbs base: String?
      # @rbs title: String?
      # @rbs template: String?
      # @rbs return: void
      def initialize(repository:, head: nil, base: nil, title: nil, template: nil)
        @repository = repository
        @head       = head || repository.branch
        @base       = base || repository.default_branch
        @given      = title
        @template   = template
        raise Error, "`#{@head}` is the base branch; switch to a topic branch" if @head == @base
      end

      # @rbs return: String
      def title
        @title ||= @given || Application.run(branch_name: head)
      end

      # @rbs return: String
      def body
        @body ||= Description.new(
          title:, head:, base:, slug: repository.slug, commits: repository.commits(from:, to:), changes:,
          sizes: ->(change) { sizes_of(change) }
        ).render(Template.load(repository:, path: @template))
      end

      # @rbs return: bool
      def changed?
        changes.any?
      end

      # The open pull request of the branch.
      # @rbs client: untyped
      # @rbs return: Hash[String, untyped]?
      def existing(client)
        owner = repository.slug.split('/').first
        query = URI.encode_www_form(state: 'open', head: "#{owner}:#{head}", base:)
        client.get("repos/#{repository.slug}/pulls?#{query}").first
      end

      # Without assignees, whoever opened the pull request is assigned.
      # @rbs client: untyped
      # @rbs assignees: Array[String]
      # @rbs draft: bool
      # @rbs return: [Hash[String, untyped], Array[String]]
      def open(client:, assignees: [], draft: false)
        ensure_pushed
        pull = client.post(path: "repos/#{repository.slug}/pulls", payload: { title:, head:, base:, body:, draft: })
        wanted = assignees.empty? ? [pull.dig('user', 'login')] : assignees
        [pull, assign(client, pull['number'], wanted)]
      end

      # @rbs client: untyped
      # @rbs pull: Hash[String, untyped]
      # @rbs return: Hash[String, untyped]
      def update(client:, pull:)
        ensure_pushed
        client.patch(path: "repos/#{repository.slug}/pulls/#{pull['number']}", payload: { body: })
      end

      private

      # The number of lines before and after the change.
      # @rbs change: Change
      # @rbs return: [Integer, Integer]
      def sizes_of(change)
        [repository.line_count(commit: from, path: change.old_path),
         repository.line_count(commit: to, path: change.path)]
      end

      attr_reader :repository #: Repository

      # @rbs return: Array[Change]
      def changes
        @changes ||= repository.changes(from:, to:)
      end

      # @rbs return: String
      def from
        @from ||= repository.merge_base(base:, head: to)
      end

      # The checked-out commit when the branch is checked out, as in CI.
      # @rbs return: String
      def to
        @to ||= current? ? repository.head_commit : checked(repository.commit(head))
      end

      # @rbs return: bool
      def current?
        repository.branch == head
      rescue Error
        repository.commit(head).nil?
      end

      # @rbs sha: String?
      # @rbs return: String
      def checked(sha)
        sha || raise(Error, "Branch `#{head}` does not exist")
      end

      # @rbs return: void
      def ensure_pushed
        return if repository.pushed_commit(head) == to

        raise Error, "`#{head}` is not up to date on the remote; run `git push -u origin #{head}` first"
      end

      # GitHub ignores users who cannot be assigned, so the answer is compared
      # with the request.
      # @rbs client: untyped
      # @rbs number: Integer
      # @rbs wanted: Array[String]
      # @rbs return: Array[String]
      def assign(client, number, wanted)
        answer = client.post(path: "repos/#{repository.slug}/issues/#{number}/assignees",
                             payload: { assignees: wanted })
        got = answer.fetch('assignees').map { |user| user['login'].downcase }
        wanted.reject { |login| got.include?(login.downcase) }
      rescue Error
        wanted
      end
    end
  end
end

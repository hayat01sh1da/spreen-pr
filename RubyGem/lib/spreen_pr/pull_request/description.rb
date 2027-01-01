# frozen_string_literal: true
# rbs_inline: enabled

require 'erb'

module SpreenPr
  module PullRequest
    # Writes the description from what git knows: the commits say why, the
    # diff says what. A reason nobody wrote down is left as a comment.
    class Description
      ROW_LIMIT       = 50
      COMMIT_LIMIT    = 5
      REFERENCE_LIMIT = 20
      PROSE_LIMIT     = 4_000
      BODY_LIMIT      = 65_000 # GitHub accepts 65,536 characters
      TRAILER         = /\A(?:[\w-]+-by: |🤖 )/i
      LIST            = /\A\s*(?:[-*+]|\d+\.)\s|\A {4}/
      NO_REASON       = '<!-- Explain why this change is needed: no commit message says so. -->'

      # @rbs title: String
      # @rbs head: String
      # @rbs base: String
      # @rbs slug: String
      # @rbs commits: Array[Repository::Commit]
      # @rbs changes: Array[Change]
      # @rbs sizes: ^(Change) -> [Integer, Integer]
      # @rbs return: void
      def initialize(title:, head:, base:, slug:, commits:, changes:, sizes:)
        @title   = title
        @head    = head
        @base    = base
        @slug    = slug
        @commits = commits
        @changes = changes
        @sizes   = sizes
      end

      # @rbs template: Template
      # @rbs return: String
      def render(template)
        body = template.fill(overview:, changes: table, summary:, references:)
        body.length > BODY_LIMIT ? "#{body[0, BODY_LIMIT]}\n\n…\n" : body
      end

      private

      attr_reader :title #: String
      attr_reader :head #: String
      attr_reader :base #: String
      attr_reader :slug #: String
      attr_reader :commits #: Array[Repository::Commit]
      attr_reader :changes #: Array[Change]
      attr_reader :sizes #: ^(Change) -> [Integer, Integer]

      # @rbs return: String
      def overview
        topic  = Markdown.plain(title.sub(/\A(?:\[[^\]]*\])+\s*/, ''))
        count  = Markdown.plural(count: commits.length, noun: 'commit')
        lead   = "**#{topic}**: #{count} from `#{head}` into `#{base}`.  \n"
        "#{lead}\n#{reasons.empty? ? NO_REASON : reasons}"
      end

      # The bodies of the commit messages, without their trailers.
      # @rbs return: String
      def reasons
        @reasons ||= begin
          paragraphs = commits.flat_map { |commit| commit.body.split(/\n{2,}/) }.filter_map { |text| paragraph(text) }
          length = 0
          paragraphs.uniq.take_while { |text| (length += text.length) <= PROSE_LIMIT }.join("\n")
        end
      end

      # @rbs text: String
      # @rbs return: String?
      def paragraph(text)
        lines = text.lines(chomp: true).grep_v(TRAILER)
        return if lines.all? { |line| line.strip.empty? }
        return "#{lines.map { |line| Markdown.plain(line) }.join("\n")}\n" if lines.any?(LIST)

        Markdown.prose(Markdown.plain(lines.map(&:strip).join(' ')))
      end

      # @rbs return: String
      def table
        rows = changes.first(ROW_LIMIT).map { |change| Row.new(change:, commits:, sizes:).cells }
        rest = changes.drop(ROW_LIMIT)
        rows << [Markdown.plural(count: rest.length, noun: 'more file'), '-', '-', totals(rest)] if rest.any?
        Markdown.table(headings: ['Files', 'Before', 'After', 'Changes & Differences'], rows:)
      end

      # @rbs return: String
      def summary
        lines = commits.first(COMMIT_LIMIT).map { |commit| Markdown.plain(commit.subject) }
        more  = commits.length - COMMIT_LIMIT
        lines << Markdown.plural(count: more, noun: 'more commit') if more.positive?
        lines << "#{Markdown.plural(count: changes.length, noun: 'file')} changed (#{kinds}), #{totals(changes)}"
        tests = changes.count(&:test?)
        test_files = Markdown.plural(count: tests, noun: 'test file')
        lines << (tests.zero? ? 'No test files are changed' : "#{test_files} changed")
        lines.map { |line| "- #{line}\n" }.join
      end

      # @rbs return: String
      def kinds
        counts = {
          'added' => changes.count(&:added?),
          'renamed' => changes.count(&:renamed?),
          'removed' => changes.count(&:deleted?)
        }
        counts['modified'] = changes.length - counts.values.sum
        counts.reject { |_, count| count.zero? }.map { |kind, count| "#{count} #{kind}" }.join(', ')
      end

      # @rbs list: Array[Change]
      # @rbs return: String
      def totals(list)
        "+#{list.sum { |change| change.added.length }} / -#{list.sum { |change| change.removed.length }} lines"
      end

      # @rbs return: String
      def references
        root  = "#{ENV.fetch('GITHUB_SERVER_URL', 'https://github.com')}/#{slug}"
        files = changes.reject(&:deleted?)
        links = files.first(REFERENCE_LIMIT).map do |change|
          label = change.path.gsub(/[\\\[\]_*]/) { |char| "\\#{char}" }
          "- [#{label}](#{root}/blob/#{encode(head)}/#{encode(change.path)})\n"
        end
        links.unshift("- [Issue ##{issue}](#{root}/issues/#{issue})\n") if issue
        links << "- [All changes](#{root}/compare/#{encode(base)}...#{encode(head)})\n"
        links.join
      end

      # The issue number in a branch such as `user/issue-89/service/topic`.
      # @rbs return: String?
      def issue
        head.split('/')[0..-2].to_a.filter_map { |segment| segment[/\A(?:issues?[-_]?)?#?(\d+)\z/i, 1] }.first
      end

      # @rbs path: String
      # @rbs return: String
      def encode(path)
        path.split('/').map { |segment| ERB::Util.url_encode(segment) }.join('/')
      end
    end
  end
end

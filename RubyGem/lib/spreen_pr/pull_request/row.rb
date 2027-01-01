# frozen_string_literal: true
# rbs_inline: enabled

module SpreenPr
  module PullRequest
    # One row of the table of changes.
    class Row
      NAME_LIMIT    = 5
      SUBJECT_LIMIT = 3

      # @rbs change: Change
      # @rbs commits: Array[Repository::Commit]
      # @rbs sizes: ^(Change) -> [Integer, Integer]
      # @rbs return: void
      def initialize(change:, commits:, sizes:)
        @change  = change
        @commits = commits
        @sizes   = sizes
      end

      # @rbs return: Array[String]
      def cells
        [Markdown.code(change.path), *sides, details]
      end

      private

      attr_reader :change #: Change
      attr_reader :commits #: Array[Repository::Commit]
      attr_reader :sizes #: ^(Change) -> [Integer, Integer]

      # The file before and after the change.
      # @rbs return: Array[String]
      def sides
        return ['-', 'New file'] if change.added?
        return ['Existing file', 'Removed'] if change.deleted?

        paths    = change.renamed? ? [change.old_path, change.path].map { |path| Markdown.code(path) } : [nil, nil]
        contents = change.binary? ? [nil, nil] : quoted || measured
        paths.zip(contents).map { |side| side.any? ? side.compact.join('<br />') : '-' }
      end

      # A change of one or two lines is quoted, a larger one is measured.
      # @rbs return: Array[String]?
      def quoted
        pair = [change.removed, change.added]
        return unless pair.map(&:length).uniq.one? && pair.first&.length&.between?(1, 2)
        return if pair.flatten.any? { |line| line.strip.empty? }

        pair.map { |lines| lines.map { |line| Markdown.code(line) }.uniq.join('<br />') }
      end

      # @rbs return: Array[String]
      def measured
        sizes.call(change).map { |count| Markdown.plural(count:, noun: 'line') }
      end

      # @rbs return: String
      def details
        parts = change.definitions.map { |verb, names| "#{verb} #{listing(names)}" }
        parts.concat(subjects) if commits.length > 1
        parts << (change.binary? ? 'Binary file' : "+#{change.added.length} / -#{change.removed.length} lines")
        parts.join('<br />')
      end

      # @rbs names: Array[String]
      # @rbs return: String
      def listing(names)
        shown = names.first(NAME_LIMIT).map { |name| "`#{name}`" }.join(', ')
        names.length > NAME_LIMIT ? "#{shown} and #{names.length - NAME_LIMIT} more" : shown
      end

      # @rbs return: Array[String]
      def subjects
        touching = commits.select { |commit| commit.files.intersect?([change.path, change.old_path]) }
        touching.map { |commit| Markdown.plain(commit.subject) }.uniq.first(SUBJECT_LIMIT)
      end
    end
  end
end

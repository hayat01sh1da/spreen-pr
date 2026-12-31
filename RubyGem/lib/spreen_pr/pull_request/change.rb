# frozen_string_literal: true
# rbs_inline: enabled

module SpreenPr
  module PullRequest
    # One file of the diff.
    class Change
      CODE = /\.(?:rb|rake|py|js|jsx|mjs|cjs|ts|tsx|vue|go|rs|java|kt|php|cs|swift)\z/
      DEFINITION = /
        \A\s*(?:(?:export|default|public|private|protected|static|async|abstract|final|pub)\s+)*
        (?:def|class|module|function|interface|enum|struct|trait|func|fn)\s+
        (?:self\.)?([A-Za-z]\w*(?:::\w+)*[?!]?)
      /x
      TEST = %r{(?:\A|/)(?:tests?|spec|__tests__)/|(?:\A|/)test_[^/]+\z|[._](?:test|spec)\.[^/]+\z}

      attr_reader :kind #: String
      attr_reader :path #: String
      attr_reader :old_path #: String
      attr_reader :added #: Array[String]
      attr_reader :removed #: Array[String]

      # @rbs kind: String
      # @rbs path: String
      # @rbs old_path: String
      # @rbs patch: String
      # @rbs return: void
      def initialize(kind:, path:, old_path:, patch:)
        @kind     = kind
        @path     = path
        @old_path = old_path
        @binary   = patch.match?(/^(?:Binary files |GIT binary patch)/)
        lines     = hunks(patch)
        @added    = lines.filter_map { |line| line[1..] if line.start_with?('+') }
        @removed  = lines.filter_map { |line| line[1..] if line.start_with?('-') }
      end

      # @rbs return: bool
      def binary? = @binary

      # @rbs return: bool
      def test? = path.match?(TEST)

      # @rbs return: bool
      def added? = %w[A C].include?(kind)

      # @rbs return: bool
      def deleted? = kind == 'D'

      # @rbs return: bool
      def renamed? = kind == 'R'

      # The names defined on both sides are the ones whose definition changed.
      # Names with a leading underscore are private and left out.
      # @rbs return: Hash[String, Array[String]]
      def definitions
        return {} unless path.match?(CODE)

        after  = names(added)
        before = names(removed)
        { 'Adds' => after - before, 'Changes' => after & before, 'Removes' => before - after }.reject do |_, v|
          v.empty?
        end
      end

      private

      # The changed lines, without the file headers before the first hunk.
      # @rbs patch: String
      # @rbs return: Array[String]
      def hunks(patch)
        patch.lines(chomp: true).drop_while { |line| !line.start_with?('@@') }
      end

      # @rbs lines: Array[String]
      # @rbs return: Array[String]
      def names(lines)
        lines.filter_map { |line| line[DEFINITION, 1] }.uniq
      end
    end
  end
end

# frozen_string_literal: true
# rbs_inline: enabled

module SpreenPr
  module PullRequest
    # A pull request template, split at its `##` headings. A section the tool
    # knows by its heading is filled in; every other part stays as written.
    class Template
      PATHS = %w[
        .github/PULL_REQUEST_TEMPLATE.md .github/pull_request_template.md
        PULL_REQUEST_TEMPLATE.md pull_request_template.md
        docs/PULL_REQUEST_TEMPLATE.md docs/pull_request_template.md
      ].freeze #: Array[String]

      DEFAULT = <<~TEMPLATE
        ## 1. Overview

        ## 2. Key Changes & Differences

        ## 3. Summary

        ## 4. References
      TEMPLATE

      SECTIONS = {
        overview: /overview|description|purpose|background/i,
        changes: /change|difference/i,
        summary: /summary/i,
        references: /reference|link/i
      }.freeze #: Hash[Symbol, Regexp]

      # @rbs repository: Repository
      # @rbs path: String?
      # @rbs return: Template
      def self.load(repository:, path: nil)
        return new(PATHS.lazy.filter_map { |name| repository.read(name) }.first || DEFAULT) unless path

        new(repository.read(path) || raise(Error, "Template `#{path}` does not exist"))
      end

      # @rbs text: String
      # @rbs return: void
      def initialize(text)
        @text = text
      end

      # @rbs contents: Hash[Symbol, String]
      # @rbs return: String
      def fill(contents)
        left = SECTIONS.keys
        filled = parts.map do |heading, body|
          key = left.find { |name| heading.match?(SECTIONS.fetch(name)) } unless heading.empty?
          next "#{heading}#{body}" unless key

          left.delete(key)
          "#{heading.chomp}\n\n#{contents.fetch(key).delete_suffix("\n")}\n\n"
        end
        "#{filled.join.rstrip}\n"
      end

      private

      attr_reader :text #: String

      # Heading and body pairs. Headings inside comments and code blocks do
      # not count.
      # @rbs return: Array[[String, String]]
      def parts
        found   = [['', +'']] #: Array[[String, String]]
        comment = fence = false
        text.each_line do |line|
          fence = !fence if !comment && line.match?(/\A\s*(?:```|~~~)/)
          if !comment && !fence && line.match?(/\A##\s/)
            found << [line, +'']
          else
            found.last&.last&.<<(line)
          end
          comment = open_comment?(line, comment) unless fence
        end
        found
      end

      # @rbs line: String
      # @rbs comment: bool
      # @rbs return: bool
      def open_comment?(line, comment)
        opening = line.rindex('<!--')
        closing = line.rindex('-->')
        return comment unless opening || closing

        (opening || -1) > (closing || -1)
      end
    end
  end
end

# frozen_string_literal: true
# rbs_inline: enabled

module SpreenPr
  # Markdown fragments the description is made of.
  module Markdown
    CELL_LIMIT = 120

    module_function

    # @rbs headings: Array[String]
    # @rbs rows: Array[Array[String]]
    # @rbs return: String
    def table(headings:, rows:)
      lines = [headings, *rows].map { |cells| "|#{cells.join(' |')} |\n" }
      lines.insert(1, "|#{':-|' * headings.length}\n").join
    end

    # A code span that survives backticks and pipes. Inside a table no escape
    # keeps every pipe intact, so text with one is spelled out in HTML.
    # @rbs text: String
    # @rbs return: String
    def code(text)
      text  = text.strip
      text  = "#{text[0, CELL_LIMIT]}…" if text.length > CELL_LIMIT
      return "<code>#{text.gsub(/[^\w\s]/) { |char| "&##{char.ord};" }}</code>" if text.include?('|')

      fence = '`' * ((text.scan(/`+/).map(&:length).max || 0) + 1)
      pad   = text.start_with?('`') || text.end_with?('`') ? ' ' : ''
      "#{fence}#{pad}#{text}#{pad}#{fence}"
    end

    # Text from a commit message: no table breaks, no HTML and no mentions,
    # so that `@types/node` does not notify anybody.
    # @rbs text: String
    # @rbs return: String
    def plain(text)
      text.split(/(`[^`]*`)/).map do |part|
        next part.include?('|') ? code(part[1..-2].to_s) : part if part.start_with?('`') && part.length > 1

        part.gsub('\\') { '\\\\' }.gsub('<', '&lt;').gsub('|', '&#124;').gsub(/@(?=\w)/, '@<!-- -->')
      end.join
    end

    # One sentence per line, each ending with a Markdown line break.
    # @rbs paragraph: String
    # @rbs return: String
    def prose(paragraph)
      sentences = paragraph.split.join(' ').split(/(?<=[.!?]) (?=[A-Z`"(\[*])|(?<=。)/)
      sentences.map { |sentence| "#{sentence.strip}  \n" }.join
    end

    # @rbs count: Integer
    # @rbs noun: String
    # @rbs return: String
    def plural(count:, noun:)
      "#{count} #{noun}#{'s' unless count == 1}"
    end
  end
end

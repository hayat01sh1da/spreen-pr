# frozen_string_literal: true
# rbs_inline: enabled

require 'optparse'

module SpreenPr
  module PullRequest
    # Command line interface behind the `pr-open` executable.
    class CLI
      # @rbs argv: Array[String]
      # @rbs client: untyped
      # @rbs return: Integer
      def self.start(argv: ARGV, client: Client.new)
        new(argv:, client:).run
      end

      # @rbs argv: Array[String]
      # @rbs client: untyped
      # @rbs return: void
      def initialize(argv:, client:)
        @argv      = argv.dup
        @client    = client
        @options   = {} #: Hash[Symbol, untyped]
        @assignees = [] #: Array[String]
        @draft     = false
        @update    = false
        @dry_run   = false
        @output    = nil #: String?
        @action    = :open_pull_request
      end

      # @rbs return: Integer
      def run
        parser.parse!(argv)
        raise Error, "Unexpected arguments: #{argv.join(' ')}" unless argv.empty?

        __send__(action)
        0
      rescue Error, ArgumentError, SystemCallError, OptionParser::ParseError => e
        warn e.message
        1
      end

      private

      attr_reader :argv #: Array[String]
      attr_reader :client #: untyped
      attr_reader :options #: Hash[Symbol, untyped]
      attr_reader :assignees #: Array[String]
      attr_reader :action #: Symbol

      # @rbs return: void
      def open_pull_request
        opener = Opener.new(repository: Repository.new, **options)
        unless opener.changed?
          puts "`#{opener.head}` has no changes against `#{opener.base}`."
          return write_outputs(created: false)
        end

        output = @output
        File.binwrite(output, opener.body) if output
        return puts("Title: #{opener.title}", '', opener.body) if @dry_run

        pull = opener.existing(client)
        pull ? keep(opener, pull) : create(opener)
      end

      # @rbs opener: Opener
      # @rbs return: void
      def create(opener)
        pull, ignored = opener.open(client:, assignees:, draft: @draft)
        puts "Opened #{pull['html_url']}"
        warn "Could not assign #{ignored.join(', ')}" if ignored.any?
        write_outputs(created: true, number: pull['number'], url: pull['html_url'], title: opener.title)
      end

      # @rbs opener: Opener
      # @rbs pull: Hash[String, untyped]
      # @rbs return: void
      def keep(opener, pull)
        opener.update(client:, pull:) if @update
        puts "#{@update ? 'Updated the description of' : 'Already open:'} #{pull['html_url']}"
        write_outputs(created: false, number: pull['number'], url: pull['html_url'], title: pull['title'])
      end

      # Step outputs for the workflow that runs the command.
      # @rbs **outputs: untyped
      # @rbs return: void
      def write_outputs(**outputs)
        path = ENV.fetch('GITHUB_OUTPUT', '')
        return if path.empty?

        File.write(path, outputs.map { |key, value| "#{key}=#{value.to_s.gsub(/[\r\n]+/, ' ')}\n" }.join, mode: 'a')
      end

      # @rbs return: void
      def print_version
        puts VERSION
      end

      # @rbs return: void
      def print_help
        puts parser
      end

      # @rbs return: OptionParser
      def parser
        @parser ||= OptionParser.new('Usage: pr-open [options]') do |opt|
          opt.on('--base BRANCH', 'Branch to merge into (default: the default branch)') { |v| options[:base] = v }
          opt.on('--head BRANCH', 'Topic branch (default: the current branch)') { |v| options[:head] = v }
          opt.on('--title TITLE', 'Title (default: derived from the branch name)') { |v| options[:title] = v }
          opt.on('--template PATH', 'Template (default: .github/PULL_REQUEST_TEMPLATE.md)') do |v|
            options[:template] = v
          end
          opt.on('--assignee LOGIN', 'User to assign, repeatable (default: the author)') { |v| assignees << v }
          opt.on('--draft', 'Open the pull request as a draft') { @draft = true }
          opt.on('--update', 'Rewrite the description when the pull request is already open') { @update = true }
          opt.on('--body PATH', 'Also write the description to PATH') { |v| @output = v }
          opt.on('--dry-run', 'Print the title and the description without opening anything') { @dry_run = true }
          opt.on('--version', 'Print the version') { @action = :print_version }
          opt.on('-h', '--help', 'Print this help') { @action = :print_help }
        end
      end
    end
  end
end

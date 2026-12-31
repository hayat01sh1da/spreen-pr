/**
 * Spreens a pull request — the falcon's stoop, then the preen: derives a PR
 * title and labels from a topic branch name shaped
 * `{user}/{issue}/{category}/{summary}` (with a hotfix special case) and
 * prints them as plain text or JSON, or opens the pull request with a
 * description written from the diff.
 */
export { Application } from './application.ts';
export { CLI } from './cli.ts';
export { Client } from './client.ts';
export type { API, ClientOptions } from './client.ts';
export { SpreenPrError } from './error.ts';
export { Change } from './pull-request/change.ts';
export { CLI as PullRequestCLI } from './pull-request/cli.ts';
export { Description } from './pull-request/description.ts';
export { Opener } from './pull-request/opener.ts';
export type { OpenerOptions, PullRequest } from './pull-request/opener.ts';
export { Template } from './pull-request/template.ts';
export { Repository } from './repository.ts';
export type { Commit } from './repository.ts';
export type { Output, Streams } from './streams.ts';
export { VERSION } from './version.ts';

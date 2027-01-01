import { SpreenPrError } from './error.ts';

/** The part of the GitHub API a pull request needs. */
export interface API {
  get(path: string): Promise<unknown>;
  post(args: { path: string; payload: object }): Promise<unknown>;
  patch(args: { path: string; payload: object }): Promise<unknown>;
}

export interface ClientOptions {
  /** Defaults to the environment variable GH_TOKEN or GITHUB_TOKEN. */
  token?: string;
  url?: string;
  /** In milliseconds. */
  timeout?: number;
}

interface Answer {
  status: number;
  ok: boolean;
  text: string;
}

interface Failure {
  message?: string;
  errors?: (string | { message?: string })[];
}

/** Follows no redirects, so the token only ever reaches the API itself. */
export class Client implements API {
  readonly #token: string | undefined;
  readonly #url: string;
  readonly #timeout: number;

  constructor({ token, url, timeout = 30_000 }: ClientOptions = {}) {
    this.#token = [token, process.env.GH_TOKEN, process.env.GITHUB_TOKEN].find(Boolean);
    this.#url = url ?? process.env.GITHUB_API_URL ?? 'https://api.github.com';
    this.#timeout = timeout;
  }

  get(path: string): Promise<unknown> {
    return this.#call('GET', path);
  }

  post({ path, payload }: { path: string; payload: object }): Promise<unknown> {
    return this.#call('POST', path, payload);
  }

  patch({ path, payload }: { path: string; payload: object }): Promise<unknown> {
    return this.#call('PATCH', path, payload);
  }

  async #call(method: string, path: string, payload?: object): Promise<unknown> {
    if (!this.#token) {
      throw new SpreenPrError('Set GH_TOKEN or GITHUB_TOKEN to a token that may write pull requests');
    }
    const { status, ok, text } = await this.#request(method, path, payload);
    const body = parse(status, text);
    if (ok) return body;

    const { message, errors = [] } = body as Failure;
    const details = errors.map((error) => (typeof error === 'string' ? error : error.message));
    throw new SpreenPrError(`GitHub answered ${status}: ${[message, ...details].filter(Boolean).join(' - ')}`);
  }

  async #request(method: string, path: string, payload?: object): Promise<Answer> {
    try {
      const response = await fetch(`${this.#url}/${path}`, {
        method,
        headers: {
          'User-Agent': 'spreen-pr',
          Accept: 'application/vnd.github+json',
          'Content-Type': 'application/json',
          Authorization: `Bearer ${this.#token}`,
        },
        body: payload ? JSON.stringify(payload) : null,
        redirect: 'manual',
        signal: AbortSignal.timeout(this.#timeout),
      });
      return { status: response.status, ok: response.ok, text: await response.text() };
    } catch (error) {
      // fetch hides the reason, such as a refused connection, in the cause.
      const { message, cause } = error as Error;
      throw new SpreenPrError(`GitHub could not be reached: ${cause instanceof Error ? cause.message : message}`);
    }
  }
}

function parse(status: number, text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    throw new SpreenPrError(`GitHub answered ${status} without JSON`);
  }
}

"""The part of the GitHub API a pull request needs."""

import json
import os
import urllib.error
import urllib.request
from typing import Any

from .error import SpreenPrError


class _NoRedirects(urllib.request.HTTPRedirectHandler):
    """The token must only ever reach the API itself."""

    def redirect_request(self, *_: Any, **__: Any) -> None:
        return None


class Client:
    def __init__(self, *, token: str | None = None, url: str | None = None,
                 timeout: int = 30) -> None:
        self._token = token or os.environ.get('GH_TOKEN') \
            or os.environ.get('GITHUB_TOKEN') or ''
        self._url = url or os.environ.get('GITHUB_API_URL') \
            or 'https://api.github.com'
        self._timeout = timeout

    def get(self, path: str) -> Any:
        return self._call('GET', path)

    def post(self, *, path: str, payload: dict[str, Any]) -> Any:
        return self._call('POST', path, payload)

    def patch(self, *, path: str, payload: dict[str, Any]) -> Any:
        return self._call('PATCH', path, payload)

    def _call(self, verb: str, path: str,
              payload: dict[str, Any] | None = None) -> Any:
        if not self._token:
            raise SpreenPrError('Set GH_TOKEN or GITHUB_TOKEN to a token that '
                                'may write pull requests')
        request = urllib.request.Request(
            f'{self._url}/{path}', method=verb,
            data=None if payload is None else json.dumps(payload).encode(),
            headers={
                'User-Agent': 'spreen-pr',
                'Accept': 'application/vnd.github+json',
                'Content-Type': 'application/json',
                'Authorization': f'Bearer {self._token}',
            })
        try:
            with urllib.request.build_opener(_NoRedirects).open(
                    request, timeout=self._timeout) as response:
                return self._parse(response.status, response.read())
        except urllib.error.HTTPError as error:
            return self._parse(error.code, error.read())
        except OSError as error:
            raise SpreenPrError(
                f'GitHub could not be reached: {error}') from None

    @staticmethod
    def _parse(status: int, content: bytes) -> Any:
        try:
            body = json.loads(content.decode('utf-8', errors='replace'))
        except ValueError:
            raise SpreenPrError(
                f'GitHub answered {status} without JSON') from None
        if 200 <= status < 300:
            return body
        details = [error.get('message') if isinstance(error, dict) else error
                   for error in body.get('errors') or []]
        reasons = [str(reason) for reason in [body.get('message'), *details]
                   if reason]
        raise SpreenPrError(
            f'GitHub answered {status}: {" - ".join(reasons)}')

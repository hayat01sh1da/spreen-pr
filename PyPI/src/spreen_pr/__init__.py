"""Spreens a pull request — the falcon's stoop, then the preen: derives a
PR title and labels from a topic branch name shaped
``{user}/{issue}/{category}/{summary}`` (with a hotfix special case) and
prints them as plain text or JSON, or opens the pull request with a
description written from the diff."""

from .application import Application

__version__ = '2.0.0'

__all__ = [
    'Application',
    '__version__',
]

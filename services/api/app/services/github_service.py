"""
GitHub Service — Download and analyze public GitHub repositories.

Security:
- Only allows github.com URLs
- Prevents SSRF by restricting to github.com domain
- Enforces download size limit (50 MB)
- Enforces request timeout (30 seconds)
- Never executes repository code
"""

import re
import logging
from urllib.parse import urlparse

import httpx

logger = logging.getLogger(__name__)

MAX_DOWNLOAD_SIZE = 50 * 1024 * 1024  # 50 MB
DOWNLOAD_TIMEOUT = 30  # seconds

# Strict pattern: https://github.com/{owner}/{repo}
GITHUB_URL_PATTERN = re.compile(
    r"^https://github\.com/([a-zA-Z0-9._-]+)/([a-zA-Z0-9._-]+?)(?:\.git)?/?$"
)


class GitHubError(Exception):
    """Custom exception for GitHub-related errors."""
    pass


def validate_github_url(url: str) -> tuple[str, str]:
    """
    Validate that a URL is a legitimate public GitHub repository URL.
    Returns (owner, repo) tuple.

    Security: prevents SSRF by only allowing github.com domain.
    """
    url = url.strip()

    # Parse and validate
    parsed = urlparse(url)

    if parsed.scheme != "https":
        raise GitHubError(
            "Only HTTPS GitHub URLs are supported."
        )

    if parsed.hostname != "github.com":
        raise GitHubError(
            "Only github.com URLs are allowed."
        )

    # Check against strict pattern
    match = GITHUB_URL_PATTERN.match(url)
    if not match:
        raise GitHubError(
            "Invalid GitHub repository URL. Expected format: https://github.com/owner/repo"
        )

    owner = match.group(1)
    repo = match.group(2)

    return owner, repo


async def download_repository(url: str) -> bytes:
    """
    Download a public GitHub repository as a ZIP archive.

    Tries 'main' branch first, falls back to 'master'.

    Security:
    - Only allows github.com URLs
    - Enforces 50 MB download limit
    - 30-second timeout
    - No code execution
    """
    owner, repo = validate_github_url(url)

    # Try main branch first, then master
    branches = ["main", "master"]
    last_error = None

    for branch in branches:
        archive_url = (
            f"https://github.com/{owner}/{repo}"
            f"/archive/refs/heads/{branch}.zip"
        )

        try:
            async with httpx.AsyncClient(
                timeout=DOWNLOAD_TIMEOUT,
                follow_redirects=True,
                max_redirects=5,
            ) as client:
                response = await client.get(archive_url)

                if response.status_code == 404:
                    last_error = GitHubError(
                        f"Branch '{branch}' not found."
                    )
                    continue

                response.raise_for_status()

                content = response.content

                if len(content) > MAX_DOWNLOAD_SIZE:
                    raise GitHubError(
                        f"Repository archive exceeds the {MAX_DOWNLOAD_SIZE // (1024 * 1024)} MB limit."
                    )

                logger.info(
                    f"Downloaded {owner}/{repo} ({branch}): "
                    f"{len(content)} bytes"
                )

                return content

        except httpx.TimeoutException:
            raise GitHubError(
                "GitHub download timed out. The repository may be too large."
            )
        except httpx.HTTPStatusError as e:
            if e.response.status_code == 404:
                last_error = GitHubError(
                    f"Branch '{branch}' not found."
                )
                continue
            raise GitHubError(
                f"GitHub returned HTTP {e.response.status_code}."
            )

    # Both branches failed
    raise GitHubError(
        f"Repository '{owner}/{repo}' not found or not accessible. "
        "Ensure it is a public repository."
    )

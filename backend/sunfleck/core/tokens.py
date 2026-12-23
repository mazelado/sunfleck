"""Secret tokens for links that work without signing in: invitations, calendar feeds and plant
sitters. Only a token's hash is stored, so a copy of the database can't open the links."""

import hashlib
import secrets


def new_token() -> str:
    return secrets.token_urlsafe(32)


def hash_token(token: str) -> str:
    """The hash to store, and to find the token's row by. The tokens are long and random, so a
    plain, fast hash is enough."""
    return hashlib.sha256(token.encode()).hexdigest()

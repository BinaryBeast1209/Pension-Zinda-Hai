from __future__ import annotations

from collections.abc import Callable

import jwt
from fastapi import Depends, HTTPException, Request
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from .db import get_db
from .models import Officer, Pensioner
from .security import decode_token

bearer = HTTPBearer(auto_error=False)

GOV_ROLES = {"L1_OPERATOR", "L2_OFFICER", "L3_MANAGER"}


def client_ip(request: Request) -> str | None:
    fwd = request.headers.get("x-forwarded-for")
    return fwd.split(",")[0].strip() if fwd else (request.client.host if request.client else None)


def _claims(creds: HTTPAuthorizationCredentials | None) -> dict:
    if not creds:
        raise HTTPException(401, "Not authenticated")
    try:
        return decode_token(creds.credentials)
    except jwt.ExpiredSignatureError:
        raise HTTPException(401, "Session expired — please sign in again")
    except jwt.PyJWTError:
        raise HTTPException(401, "Invalid token")


def current_officer(creds: HTTPAuthorizationCredentials | None = Depends(bearer), db: Session = Depends(get_db)) -> Officer:
    c = _claims(creds)
    if c.get("typ") != "officer":
        raise HTTPException(403, "Officer access only")
    o = db.get(Officer, c["sub"])
    if not o or not o.active:
        raise HTTPException(401, "Account disabled")
    return o


def require_roles(*roles: str) -> Callable[[Officer], Officer]:
    allowed = set(roles)

    def dep(o: Officer = Depends(current_officer)) -> Officer:
        if o.role not in allowed:
            raise HTTPException(403, "You do not have permission for this action")
        return o

    return dep


gov_officer = require_roles(*GOV_ROLES)
gov_l2 = require_roles("L2_OFFICER", "L3_MANAGER")
gov_l3 = require_roles("L3_MANAGER")
pda_officer = require_roles("PDA_OFFICER")


def current_pensioner(creds: HTTPAuthorizationCredentials | None = Depends(bearer), db: Session = Depends(get_db)) -> Pensioner:
    c = _claims(creds)
    if c.get("typ") != "pensioner":
        raise HTTPException(403, "Pensioner access only")
    p = db.get(Pensioner, c["sub"])
    if not p:
        raise HTTPException(401, "Unknown pensioner")
    return p


def optional_claims(creds: HTTPAuthorizationCredentials | None = Depends(bearer)) -> dict | None:
    if not creds:
        return None
    try:
        return decode_token(creds.credentials)
    except jwt.PyJWTError:
        return None

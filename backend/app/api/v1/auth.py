"""Authentication router — admin login."""
import logging
from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from pydantic import BaseModel

from app.core.deps import get_db
from app.core.security import verify_password, create_access_token
from app.models.admin import AdminUser

router = APIRouter()
logger = logging.getLogger(__name__)


class Token(BaseModel):
    access_token: str
    token_type: str
    admin_email: str


@router.post("/login", response_model=Token)
async def login(
    form_data: OAuth2PasswordRequestForm = Depends(),
    db: AsyncSession = Depends(get_db),
):
    """Admin login — returns JWT token."""
    result = await db.execute(
        select(AdminUser).where(AdminUser.email == form_data.username)
    )
    user = result.scalar_one_or_none()

    if not user or not verify_password(form_data.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect email or password",
            headers={"WWW-Authenticate": "Bearer"},
        )

    if not user.is_active:
        raise HTTPException(status_code=400, detail="Admin account is disabled")

    token = create_access_token({"sub": user.email, "role": "admin", "id": user.id})
    logger.info(f"Admin login: {user.email}")
    return Token(access_token=token, token_type="bearer", admin_email=user.email)


@router.post("/logout")
async def logout():
    """Client-side logout — just tell the client to clear the token."""
    return {"message": "Logged out. Please discard your token."}

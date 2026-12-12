"""Authentication endpoints."""
from fastapi import APIRouter, Depends, status

from app.dependencies import get_auth_service, get_current_user
from app.schemas.auth import LoginRequest, RegisterRequest, TokenResponse, UserOut
from app.services.auth_service import AuthService

router = APIRouter(prefix="/api/auth", tags=["auth"])


@router.post("/register", response_model=TokenResponse, status_code=status.HTTP_201_CREATED)
async def register(body: RegisterRequest, service: AuthService = Depends(get_auth_service)):
    user = await service.register(body)
    return TokenResponse(access_token=service.issue_token(user), user=UserOut.from_doc(user))


@router.post("/login", response_model=TokenResponse)
async def login(body: LoginRequest, service: AuthService = Depends(get_auth_service)):
    user = await service.login(body)
    return TokenResponse(access_token=service.issue_token(user), user=UserOut.from_doc(user))


@router.get("/me", response_model=UserOut)
async def me(user: dict = Depends(get_current_user)):
    return UserOut.from_doc(user)

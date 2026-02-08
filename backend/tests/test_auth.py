"""
Tests for authentication endpoints.
"""
import pytest
from httpx import AsyncClient


class TestLogin:
    """Tests for POST /api/v1/auth/login"""

    @pytest.mark.asyncio
    async def test_login_success(self, client: AsyncClient, test_user):
        """Test successful login."""
        response = await client.post(
            "/api/v1/auth/login",
            json={"email": "admin@test.com", "password": "testpassword123"}
        )
        assert response.status_code == 200
        data = response.json()
        assert "token" in data
        assert "admin" in data
        assert data["admin"]["email"] == "admin@test.com"

    @pytest.mark.asyncio
    async def test_login_wrong_password(self, client: AsyncClient, test_user):
        """Test login with wrong password."""
        response = await client.post(
            "/api/v1/auth/login",
            json={"email": "admin@test.com", "password": "wrongpassword"}
        )
        assert response.status_code == 401

    @pytest.mark.asyncio
    async def test_login_nonexistent_user(self, client: AsyncClient):
        """Test login with non-existent user."""
        response = await client.post(
            "/api/v1/auth/login",
            json={"email": "nonexistent@test.com", "password": "password"}
        )
        assert response.status_code == 401


class TestRegister:
    """Tests for POST /api/v1/auth/register"""

    @pytest.mark.asyncio
    async def test_register_success(self, client: AsyncClient):
        """Test successful registration."""
        response = await client.post(
            "/api/v1/auth/register",
            json={
                "email": "newuser@test.com",
                "password": "newpassword123",
                "first_name": "New",
                "last_name": "User",
                "phone": "77001112233",
                "business_name": "New Business",
                "business_slug": "new-business",
                "address": "New Address",
                "services": [],
                "masters": [],
                "categories": []
            }
        )
        assert response.status_code == 200
        data = response.json()
        assert "token" in data
        assert "admin" in data
        assert "bookingUrl" in data

    @pytest.mark.asyncio
    async def test_register_duplicate_email(self, client: AsyncClient, test_user):
        """Test registration with existing email."""
        response = await client.post(
            "/api/v1/auth/register",
            json={
                "email": "admin@test.com",  # Already exists
                "password": "newpassword123",
                "first_name": "New",
                "phone": "77001112234",
                "business_name": "Another Business",
                "business_slug": "another-business",
                "address": "Address",
                "services": [],
                "masters": [],
                "categories": []
            }
        )
        assert response.status_code == 400


class TestResetPassword:
    """Tests for POST /api/v1/auth/reset-password"""

    @pytest.mark.asyncio
    async def test_reset_password_no_telegram(self, client: AsyncClient, test_business):
        """Test reset password when Telegram not connected."""
        response = await client.post(
            "/api/v1/auth/reset-password",
            json={"phone": "77001234567"}
        )
        assert response.status_code == 200
        # Should return message about Telegram not connected
        data = response.json()
        assert "message" in data

    @pytest.mark.asyncio
    async def test_reset_password_unknown_phone(self, client: AsyncClient):
        """Test reset password with unknown phone."""
        response = await client.post(
            "/api/v1/auth/reset-password",
            json={"phone": "79999999999"}
        )
        assert response.status_code == 200
        # Should return generic message for security
        data = response.json()
        assert "message" in data

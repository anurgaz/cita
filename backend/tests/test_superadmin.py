"""
Tests for superadmin endpoints.
"""
import pytest
from httpx import AsyncClient


class TestSuperadminLogin:
    """Tests for POST /api/v1/superadmin/login"""

    @pytest.mark.asyncio
    async def test_login_success(self, client: AsyncClient):
        """Test successful superadmin login."""
        response = await client.post(
            "/api/v1/superadmin/login",
            json={"email": "admin", "password": "admin123"}
        )
        assert response.status_code == 200
        data = response.json()
        assert "token" in data
        assert data["admin"]["role"] == "superadmin"

    @pytest.mark.asyncio
    async def test_login_wrong_credentials(self, client: AsyncClient):
        """Test login with wrong credentials."""
        response = await client.post(
            "/api/v1/superadmin/login",
            json={"email": "admin", "password": "wrongpassword"}
        )
        assert response.status_code == 401


@pytest.fixture
async def superadmin_headers(client: AsyncClient) -> dict:
    """Get superadmin auth headers."""
    response = await client.post(
        "/api/v1/superadmin/login",
        json={"email": "admin", "password": "admin123"}
    )
    data = response.json()
    return {"Authorization": f"Bearer {data['token']}"}


class TestSuperadminBusinesses:
    """Tests for superadmin business endpoints"""

    @pytest.mark.asyncio
    async def test_list_businesses_unauthorized(self, client: AsyncClient):
        """Test listing businesses without auth."""
        response = await client.get("/api/v1/superadmin/businesses")
        assert response.status_code == 401

    @pytest.mark.asyncio
    async def test_list_businesses_success(self, client: AsyncClient, superadmin_headers, test_business):
        """Test listing businesses with superadmin auth."""
        response = await client.get(
            "/api/v1/superadmin/businesses",
            headers=superadmin_headers
        )
        assert response.status_code == 200
        data = response.json()
        assert "businesses" in data
        assert "pagination" in data

    @pytest.mark.asyncio
    async def test_get_business(self, client: AsyncClient, superadmin_headers, test_business):
        """Test getting a single business."""
        response = await client.get(
            f"/api/v1/superadmin/businesses/{test_business.id}",
            headers=superadmin_headers
        )
        assert response.status_code == 200
        data = response.json()
        assert data["id"] == test_business.id

    @pytest.mark.asyncio
    async def test_update_business(self, client: AsyncClient, superadmin_headers, test_business):
        """Test updating a business."""
        response = await client.put(
            f"/api/v1/superadmin/businesses/{test_business.id}",
            headers=superadmin_headers,
            json={"name": "Updated Business Name"}
        )
        assert response.status_code == 200
        data = response.json()
        assert data["name"] == "Updated Business Name"

    @pytest.mark.asyncio
    async def test_delete_business(self, client: AsyncClient, superadmin_headers, test_business):
        """Test deleting a business."""
        response = await client.delete(
            f"/api/v1/superadmin/businesses/{test_business.id}",
            headers=superadmin_headers
        )
        assert response.status_code == 200


class TestSuperadminBookings:
    """Tests for superadmin booking endpoints"""

    @pytest.mark.asyncio
    async def test_list_bookings(self, client: AsyncClient, superadmin_headers, test_booking):
        """Test listing all bookings."""
        response = await client.get(
            "/api/v1/superadmin/bookings",
            headers=superadmin_headers
        )
        assert response.status_code == 200
        data = response.json()
        assert "bookings" in data
        assert "pagination" in data

    @pytest.mark.asyncio
    async def test_get_booking(self, client: AsyncClient, superadmin_headers, test_booking):
        """Test getting a single booking."""
        response = await client.get(
            f"/api/v1/superadmin/bookings/{test_booking.id}",
            headers=superadmin_headers
        )
        assert response.status_code == 200
        data = response.json()
        assert data["id"] == test_booking.id

    @pytest.mark.asyncio
    async def test_update_booking(self, client: AsyncClient, superadmin_headers, test_booking):
        """Test updating a booking status."""
        response = await client.patch(
            f"/api/v1/superadmin/bookings/{test_booking.id}",
            headers=superadmin_headers,
            json={"status": "confirmed"}
        )
        assert response.status_code == 200
        data = response.json()
        assert data["status"] == "confirmed"

    @pytest.mark.asyncio
    async def test_delete_booking(self, client: AsyncClient, superadmin_headers, test_booking):
        """Test deleting a booking."""
        response = await client.delete(
            f"/api/v1/superadmin/bookings/{test_booking.id}",
            headers=superadmin_headers
        )
        assert response.status_code == 200


class TestSuperadminStats:
    """Tests for superadmin stats endpoint"""

    @pytest.mark.asyncio
    async def test_get_stats(self, client: AsyncClient, superadmin_headers, test_business, test_booking):
        """Test getting platform stats."""
        response = await client.get(
            "/api/v1/superadmin/stats",
            headers=superadmin_headers
        )
        assert response.status_code == 200
        data = response.json()
        assert "totalBusinesses" in data
        assert "totalBookings" in data
        assert "totalServices" in data
        assert "totalMasters" in data

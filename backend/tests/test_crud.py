"""
Tests for CRUD endpoints (services, masters, categories, bookings).
"""
import pytest
from httpx import AsyncClient


class TestServices:
    """Tests for /api/v1/services endpoints"""

    @pytest.mark.asyncio
    async def test_list_services_unauthorized(self, client: AsyncClient):
        """Test listing services without auth."""
        response = await client.get("/api/v1/services/")
        assert response.status_code == 401

    @pytest.mark.asyncio
    async def test_list_services_success(self, client: AsyncClient, auth_headers, test_service):
        """Test listing services with auth."""
        response = await client.get("/api/v1/services/", headers=auth_headers)
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)
        assert len(data) >= 1

    @pytest.mark.asyncio
    async def test_create_service(self, client: AsyncClient, auth_headers):
        """Test creating a service."""
        response = await client.post(
            "/api/v1/services/",
            headers=auth_headers,
            json={
                "name": "New Service",
                "description": "Description",
                "duration": 30,
                "price": 3000.0
            }
        )
        assert response.status_code == 200
        data = response.json()
        assert data["name"] == "New Service"

    @pytest.mark.asyncio
    async def test_update_service(self, client: AsyncClient, auth_headers, test_service):
        """Test updating a service."""
        response = await client.put(
            f"/api/v1/services/{test_service.id}",
            headers=auth_headers,
            json={
                "name": "Updated Service",
                "description": "Updated description",
                "duration": 45,
                "price": 4000.0
            }
        )
        assert response.status_code == 200
        data = response.json()
        assert data["name"] == "Updated Service"

    @pytest.mark.asyncio
    async def test_delete_service(self, client: AsyncClient, auth_headers, test_service):
        """Test deleting a service."""
        response = await client.delete(
            f"/api/v1/services/{test_service.id}",
            headers=auth_headers
        )
        assert response.status_code == 200


class TestMasters:
    """Tests for /api/v1/masters endpoints"""

    @pytest.mark.asyncio
    async def test_list_masters_unauthorized(self, client: AsyncClient):
        """Test listing masters without auth."""
        response = await client.get("/api/v1/masters/")
        assert response.status_code == 401

    @pytest.mark.asyncio
    async def test_list_masters_success(self, client: AsyncClient, auth_headers, test_master):
        """Test listing masters with auth."""
        response = await client.get("/api/v1/masters/", headers=auth_headers)
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)
        assert len(data) >= 1

    @pytest.mark.asyncio
    async def test_create_master(self, client: AsyncClient, auth_headers):
        """Test creating a master."""
        response = await client.post(
            "/api/v1/masters/",
            headers=auth_headers,
            json={"name": "New Master", "service_ids": []}
        )
        assert response.status_code == 200
        data = response.json()
        assert data["name"] == "New Master"

    @pytest.mark.asyncio
    async def test_update_master(self, client: AsyncClient, auth_headers, test_master):
        """Test updating a master."""
        response = await client.put(
            f"/api/v1/masters/{test_master.id}",
            headers=auth_headers,
            json={"name": "Updated Master", "service_ids": []}
        )
        assert response.status_code == 200
        data = response.json()
        assert data["name"] == "Updated Master"

    @pytest.mark.asyncio
    async def test_delete_master(self, client: AsyncClient, auth_headers, test_master):
        """Test deleting a master."""
        response = await client.delete(
            f"/api/v1/masters/{test_master.id}",
            headers=auth_headers
        )
        assert response.status_code == 200


class TestCategories:
    """Tests for /api/v1/categories endpoints"""

    @pytest.mark.asyncio
    async def test_list_categories_unauthorized(self, client: AsyncClient):
        """Test listing categories without auth."""
        response = await client.get("/api/v1/categories/")
        assert response.status_code == 401

    @pytest.mark.asyncio
    async def test_list_categories_success(self, client: AsyncClient, auth_headers, test_category):
        """Test listing categories with auth."""
        response = await client.get("/api/v1/categories/", headers=auth_headers)
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)
        assert len(data) >= 1

    @pytest.mark.asyncio
    async def test_create_category(self, client: AsyncClient, auth_headers):
        """Test creating a category."""
        response = await client.post(
            "/api/v1/categories/",
            headers=auth_headers,
            json={"name": "New Category"}
        )
        assert response.status_code == 200
        data = response.json()
        assert data["name"] == "New Category"

    @pytest.mark.asyncio
    async def test_update_category(self, client: AsyncClient, auth_headers, test_category):
        """Test updating a category."""
        response = await client.put(
            f"/api/v1/categories/{test_category.id}",
            headers=auth_headers,
            json={"name": "Updated Category"}
        )
        assert response.status_code == 200
        data = response.json()
        assert data["name"] == "Updated Category"

    @pytest.mark.asyncio
    async def test_delete_category(self, client: AsyncClient, auth_headers, test_category):
        """Test deleting a category."""
        response = await client.delete(
            f"/api/v1/categories/{test_category.id}",
            headers=auth_headers
        )
        assert response.status_code == 200


class TestBookings:
    """Tests for /api/v1/bookings endpoints"""

    @pytest.mark.asyncio
    async def test_list_bookings_unauthorized(self, client: AsyncClient):
        """Test listing bookings without auth."""
        response = await client.get("/api/v1/bookings/")
        assert response.status_code == 401

    @pytest.mark.asyncio
    async def test_list_bookings_success(self, client: AsyncClient, auth_headers, test_booking):
        """Test listing bookings with auth."""
        response = await client.get("/api/v1/bookings/", headers=auth_headers)
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)
        assert len(data) >= 1

    @pytest.mark.asyncio
    async def test_get_booking(self, client: AsyncClient, auth_headers, test_booking):
        """Test getting a single booking."""
        response = await client.get(
            f"/api/v1/bookings/{test_booking.id}",
            headers=auth_headers
        )
        assert response.status_code == 200
        data = response.json()
        assert data["id"] == test_booking.id

    @pytest.mark.asyncio
    async def test_update_booking_status(self, client: AsyncClient, auth_headers, test_booking):
        """Test updating booking status."""
        response = await client.patch(
            f"/api/v1/bookings/{test_booking.id}",
            headers=auth_headers,
            json={"status": "confirmed"}
        )
        assert response.status_code == 200
        data = response.json()
        assert data["status"] == "confirmed"

    @pytest.mark.asyncio
    async def test_delete_booking(self, client: AsyncClient, auth_headers, test_booking):
        """Test deleting a booking."""
        response = await client.delete(
            f"/api/v1/bookings/{test_booking.id}",
            headers=auth_headers
        )
        assert response.status_code == 200

    @pytest.mark.asyncio
    async def test_get_booking_not_found(self, client: AsyncClient, auth_headers):
        """Test getting non-existent booking."""
        response = await client.get(
            "/api/v1/bookings/nonexistent-id",
            headers=auth_headers
        )
        assert response.status_code == 404

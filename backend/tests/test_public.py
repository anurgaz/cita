"""
Tests for public endpoints (no auth required).
"""
import pytest
from httpx import AsyncClient
from datetime import date, timedelta


class TestGetBusiness:
    """Tests for GET /api/v1/public/{slug}"""

    @pytest.mark.asyncio
    async def test_get_business_success(self, client: AsyncClient, test_business, test_service, test_master):
        """Test getting business info by slug."""
        response = await client.get(f"/api/v1/public/{test_business.slug}")
        assert response.status_code == 200
        data = response.json()
        assert data["name"] == test_business.name
        assert data["slug"] == test_business.slug

    @pytest.mark.asyncio
    async def test_get_business_not_found(self, client: AsyncClient):
        """Test getting non-existent business."""
        response = await client.get("/api/v1/public/nonexistent-slug")
        assert response.status_code == 404


class TestGetSchedule:
    """Tests for GET /api/v1/public/{slug}/schedule"""

    @pytest.mark.asyncio
    async def test_get_schedule_success(self, client: AsyncClient, test_business, test_schedule):
        """Test getting business schedule."""
        response = await client.get(f"/api/v1/public/{test_business.slug}/schedule")
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)
        assert len(data) == 7  # 7 days

    @pytest.mark.asyncio
    async def test_get_schedule_not_found(self, client: AsyncClient):
        """Test getting schedule for non-existent business."""
        response = await client.get("/api/v1/public/nonexistent/schedule")
        assert response.status_code == 404


class TestGetServices:
    """Tests for GET /api/v1/public/{slug}/services"""

    @pytest.mark.asyncio
    async def test_get_services_success(self, client: AsyncClient, test_business, test_service):
        """Test getting business services."""
        response = await client.get(f"/api/v1/public/{test_business.slug}/services")
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)
        assert len(data) >= 1
        assert data[0]["name"] == test_service.name

    @pytest.mark.asyncio
    async def test_get_services_not_found(self, client: AsyncClient):
        """Test getting services for non-existent business."""
        response = await client.get("/api/v1/public/nonexistent/services")
        assert response.status_code == 404


class TestGetMasters:
    """Tests for GET /api/v1/public/{slug}/masters"""

    @pytest.mark.asyncio
    async def test_get_masters_success(self, client: AsyncClient, test_business, test_master):
        """Test getting business masters."""
        response = await client.get(f"/api/v1/public/{test_business.slug}/masters")
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)
        assert len(data) >= 1
        assert data[0]["name"] == test_master.name

    @pytest.mark.asyncio
    async def test_get_masters_not_found(self, client: AsyncClient):
        """Test getting masters for non-existent business."""
        response = await client.get("/api/v1/public/nonexistent/masters")
        assert response.status_code == 404


class TestGetSlots:
    """Tests for GET /api/v1/public/{slug}/slots"""

    @pytest.mark.asyncio
    async def test_get_slots_success(self, client: AsyncClient, test_business, test_master, test_schedule):
        """Test getting available slots."""
        tomorrow = (date.today() + timedelta(days=1)).isoformat()
        response = await client.get(
            f"/api/v1/public/{test_business.slug}/slots",
            params={"date": tomorrow, "master_id": test_master.id}
        )
        assert response.status_code == 200
        data = response.json()
        assert "work_start" in data or "workStart" in data

    @pytest.mark.asyncio
    async def test_get_slots_without_master(self, client: AsyncClient, test_business, test_schedule):
        """Test getting slots without master_id (uses business schedule)."""
        tomorrow = (date.today() + timedelta(days=1)).isoformat()
        response = await client.get(
            f"/api/v1/public/{test_business.slug}/slots",
            params={"date": tomorrow}
        )
        # Should return business schedule when no master_id provided
        assert response.status_code == 200
        data = response.json()
        assert "work_start" in data or "workStart" in data


class TestCreateBooking:
    """Tests for POST /api/v1/public/{slug}/booking"""

    @pytest.mark.asyncio
    async def test_create_booking_success(
        self, client: AsyncClient, test_business, test_service, test_master, test_schedule
    ):
        """Test creating a booking."""
        tomorrow = (date.today() + timedelta(days=1)).isoformat()
        response = await client.post(
            f"/api/v1/public/{test_business.slug}/booking",
            json={
                "service_id": test_service.id,
                "master_id": test_master.id,
                "first_name": "Test Client",
                "phone": "77001234567",
                "date": tomorrow,
                "time": "10:00",
                "notes": "Test booking"
            }
        )
        assert response.status_code == 200
        data = response.json()
        assert "id" in data
        assert data["status"] == "pending"

    @pytest.mark.asyncio
    async def test_create_booking_invalid_service(self, client: AsyncClient, test_business, test_master):
        """Test creating booking with invalid service."""
        tomorrow = (date.today() + timedelta(days=1)).isoformat()
        response = await client.post(
            f"/api/v1/public/{test_business.slug}/booking",
            json={
                "service_id": "invalid-service-id",
                "master_id": test_master.id,
                "first_name": "Test Client",
                "phone": "77001234567",
                "date": tomorrow,
                "time": "10:00"
            }
        )
        assert response.status_code == 404

    @pytest.mark.asyncio
    async def test_create_booking_not_found_business(self, client: AsyncClient):
        """Test creating booking for non-existent business."""
        tomorrow = (date.today() + timedelta(days=1)).isoformat()
        response = await client.post(
            "/api/v1/public/nonexistent/booking",
            json={
                "service_id": "some-id",
                "master_id": "some-id",
                "first_name": "Test",
                "phone": "77001234567",
                "date": tomorrow,
                "time": "10:00"
            }
        )
        assert response.status_code == 404

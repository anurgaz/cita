"""
Tests for reschedule endpoints.
"""
import pytest
from httpx import AsyncClient
from datetime import date, timedelta


class TestReschedule:
    """Tests for /api/v1/reschedule endpoints"""

    @pytest.mark.asyncio
    async def test_create_proposal_unauthorized(self, client: AsyncClient, test_booking):
        """Test creating proposal without auth."""
        tomorrow = (date.today() + timedelta(days=1)).isoformat()
        response = await client.post(
            f"/api/v1/reschedule/{test_booking.id}",
            json={
                "proposed_date": tomorrow,
                "proposed_time": "14:00"
            }
        )
        assert response.status_code == 401

    @pytest.mark.asyncio
    async def test_create_proposal_success(self, client: AsyncClient, auth_headers, test_booking):
        """Test creating a reschedule proposal."""
        tomorrow = (date.today() + timedelta(days=1)).isoformat()
        response = await client.post(
            f"/api/v1/reschedule/{test_booking.id}",
            headers=auth_headers,
            json={
                "proposed_date": tomorrow,
                "proposed_time": "14:00"
            }
        )
        assert response.status_code == 200
        data = response.json()
        assert "id" in data
        assert data["status"] == "PENDING"

    @pytest.mark.asyncio
    async def test_create_proposal_booking_not_found(self, client: AsyncClient, auth_headers):
        """Test creating proposal for non-existent booking."""
        tomorrow = (date.today() + timedelta(days=1)).isoformat()
        response = await client.post(
            "/api/v1/reschedule/nonexistent-id",
            headers=auth_headers,
            json={
                "proposed_date": tomorrow,
                "proposed_time": "14:00"
            }
        )
        assert response.status_code == 404

    @pytest.mark.asyncio
    async def test_get_proposals_unauthorized(self, client: AsyncClient, test_booking):
        """Test getting proposals without auth."""
        response = await client.get(f"/api/v1/reschedule/{test_booking.id}")
        assert response.status_code == 401

    @pytest.mark.asyncio
    async def test_get_proposals_success(self, client: AsyncClient, auth_headers, test_booking):
        """Test getting proposals for a booking."""
        response = await client.get(
            f"/api/v1/reschedule/{test_booking.id}",
            headers=auth_headers
        )
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)

    @pytest.mark.asyncio
    async def test_create_duplicate_proposal(self, client: AsyncClient, auth_headers, test_booking):
        """Test creating duplicate proposal (should fail)."""
        tomorrow = (date.today() + timedelta(days=1)).isoformat()

        # Create first proposal
        response1 = await client.post(
            f"/api/v1/reschedule/{test_booking.id}",
            headers=auth_headers,
            json={
                "proposed_date": tomorrow,
                "proposed_time": "14:00"
            }
        )
        assert response1.status_code == 200

        # Try to create second proposal
        response2 = await client.post(
            f"/api/v1/reschedule/{test_booking.id}",
            headers=auth_headers,
            json={
                "proposed_date": tomorrow,
                "proposed_time": "15:00"
            }
        )
        assert response2.status_code == 409  # Conflict

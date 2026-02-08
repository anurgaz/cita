"""
Tests for schedule endpoints.
"""
import pytest
from httpx import AsyncClient


class TestSchedule:
    """Tests for /api/v1/schedule endpoints"""

    @pytest.mark.asyncio
    async def test_list_schedule_unauthorized(self, client: AsyncClient):
        """Test listing schedule without auth."""
        response = await client.get("/api/v1/schedule/")
        assert response.status_code == 401

    @pytest.mark.asyncio
    async def test_list_schedule_success(self, client: AsyncClient, auth_headers, test_schedule):
        """Test listing schedule with auth."""
        response = await client.get("/api/v1/schedule/", headers=auth_headers)
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)
        assert len(data) >= 1

    @pytest.mark.asyncio
    async def test_list_master_schedule(self, client: AsyncClient, auth_headers, test_master, test_schedule):
        """Test listing schedule for a specific master."""
        response = await client.get(
            "/api/v1/schedule/",
            headers=auth_headers,
            params={"master_id": test_master.id}
        )
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)

    @pytest.mark.asyncio
    async def test_update_schedule(self, client: AsyncClient, auth_headers, test_schedule):
        """Test updating a schedule item."""
        schedule_item = test_schedule[0]  # Monday
        response = await client.put(
            f"/api/v1/schedule/{schedule_item.id}",
            headers=auth_headers,
            json={
                "startTime": "10:00",
                "endTime": "19:00",
                "breakStartTime": "14:00",
                "breakEndTime": "15:00",
                "isActive": True
            }
        )
        assert response.status_code == 200

    @pytest.mark.asyncio
    async def test_copy_schedule_to_master(self, client: AsyncClient, auth_headers, test_master, test_schedule):
        """Test copying business schedule to master."""
        response = await client.post(
            f"/api/v1/schedule/master/{test_master.id}",
            headers=auth_headers
        )
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)
        assert len(data) == 7  # 7 days

    @pytest.mark.asyncio
    async def test_delete_master_schedule(self, client: AsyncClient, auth_headers, test_master, db_session):
        """Test deleting master's custom schedule."""
        # First create master schedule
        from app.models.catalog import Schedule
        for day in range(7):
            schedule = Schedule(
                business_id=test_master.business_id,
                master_id=test_master.id,
                day_of_week=day,
                start_time="10:00",
                end_time="18:00",
                is_active=True
            )
            db_session.add(schedule)
        await db_session.commit()

        # Then delete it
        response = await client.delete(
            f"/api/v1/schedule/master/{test_master.id}",
            headers=auth_headers
        )
        assert response.status_code == 200

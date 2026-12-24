"""Milestone 1 data proof script: fetches real historical OpenF1 data and prints a small sample."""

import asyncio
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.providers.openf1 import OpenF1Provider


async def main() -> None:
    provider = OpenF1Provider(timeout_seconds=25.0)
    print("1. Fetching 2024 meetings...")
    meetings = await provider.get_meetings(2024)
    print(f"   Found {len(meetings)} meetings. First: {meetings[0].get('meeting_name')} (key={meetings[0].get('meeting_key')})")

    meeting_key = meetings[0]["meeting_key"]
    print(f"2. Fetching sessions for meeting_key={meeting_key}...")
    sessions = await provider.get_sessions(meeting_key)
    print(f"   Found {len(sessions)} sessions. First: {sessions[0].get('session_name')} (key={sessions[0].get('session_key')})")

    session_key = sessions[0]["session_key"]
    print(f"3. Fetching drivers for session_key={session_key}...")
    drivers = await provider.get_drivers(session_key)
    print(f"   Found {len(drivers)} drivers. First: #{drivers[0].get('driver_number')} {drivers[0].get('name_acronym')}")

    driver_number = drivers[0]["driver_number"]
    print(f"4. Fetching car_data for session_key={session_key}, driver_number={driver_number}...")
    car_data = await provider.get_car_data(session_key, driver_number)
    print(f"   Found {len(car_data)} car_data samples.")
    if car_data:
        print("   Sample row:")
        print(json.dumps(car_data[len(car_data) // 2], indent=2))


if __name__ == "__main__":
    asyncio.run(main())

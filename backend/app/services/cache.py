"""Local JSON file + in-memory cache with configurable TTL."""

from __future__ import annotations

import hashlib
import json
import time
from pathlib import Path
from typing import Any


class LocalCache:
    """Two-tier cache (in-memory + JSON files on disk) for historical API responses."""

    def __init__(self, cache_dir: Path, ttl_seconds: int = 86400) -> None:
        self.cache_dir = cache_dir
        self.ttl_seconds = max(0, ttl_seconds)
        self._memory: dict[str, tuple[float, Any]] = {}

    def _key_to_path(self, key: str) -> Path:
        digest = hashlib.sha256(key.encode("utf-8")).hexdigest()
        return self.cache_dir / f"{digest}.json"

    def get(self, key: str) -> tuple[bool, Any]:
        if self.ttl_seconds == 0:
            return False, None

        now = time.time()
        mem_entry = self._memory.get(key)
        if mem_entry is not None:
            expires_at, data = mem_entry
            if expires_at > now:
                return True, data
            self._memory.pop(key, None)

        path = self._key_to_path(key)
        if not path.exists():
            return False, None

        try:
            payload = json.loads(path.read_text(encoding="utf-8"))
            expires_at = float(payload.get("expires_at", 0))
            if expires_at <= now:
                path.unlink(missing_ok=True)
                return False, None
            data = payload.get("data")
            self._memory[key] = (expires_at, data)
            return True, data
        except (OSError, ValueError, TypeError):
            return False, None

    def set(self, key: str, data: Any) -> None:
        if self.ttl_seconds == 0:
            return

        expires_at = time.time() + self.ttl_seconds
        self._memory[key] = (expires_at, data)

        try:
            self.cache_dir.mkdir(parents=True, exist_ok=True)
            path = self._key_to_path(key)
            path.write_text(
                json.dumps({"expires_at": expires_at, "data": data}),
                encoding="utf-8",
            )
        except OSError:
            # Disk cache failures should never crash a live request
            pass

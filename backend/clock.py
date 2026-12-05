import time
from datetime import datetime, timezone

from sqlalchemy.orm import Session

from models import AppState

DAY = 24 * 60 * 60


def now(db: Session) -> int:
    state = db.get(AppState, 1)
    if state is None:
        state = AppState(id=1, offset_seconds=0)
        db.add(state)
        db.flush()
    return int(time.time()) + state.offset_seconds


def advance(db: Session, seconds: int) -> int:
    state = db.get(AppState, 1)
    if state is None:
        state = AppState(id=1, offset_seconds=0)
        db.add(state)
        db.flush()
    state.offset_seconds += seconds
    return now(db)


def label(timestamp: int) -> str:
    return datetime.fromtimestamp(timestamp, tz=timezone.utc).strftime("%d %b %Y")


def label_time(timestamp: int) -> str:
    return datetime.fromtimestamp(timestamp, tz=timezone.utc).strftime("%d %b %Y, %H:%M UTC")

import asyncio
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from config import get_settings
from db import SessionLocal, get_engine, lock_ledger
from models import Base, User
from routes.api import router
from seed import seed
from services.protocol import ProtocolError


def init_db() -> None:
    engine = get_engine()
    Base.metadata.create_all(engine)
    db = SessionLocal()
    try:
        if db.get(User, "alice") is None:
            seed(db)
            db.commit()
    finally:
        db.close()


@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()
    stop = asyncio.Event()
    task = asyncio.create_task(_agent_loop(stop)) if get_settings().auto_agents else None
    yield
    if task:
        stop.set()
        task.cancel()


async def _agent_loop(stop: asyncio.Event) -> None:
    from agents.runtime import run_cycle

    interval = get_settings().agent_interval_seconds
    while not stop.is_set():
        try:
            await asyncio.wait_for(stop.wait(), timeout=interval)
            return
        except asyncio.TimeoutError:
            pass
        db = SessionLocal()
        try:
            await asyncio.to_thread(lock_ledger, db)
            await run_cycle(db)
            db.commit()
        except Exception:
            db.rollback()
        finally:
            db.close()


app = FastAPI(title="RECLAIM", version="0.1.0", lifespan=lifespan)
origins = [item.strip() for item in get_settings().cors_origins.split(",") if item.strip()]
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins or ["http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
app.include_router(router)


@app.exception_handler(ProtocolError)
async def protocol_error(_request: Request, exc: ProtocolError):
    return JSONResponse({"detail": exc.message}, status_code=exc.status)

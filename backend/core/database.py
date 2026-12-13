import json
import aiosqlite
import networkx as nx
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional
from core.config import settings

DB_PATH = settings.SQLITE_DB_PATH


async def init_db() -> None:
    """Initialize SQLite tables for ScholarGraph sessions and World Model graphs."""
    async with aiosqlite.connect(DB_PATH) as db:
        await db.execute(
            """
            CREATE TABLE IF NOT EXISTS sessions (
                session_id TEXT PRIMARY KEY,
                query TEXT NOT NULL,
                mode TEXT NOT NULL,
                status TEXT NOT NULL,
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL,
                state_json TEXT NOT NULL,
                graph_json TEXT NOT NULL
            )
            """
        )
        await db.commit()


def build_networkx_json(nodes: List[Dict[str, Any]], edges: List[Dict[str, Any]]) -> str:
    """Serialize nodes and edges into NetworkX node-link JSON format."""
    G = nx.DiGraph()
    for n in nodes:
        G.add_node(n["id"], **{k: v for k, v in n.items() if k != "id"})
    for e in edges:
        G.add_edge(e["source"], e["target"], **{k: v for k, v in e.items() if k not in ("source", "target")})
    data = nx.node_link_data(G)
    return json.dumps(data)


async def save_session(
    session_id: str,
    query: str,
    mode: str,
    status: str,
    state_dict: Dict[str, Any],
) -> None:
    """Upsert a research session and its serialized NetworkX graph state."""
    now = datetime.now(timezone.utc).isoformat()
    nodes = state_dict.get("graph_nodes", [])
    edges = state_dict.get("graph_edges", [])
    graph_json = build_networkx_json(nodes, edges)
    state_json = json.dumps(state_dict, default=str)

    async with aiosqlite.connect(DB_PATH) as db:
        await db.execute(
            """
            INSERT INTO sessions (session_id, query, mode, status, created_at, updated_at, state_json, graph_json)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(session_id) DO UPDATE SET
                query = excluded.query,
                mode = excluded.mode,
                status = excluded.status,
                updated_at = excluded.updated_at,
                state_json = excluded.state_json,
                graph_json = excluded.graph_json
            """,
            (session_id, query, mode, status, now, now, state_json, graph_json),
        )
        await db.commit()


async def get_session(session_id: str) -> Optional[Dict[str, Any]]:
    """Retrieve a saved research session by ID."""
    async with aiosqlite.connect(DB_PATH) as db:
        db.row_factory = aiosqlite.Row
        async with db.execute(
            "SELECT * FROM sessions WHERE session_id = ?", (session_id,)
        ) as cursor:
            row = await cursor.fetchone()
            if not row:
                return None
            return {
                "session_id": row["session_id"],
                "query": row["query"],
                "mode": row["mode"],
                "status": row["status"],
                "created_at": row["created_at"],
                "updated_at": row["updated_at"],
                "state": json.loads(row["state_json"]),
                "graph": json.loads(row["graph_json"]),
            }


async def list_sessions(limit: int = 25) -> List[Dict[str, Any]]:
    """List recent research sessions for the sidebar."""
    async with aiosqlite.connect(DB_PATH) as db:
        db.row_factory = aiosqlite.Row
        async with db.execute(
            """
            SELECT session_id, query, mode, status, created_at, updated_at
            FROM sessions
            ORDER BY updated_at DESC
            LIMIT ?
            """,
            (limit,),
        ) as cursor:
            rows = await cursor.fetchall()
            return [dict(row) for row in rows]

import hashlib
import hmac
import json
import os
import secrets
import sqlite3
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional

DB_PATH = Path(__file__).resolve().parents[2] / "local_auth.db"

DEFAULT_NOTIF_PREFS = {
    "aqi_alerts": True,
    "daily_forecast": True,
    "policy_updates": False,
    "alert_threshold_aqi": 150,
}


def _get_conn() -> sqlite3.Connection:
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn


def init_db() -> None:
    with _get_conn() as conn:
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS users (
                id TEXT PRIMARY KEY,
                full_name TEXT NOT NULL,
                email TEXT UNIQUE NOT NULL,
                password_hash TEXT NOT NULL,
                default_city TEXT NOT NULL DEFAULT 'Kurnool',
                default_lat REAL NOT NULL DEFAULT 15.8281,
                default_lon REAL NOT NULL DEFAULT 78.0373,
                temperature_unit TEXT NOT NULL DEFAULT 'C',
                language TEXT NOT NULL DEFAULT 'en',
                theme TEXT NOT NULL DEFAULT 'dark',
                notification_preferences TEXT NOT NULL,
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS sessions (
                token TEXT PRIMARY KEY,
                user_id TEXT NOT NULL,
                created_at TEXT NOT NULL,
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS saved_locations (
                id TEXT PRIMARY KEY,
                user_id TEXT NOT NULL,
                city_name TEXT NOT NULL,
                admin1 TEXT,
                country TEXT,
                latitude REAL NOT NULL,
                longitude REAL NOT NULL,
                created_at TEXT NOT NULL,
                UNIQUE(user_id, city_name)
            );

            CREATE TABLE IF NOT EXISTS recent_searches (
                id TEXT PRIMARY KEY,
                user_id TEXT NOT NULL,
                city_name TEXT NOT NULL,
                latitude REAL NOT NULL,
                longitude REAL NOT NULL,
                searched_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS traffic_simulations (
                id TEXT PRIMARY KEY,
                user_id TEXT NOT NULL,
                scenario_name TEXT NOT NULL,
                city_name TEXT NOT NULL,
                baseline_emissions_kg REAL NOT NULL,
                scenario_emissions_kg REAL NOT NULL,
                reduction_percent REAL NOT NULL,
                payload TEXT NOT NULL,
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS downloaded_reports (
                id TEXT PRIMARY KEY,
                user_id TEXT NOT NULL,
                report_title TEXT NOT NULL,
                city_name TEXT NOT NULL,
                format TEXT NOT NULL,
                created_at TEXT NOT NULL
            );
            """
        )


def _hash_password(password: str, salt: Optional[bytes] = None) -> str:
    salt_bytes = salt or os.urandom(16)
    dk = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt_bytes, 200_000)
    return f"{salt_bytes.hex()}${dk.hex()}"


def _verify_password(password: str, stored_hash: str) -> bool:
    try:
        salt_hex, dk_hex = stored_hash.split("$", 1)
        salt_bytes = bytes.fromhex(salt_hex)
        expected = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt_bytes, 200_000).hex()
        return hmac.compare_digest(expected, dk_hex)
    except Exception:
        return False


def _row_to_profile(row: sqlite3.Row) -> Dict[str, Any]:
    return {
        "id": row["id"],
        "full_name": row["full_name"],
        "email": row["email"],
        "avatar_url": None,
        "default_city": row["default_city"],
        "default_lat": row["default_lat"],
        "default_lon": row["default_lon"],
        "temperature_unit": row["temperature_unit"],
        "language": row["language"],
        "theme": row["theme"],
        "notification_preferences": json.loads(row["notification_preferences"]),
    }


def _seed_default_watchlist(conn: sqlite3.Connection, user_id: str) -> None:
    now = datetime.now(timezone.utc).isoformat()
    defaults = [
        ("Kurnool", "Andhra Pradesh", "India", 15.8281, 78.0373),
        ("Hyderabad", "Telangana", "India", 17.385, 78.4867),
        ("Bengaluru", "Karnataka", "India", 12.9716, 77.5946),
    ]
    for city, admin1, country, lat, lon in defaults:
        conn.execute(
            """
            INSERT OR IGNORE INTO saved_locations (id, user_id, city_name, admin1, country, latitude, longitude, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (f"loc-{secrets.token_hex(6)}", user_id, city, admin1, country, lat, lon, now),
        )


def register_local_user(full_name: str, email: str, password: str) -> Dict[str, Any]:
    init_db()
    clean_email = email.strip().lower()
    now = datetime.now(timezone.utc).isoformat()
    user_id = f"usr-{secrets.token_hex(8)}"
    pw_hash = _hash_password(password)
    token = secrets.token_urlsafe(32)

    with _get_conn() as conn:
        existing = conn.execute("SELECT id FROM users WHERE email = ?", (clean_email,)).fetchone()
        if existing:
            raise ValueError("An account with this email already exists. Please sign in.")

        conn.execute(
            """
            INSERT INTO users (id, full_name, email, password_hash, notification_preferences, created_at)
            VALUES (?, ?, ?, ?, ?, ?)
            """,
            (user_id, full_name.strip(), clean_email, pw_hash, json.dumps(DEFAULT_NOTIF_PREFS), now),
        )
        conn.execute(
            "INSERT INTO sessions (token, user_id, created_at) VALUES (?, ?, ?)",
            (token, user_id, now),
        )
        _seed_default_watchlist(conn, user_id)
        row = conn.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()

    return {"token": token, "profile": _row_to_profile(row)}


def login_local_user(email: str, password: str) -> Dict[str, Any]:
    init_db()
    clean_email = email.strip().lower()
    now = datetime.now(timezone.utc).isoformat()

    with _get_conn() as conn:
        row = conn.execute("SELECT * FROM users WHERE email = ?", (clean_email,)).fetchone()
        if not row or not _verify_password(password, row["password_hash"]):
            raise ValueError("Invalid email or password.")

        token = secrets.token_urlsafe(32)
        conn.execute(
            "INSERT INTO sessions (token, user_id, created_at) VALUES (?, ?, ?)",
            (token, row["id"], now),
        )

    return {"token": token, "profile": _row_to_profile(row)}


def get_session_bundle(token: str) -> Optional[Dict[str, Any]]:
    init_db()
    with _get_conn() as conn:
        sess = conn.execute("SELECT user_id FROM sessions WHERE token = ?", (token,)).fetchone()
        if not sess:
            return None
        uid = sess["user_id"]
        user_row = conn.execute("SELECT * FROM users WHERE id = ?", (uid,)).fetchone()
        if not user_row:
            return None

        locs = conn.execute(
            "SELECT * FROM saved_locations WHERE user_id = ? ORDER BY created_at DESC", (uid,)
        ).fetchall()
        searches = conn.execute(
            "SELECT * FROM recent_searches WHERE user_id = ? ORDER BY searched_at DESC LIMIT 10", (uid,)
        ).fetchall()
        sims = conn.execute(
            "SELECT * FROM traffic_simulations WHERE user_id = ? ORDER BY created_at DESC LIMIT 15", (uid,)
        ).fetchall()
        reps = conn.execute(
            "SELECT * FROM downloaded_reports WHERE user_id = ? ORDER BY created_at DESC LIMIT 15", (uid,)
        ).fetchall()

        return {
            "profile": _row_to_profile(user_row),
            "saved_locations": [dict(r) for r in locs],
            "recent_searches": [dict(r) for r in searches],
            "simulations": [
                {**dict(r), "payload": json.loads(r["payload"])} for r in sims
            ],
            "downloaded_reports": [dict(r) for r in reps],
        }


def logout_local_user(token: str) -> None:
    init_db()
    with _get_conn() as conn:
        conn.execute("DELETE FROM sessions WHERE token = ?", (token,))


def update_local_profile(token: str, updates: Dict[str, Any]) -> Dict[str, Any]:
    init_db()
    with _get_conn() as conn:
        sess = conn.execute("SELECT user_id FROM sessions WHERE token = ?", (token,)).fetchone()
        if not sess:
            raise ValueError("Invalid or expired session.")
        uid = sess["user_id"]
        row = conn.execute("SELECT * FROM users WHERE id = ?", (uid,)).fetchone()
        if not row:
            raise ValueError("User not found.")

        prefs = json.loads(row["notification_preferences"])
        if "notification_preferences" in updates and isinstance(updates["notification_preferences"], dict):
            prefs.update(updates["notification_preferences"])

        conn.execute(
            """
            UPDATE users
            SET full_name = ?, default_city = ?, default_lat = ?, default_lon = ?,
                temperature_unit = ?, language = ?, theme = ?, notification_preferences = ?
            WHERE id = ?
            """,
            (
                updates.get("full_name", row["full_name"]),
                updates.get("default_city", row["default_city"]),
                float(updates.get("default_lat", row["default_lat"])),
                float(updates.get("default_lon", row["default_lon"])),
                updates.get("temperature_unit", row["temperature_unit"]),
                updates.get("language", row["language"]),
                updates.get("theme", row["theme"]),
                json.dumps(prefs),
                uid,
            ),
        )
        updated = conn.execute("SELECT * FROM users WHERE id = ?", (uid,)).fetchone()
        return _row_to_profile(updated)


def update_local_password(token: str, new_password: str) -> None:
    init_db()
    with _get_conn() as conn:
        sess = conn.execute("SELECT user_id FROM sessions WHERE token = ?", (token,)).fetchone()
        if not sess:
            raise ValueError("Invalid or expired session.")
        pw_hash = _hash_password(new_password)
        conn.execute("UPDATE users SET password_hash = ? WHERE id = ?", (pw_hash, sess["user_id"]))


def add_local_saved_location(token: str, loc: Dict[str, Any]) -> Dict[str, Any]:
    init_db()
    now = datetime.now(timezone.utc).isoformat()
    with _get_conn() as conn:
        sess = conn.execute("SELECT user_id FROM sessions WHERE token = ?", (token,)).fetchone()
        if not sess:
            raise ValueError("Invalid session.")
        loc_id = f"loc-{secrets.token_hex(6)}"
        conn.execute(
            """
            INSERT OR IGNORE INTO saved_locations (id, user_id, city_name, admin1, country, latitude, longitude, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                loc_id,
                sess["user_id"],
                loc["city_name"],
                loc.get("admin1"),
                loc.get("country"),
                float(loc["latitude"]),
                float(loc["longitude"]),
                now,
            ),
        )
        row = conn.execute(
            "SELECT * FROM saved_locations WHERE user_id = ? AND city_name = ?",
            (sess["user_id"], loc["city_name"]),
        ).fetchone()
        return dict(row)


def remove_local_saved_location(token: str, loc_id: str) -> None:
    init_db()
    with _get_conn() as conn:
        sess = conn.execute("SELECT user_id FROM sessions WHERE token = ?", (token,)).fetchone()
        if not sess:
            return
        conn.execute(
            "DELETE FROM saved_locations WHERE id = ? AND user_id = ?",
            (loc_id, sess["user_id"]),
        )


def add_local_recent_search(token: str, city_name: str, latitude: float, longitude: float) -> None:
    init_db()
    now = datetime.now(timezone.utc).isoformat()
    with _get_conn() as conn:
        sess = conn.execute("SELECT user_id FROM sessions WHERE token = ?", (token,)).fetchone()
        if not sess:
            return
        conn.execute(
            "INSERT INTO recent_searches (id, user_id, city_name, latitude, longitude, searched_at) VALUES (?, ?, ?, ?, ?, ?)",
            (f"srch-{secrets.token_hex(6)}", sess["user_id"], city_name, latitude, longitude, now),
        )


def add_local_simulation(token: str, sim: Dict[str, Any]) -> Dict[str, Any]:
    init_db()
    now = datetime.now(timezone.utc).isoformat()
    with _get_conn() as conn:
        sess = conn.execute("SELECT user_id FROM sessions WHERE token = ?", (token,)).fetchone()
        if not sess:
            raise ValueError("Invalid session.")
        sim_id = f"sim-{secrets.token_hex(6)}"
        conn.execute(
            """
            INSERT INTO traffic_simulations (id, user_id, scenario_name, city_name, baseline_emissions_kg, scenario_emissions_kg, reduction_percent, payload, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                sim_id,
                sess["user_id"],
                sim["scenario_name"],
                sim["city_name"],
                float(sim["baseline_emissions_kg"]),
                float(sim["scenario_emissions_kg"]),
                float(sim["reduction_percent"]),
                json.dumps(sim.get("payload", {})),
                now,
            ),
        )
        return {**sim, "id": sim_id, "created_at": now}


def add_local_report(token: str, report: Dict[str, Any]) -> Dict[str, Any]:
    init_db()
    now = datetime.now(timezone.utc).isoformat()
    with _get_conn() as conn:
        sess = conn.execute("SELECT user_id FROM sessions WHERE token = ?", (token,)).fetchone()
        if not sess:
            raise ValueError("Invalid session.")
        rep_id = f"rep-{secrets.token_hex(6)}"
        conn.execute(
            """
            INSERT INTO downloaded_reports (id, user_id, report_title, city_name, format, created_at)
            VALUES (?, ?, ?, ?, ?, ?)
            """,
            (rep_id, sess["user_id"], report["report_title"], report["city_name"], report["format"], now),
        )
        return {**report, "id": rep_id, "created_at": now}

"""Миграция схемы и всех данных из SQLite (database/fitness_club.db) в PostgreSQL 14+/19."""

import argparse
import os
import sqlite3
import sys
from pathlib import Path
from urllib.parse import urlparse, urlunparse

import psycopg2
from psycopg2.extras import execute_values


ROOT_DIR = Path(__file__).resolve().parent.parent
DEFAULT_SQLITE = ROOT_DIR / "database" / "fitness_club.db"
SCHEMA_POSTGRES = ROOT_DIR / "database" / "schema_postgres.sql"

# Порядок вставки с учётом внешних ключей (parent -> child)
TABLE_ORDER = [
    "cities",
    "facilities",
    "clubs",
    "club_facilities",
    "rooms",
    "roles",
    "users",
    "client_profiles",
    "family_relations",
    "family_link_requests",
    "specializations",
    "trainer_profiles",
    "trainer_specializations",
    "membership_tariffs",
    "tariff_allowed_clubs",
    "memberships",
    "membership_freezes",
    "payments",
    "workout_categories",
    "workouts",
    "workout_sessions",
    "bookings",
    "waitlists",
    "personal_trainings",
    "notifications",
    "site_pages",
    "site_news",
]

BOOL_COLUMNS = {
    "cities": {"is_active"},
    "clubs": {"is_active"},
    "rooms": {"is_active"},
    "users": {"is_active"},
    "client_profiles": {"medical_clearance"},
    "family_relations": {"can_manage_bookings", "can_manage_membership"},
    "trainer_profiles": {"is_personal", "is_group", "is_active"},
    "membership_tariffs": {"is_multiclub", "is_freeze_allowed", "is_children_only", "is_active"},
    "workout_categories": {"requires_medical_clearance"},
    "workouts": {"is_active"},
    "notifications": {"is_read"},
    "site_pages": {"is_published"},
    "site_news": {"is_published"},
}

NULLABLE_EMPTY_TO_NONE = {
    "birth_date",
    "gender",
    "avatar_url",
    "confirmed_at",
    "cancelled_at",
    "offer_expires_at",
    "cancellation_date",
    "paid_at",
    "read_at",
    "external_transaction_id",
}


def ensure_database_exists(pg_url: str) -> None:
    parsed = urlparse(pg_url)
    db_name = parsed.path.lstrip("/") or "fitness_club_db"
    admin_url = urlunparse(parsed._replace(path="/postgres"))

    conn = psycopg2.connect(admin_url)
    conn.autocommit = True
    try:
        with conn.cursor() as cur:
            cur.execute("SELECT 1 FROM pg_database WHERE datname = %s", (db_name,))
            if not cur.fetchone():
                safe_name = db_name.replace('"', '""')
                cur.execute(f'CREATE DATABASE "{safe_name}" ENCODING \'UTF8\'')
                print(f"[DB] Создана база данных {db_name}")
            else:
                print(f"[DB] База данных {db_name} уже существует")
    finally:
        conn.close()


def apply_schema(pg_conn) -> None:
    sql_text = SCHEMA_POSTGRES.read_text(encoding="utf-8")
    with pg_conn.cursor() as cur:
        cur.execute(sql_text)
    pg_conn.commit()
    print(f"[SCHEMA] Применена схема {SCHEMA_POSTGRES.name}")


def _convert_value(table: str, col: str, val):
    if val is None:
        return None
    if isinstance(val, str) and not val.strip() and col in NULLABLE_EMPTY_TO_NONE:
        return None
    if col in BOOL_COLUMNS.get(table, ()):
        return bool(int(val))
    return val


def migrate_data(sqlite_path: Path, pg_url: str) -> dict[str, tuple[int, int]]:
    ensure_database_exists(pg_url)

    sq_conn = sqlite3.connect(str(sqlite_path))
    sq_conn.row_factory = sqlite3.Row
    pg_conn = psycopg2.connect(pg_url)

    counts: dict[str, tuple[int, int]] = {}
    try:
        apply_schema(pg_conn)

        with pg_conn.cursor() as cur:
            # Отключаем триггер пересчёта booked_count на время заливки существующих броней
            cur.execute("ALTER TABLE bookings DISABLE TRIGGER trg_bookings_update_count")

            for table in TABLE_ORDER:
                exists = sq_conn.execute(
                    "SELECT 1 FROM sqlite_master WHERE type='table' AND name=?", (table,)
                ).fetchone()
                if not exists:
                    counts[table] = (0, 0)
                    continue

                rows = sq_conn.execute(f"SELECT * FROM {table}").fetchall()
                src_count = len(rows)
                if src_count == 0:
                    counts[table] = (0, 0)
                    continue

                sq_cols = [desc[0] for desc in rows[0].keys()] if hasattr(rows[0], "keys") else []
                # Получаем колонки таблицы в Postgres, чтобы копировать только общие
                cur.execute(
                    """
                    SELECT column_name
                    FROM information_schema.columns
                    WHERE table_schema = 'public' AND table_name = %s
                    ORDER BY ordinal_position
                    """,
                    (table,),
                )
                pg_cols = [r[0] for r in cur.fetchall()]
                common_cols = [c for c in rows[0].keys() if c in pg_cols]

                values = [
                    tuple(_convert_value(table, col, row[col]) for col in common_cols)
                    for row in rows
                ]
                col_list = ", ".join(f'"{c}"' for c in common_cols)
                execute_values(
                    cur,
                    f'INSERT INTO "{table}" ({col_list}) VALUES %s',
                    values,
                )

                # Синхронизируем SERIAL-последовательность, если есть id
                if "id" in common_cols:
                    cur.execute(
                        """
                        SELECT setval(
                            pg_get_serial_sequence(%s, 'id'),
                            COALESCE((SELECT MAX(id) FROM """
                        + f'"{table}"'
                        + """), 1),
                            (SELECT COUNT(*) > 0 FROM """
                        + f'"{table}"'
                        + """)
                        )
                        """,
                        (table,),
                    )

                cur.execute(f'SELECT COUNT(*) FROM "{table}"')
                dst_count = cur.fetchone()[0]
                counts[table] = (src_count, dst_count)

            # Синхронизируем booked_count и включаем триггер обратно
            cur.execute(
                """
                UPDATE workout_sessions ws
                SET booked_count = COALESCE((
                    SELECT COUNT(*) FROM bookings b
                    WHERE b.session_id = ws.id AND b.status = 'CONFIRMED'
                ), 0)
                """
            )
            cur.execute("ALTER TABLE bookings ENABLE TRIGGER trg_bookings_update_count")

        pg_conn.commit()
    except Exception:
        pg_conn.rollback()
        raise
    finally:
        sq_conn.close()
        pg_conn.close()

    return counts


def main() -> int:
    parser = argparse.ArgumentParser(description="Перенос SQLite -> PostgreSQL")
    parser.add_argument(
        "--pg-url",
        default=os.environ.get("PG_DATABASE_URL") or os.environ.get("DATABASE_URL"),
        help="Строка подключения PostgreSQL (postgresql://user:pass@host:port/db)",
    )
    parser.add_argument(
        "--sqlite-path",
        default=str(DEFAULT_SQLITE),
        help="Путь к исходному файлу SQLite",
    )
    args = parser.parse_args()

    if not args.pg_url or not args.pg_url.startswith("postgresql"):
        print("Укажите --pg-url postgresql://postgres:PASSWORD@localhost:5433/fitness_club_db", file=sys.stderr)
        return 2

    counts = migrate_data(Path(args.sqlite_path), args.pg_url)
    print("\n=== Итоги переноса (SQLite -> PostgreSQL) ===")
    mismatch = False
    for table, (src, dst) in counts.items():
        status = "OK" if src == dst else "MISMATCH"
        if src != dst:
            mismatch = True
        print(f"  {table:24s}: {src:4d} -> {dst:4d} [{status}]")

    if mismatch:
        print("\nОбнаружены расхождения!", file=sys.stderr)
        return 1
    print("\nМиграция завершена успешно!")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

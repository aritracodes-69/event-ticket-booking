"""Admin bootstrap: python -m app.cli --name Admin --email admin@example.com --password secret123"""
import argparse
import asyncio
from datetime import datetime, timezone

from app.db import close_client, ensure_indexes, get_db
from app.security import hash_password


async def create_admin(name: str, email: str, password: str) -> None:
    db = get_db()
    await ensure_indexes(db)
    await db.users.update_one(
        {"email": email.lower()},
        {"$set": {"name": name, "password_hash": hash_password(password), "role": "admin"},
         "$setOnInsert": {"created_at": datetime.now(timezone.utc)}},
        upsert=True,
    )
    await close_client()
    print(f"Admin ready: {email.lower()}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Create or promote an admin user")
    parser.add_argument("--name", required=True)
    parser.add_argument("--email", required=True)
    parser.add_argument("--password", required=True)
    args = parser.parse_args()
    asyncio.run(create_admin(args.name, args.email, args.password))

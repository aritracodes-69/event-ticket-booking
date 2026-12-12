"""Data access for users. The only module that knows how users are stored."""
from bson import ObjectId
from pymongo.asynchronous.database import AsyncDatabase


class UserRepository:
    def __init__(self, db: AsyncDatabase):
        self._users = db.users

    async def find_by_email(self, email: str) -> dict | None:
        return await self._users.find_one({"email": email})

    async def find_by_id(self, user_id: str) -> dict | None:
        if not ObjectId.is_valid(user_id):
            return None
        return await self._users.find_one({"_id": ObjectId(user_id)})

    async def insert(self, doc: dict) -> dict:
        result = await self._users.insert_one(doc)
        return {**doc, "_id": result.inserted_id}

import os
from dotenv import load_dotenv
from pymongo import AsyncMongoClient

# Load environment variables
load_dotenv()

# Retrieve MongoDB connection string
MONGODB_URI = os.getenv("MONGODB_URI")

# If not the correct URI, display error
if not MONGODB_URI:
    raise ValueError("MONGODB_URI is missing from .env")

# Create MongoDB client
client = AsyncMongoClient(MONGODB_URI)

# Select database
db = client["FastAPI_TaskManager"]

# Select collection
tasks_collection = db["tasks"]

async def connect_to_mongodb():
    await client.admin.command("ping")
    print("MongoDB connected successfully!")


async def close_mongodb_connection():
    await client.close()
    print("MongoDB connection closed.")

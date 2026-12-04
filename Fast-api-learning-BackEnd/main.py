# To run this FastAPI App Use "uvicorn main:app --reload"

from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field
from fastapi.middleware.cors import CORSMiddleware
from contextlib import asynccontextmanager
from bson import ObjectId

from database import (
    connect_to_mongodb,
    close_mongodb_connection,
    tasks_collection
)

@asynccontextmanager
async def lifespan(app: FastAPI):
    await connect_to_mongodb()

    yield

    await close_mongodb_connection()

app = FastAPI(lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins = [
    "http://localhost:5173",
    "http://localhost:3000",
    "https://fastapi-learning-frontend-beta.vercel.app"
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

class TaskCreate(BaseModel):
    title : str = Field(min_length = 1, max_length = 100)
    completed : bool = False

class TaskUpdate(BaseModel):
    title : str = Field(min_length=1, max_length=100)
    completed : bool = False

class TaskPatch(BaseModel):
    title : str | None = Field(
        default = None, 
        min_length=1,
        max_length=100
    )

    completed : bool | None = None

@app.get("/")
def home():
    return {"message" : "Welcome to FASTAPI Server!"}

@app.post("/api/tasks", status_code = 201)
async def create_task(task : TaskCreate) :
    new_task = {
        "title" : task.title,
        "completed" : task.completed
    }
    result = await tasks_collection.insert_one(new_task)

    new_task["_id"] = str(result.inserted_id)

    return {
        "message" : "Task created successfully!",
        "task" : new_task
    }

@app.put("/api/tasks/{task_id}")
async def update_task(task_id : str, updated_task : TaskUpdate) :

    if not ObjectId.is_valid(task_id):
        raise HTTPException(status_code=400, detail="Invalid task ID")

    result = await tasks_collection.update_one(
        {"_id": ObjectId(task_id)},
        {
            "$set": {
                "title": updated_task.title,
                "completed": updated_task.completed
            }
        }
    )

    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Task not found")

    task = await tasks_collection.find_one({"_id": ObjectId(task_id)})
    task["_id"] = str(task["_id"])

    return {
        "message": "Task updated successfully!",
        "task": task
    }



@app.patch("/api/tasks/{task_id}")
async def patch_task(task_id: str, updated_data: TaskPatch):

    if not ObjectId.is_valid(task_id):
        raise HTTPException(status_code=400, detail="Invalid task ID")

    update_fields = updated_data.model_dump(
        exclude_unset=True,
        exclude_none=True
    )

    if not update_fields:
        raise HTTPException(
            status_code=400,
            detail="No valid fields provided for update"
        )

    result = await tasks_collection.update_one(
        {"_id": ObjectId(task_id)},
        {"$set": update_fields}
    )

    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Task not found")

    task = await tasks_collection.find_one({"_id": ObjectId(task_id)})
    task["_id"] = str(task["_id"])

    return {
        "message": "Task partially updated successfully!",
        "task": task
    }


@app.delete("/api/tasks/{task_id}")
async def delete_task(task_id: str):

    if not ObjectId.is_valid(task_id):
        raise HTTPException(
            status_code=400,
            detail="Invalid task ID"
        )

    result = await tasks_collection.delete_one(
        {"_id": ObjectId(task_id)}
    )

    if result.deleted_count == 0:
        raise HTTPException(
            status_code=404,
            detail="Task not found"
        )

    return {"message": "Task deleted successfully"}

@app.get("/api/tasks")
async def get_tasks():
    tasks = await tasks_collection.find().to_list(length=100)

    for task in tasks:
        task["_id"] = str(task["_id"])

    return tasks
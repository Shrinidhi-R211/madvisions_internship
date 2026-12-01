# Comment : To run this FastAPI Use "uvicorn main:app --reload"

from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field
from fastapi.middleware.cors import CORSMiddleware

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins = [
    "http://localhost:5173",
    "http://localhost:3000"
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

tasks = [ ]

@app.get("/")
def home():
    return {"message" : "Welcome to FASTAPI Server!"}

@app.post("/tasks", status_code = 201)
def create_task(task : TaskCreate) :
    new_task = {
        "id" : len(tasks) + 1,
        "title" : task.title,
        "completed" : task.completed
    }
    tasks.append(new_task)

    return {
        "message" : "Task created successfully!",
        "task" : new_task
    }

@app.put("/api/tasks/{task_id}")
def update_task(task_id : int, updated_task : TaskUpdate) :
    for task in tasks:
        if task["id"] == task_id:

            task["title"] = updated_task.title
            task["completed"] = updated_task.completed

            return {
                "message" : "Task Updated successfully!",
                "task" : task
            }
    raise HTTPException(
        status_code = 404,            
        detail = "Task Not Found..."
    )

@app.patch("/api/tasks/{task_id}")
def patch_task(task_id: int, updated_data: TaskPatch):

    for task in tasks:
        if task["id"] == task_id:

            if updated_data.title is not None:
                task["title"] = updated_data.title

            if updated_data.completed is not None:
                task["completed"] = updated_data.completed

            return {
                "message": "Task partially updated successfully!",
                "task": task
            }

    raise HTTPException(
        status_code=404,
        detail="Task not found"
    )

@app.delete("/api/tasks/{task_id}")
def delete_task(task_id: int):

    for task in tasks:
        if task["id"] == task_id:

            tasks.remove(task)

            return {
                "message": "Task deleted successfully!",
                "task": task
            }

    raise HTTPException(
        status_code=404,
        detail="Task not found"
    )

@app.get("/api/tasks")
def get_tasks():
    return tasks

@app.get("/tasks/{task_id}")
def get_task(task_id: int):
    for task in tasks:
        if task["id"] == task_id:
            return task
    raise HTTPException(
        status_code = 404,
        detail = "Task not found"
    )
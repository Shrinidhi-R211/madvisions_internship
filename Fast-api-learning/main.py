from fastapi import FastAPI

app = FastAPI()

tasks = [
    {
        "id": 1,
        "title": "Learn React",
        "completed": False
    },
    {
        "id": 2,
        "title": "Learn FastAPI",
        "completed": False
    }
]

@app.get("/")
def home():
    return {"message" : "Welcome to FASTAPI Server!"}

@app.get("/api/tasks")
def get_tasks():
    return tasks


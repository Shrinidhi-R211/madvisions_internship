Build a sample get API.

step 1 : Setting up FastAPI
Open VS Code and create a folder named: fast-api-learning.

then create a file named : main.py

step 2: Open the terminal 
a. Select the Terminal 
b. Check if python is installed : python--version

step 3:  Create a virtual env : python -m venv venv


step 4: Activate the virtual env : 
a. In powershell : 
.\venv\Scripts\Activate.ps1

Once activated, you should see something similar to: (venv) PS C:\...\fastapi-learning>

b. If in Commandd Prompt : 
venv\Scripts\Activate.bat

step 5: Install FastAPI and Uvicorn : pip install "fastapi[standard]"

step 6 : Creating the fastapi in main.py.
>>> The code :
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
    return {
        "message": "Welcome to my FastAPI server!"
    }

@app.get("/api/tasks")
def get_tasks():
    return tasks 
>>>


step 7 : Running the FastAPI server:
uvicorn main:app --reload 
            or ( if the above command doesn't work.)
python -m uvicorn main:app --reload
    If everything works, you'll see something similar to:   
        INFO: Uvicorn running on http://127.0.0.1:8000
        INFO: Application startup complete.


If we open the folder directly from the main folder then the virtual env will not be established. To establish that we need go to "Ctrl + Shift + P " and then select interpreter at ==> C:\Users\Shrinidhi\Desktop\madvisions\Fast-api-learning-BackEnd\venv\Scripts\python.exe, If it isn’t listed, choose "Enter interpreter path" and browse to that file.

Wait a few seconds for VS Code to refresh, then check whether the warnings disappear.
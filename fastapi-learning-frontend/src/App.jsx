import { useEffect, useRef, useState } from "react";
import "./App.css";

const API_BASE_URL = (
  import.meta.env.VITE_API_URL || "http://127.0.0.1:8000"
).replace(/\/$/, "");
const TASKS_URL = `${API_BASE_URL}/api/tasks`;
const filters = ["all", "active", "completed"];


async function checkResponse(response, action) {
  if (!response.ok) {
    const details = await response.text().catch(() => "");
    const message = details.trim();

    throw new Error(
      `${action} (${response.status})${message ? `: ${message}` : ""}`
    );
  }
}

async function fetchTasks() {
  const response = await fetch(TASKS_URL);
  await checkResponse(response, "Could not load tasks");

  const data = await response.json();

  if (!Array.isArray(data)) {
    throw new Error("The tasks endpoint did not return a list.");
  }

  return data;
}

function App() {
  const [tasks, setTasks] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isAdding, setIsAdding] = useState(false);
  const [error, setError] = useState("");
  const [actionError, setActionError] = useState("");
  const [newTaskTitle, setNewTaskTitle] = useState("");
  const [filter, setFilter] = useState("all");
  const [editingId, setEditingId] = useState(null);
  const [editTitle, setEditTitle] = useState("");
  const [pendingTaskIds, setPendingTaskIds] = useState(() => new Set());
  const [taskToDelete, setTaskToDelete] = useState(null);
  const [deleteError, setDeleteError] = useState("");
  const cancelDeleteButtonRef = useRef(null);

  const isDeletingTask = taskToDelete
    ? pendingTaskIds.has(String(taskToDelete._id))
    : false;

  useEffect(() => {
    let isCurrent = true;

    async function loadTasks() {
      try {
        const data = await fetchTasks();

        if (isCurrent) {
          setTasks(data);
          setError("");
        }
      } catch (requestError) {
        if (isCurrent) {
          setError(requestError.message || "Could not load tasks.");
        }
      } finally {
        if (isCurrent) {
          setIsLoading(false);
        }
      }
    }

    loadTasks();

    return () => {
      isCurrent = false;
    };
  }, []);

  useEffect(() => {
    if (taskToDelete) {
      cancelDeleteButtonRef.current?.focus();
    }
  }, [taskToDelete]);

  useEffect(() => {
    if (!taskToDelete) return undefined;

    function handleKeyDown(event) {
      if (
        event.key === "Escape" &&
        !pendingTaskIds.has(String(taskToDelete._id))
      ) {
        setTaskToDelete(null);
        setDeleteError("");
      }
    }

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [taskToDelete, pendingTaskIds]);

  async function refreshTasks() {
    const updatedTasks = await fetchTasks();
    setTasks(updatedTasks);
    setError("");
  }

  function setTaskPending(id, isPending) {
    const key = String(id);

    setPendingTaskIds((currentIds) => {
      const updatedIds = new Set(currentIds);

      if (isPending) {
        updatedIds.add(key);
      } else {
        updatedIds.delete(key);
      }

      return updatedIds;
    });
  }

  function isTaskPending(id) {
    return pendingTaskIds.has(String(id));
  }

  const completedCount = tasks.filter((task) => task.completed).length;
  const activeCount = tasks.length - completedCount;

  const visibleTasks = tasks.filter((task) => {
    if (filter === "active") return !task.completed;
    if (filter === "completed") return task.completed;
    return true;
  });

  async function addTask(event) {
    event.preventDefault();

    const title = newTaskTitle.trim();

    if (!title) {
      setActionError("Enter a task title first.");
      return;
    }

    setActionError("");
    setIsAdding(true);

    try {
      const response = await fetch(TASKS_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          title,
          completed: false,
        }),
      });

      await checkResponse(response, "Could not add task");
      setNewTaskTitle("");

      try {
        await refreshTasks();
      } catch (refreshError) {
        setActionError(
          `Task was added, but the list could not be refreshed. ${
            refreshError.message || ""
          }`.trim()
        );
      }
    } catch (requestError) {
      setActionError(requestError.message || "Could not add task.");
    } finally {
      setIsAdding(false);
    }
  }

  async function updateTask(task, changes, onSaved) {
    const taskUrl = `${TASKS_URL}/${encodeURIComponent(String(task._id))}`;
    const key = String(task._id);

    setActionError("");
    setTaskPending(task._id, true);

    try {
      let response = await fetch(taskUrl, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(changes),
      });

      // Retry with PUT only when the backend reports that PATCH is unsupported.
      if (response.status === 405 || response.status === 501) {
        response = await fetch(taskUrl, {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            title: changes.title ?? task.title,
            completed: changes.completed ?? task.completed,
          }),
        });
      }

      await checkResponse(response, "Could not update task");

      // Update the visible list even if the follow-up GET fails.
      setTasks((currentTasks) =>
        currentTasks.map((currentTask) =>
          String(currentTask._id) === key
            ? { ...currentTask, ...changes }
            : currentTask
        )
      );

      if (onSaved) {
        onSaved();
      }

      try {
        await refreshTasks();
      } catch (refreshError) {
        setActionError(
          `Task was updated, but the list could not be refreshed. ${
            refreshError.message || ""
          }`.trim()
        );
      }
    } catch (requestError) {
      setActionError(requestError.message || "Could not update task.");
    } finally {
      setTaskPending(task._id, false);
    }
  }

  async function toggleTask(task) {
    await updateTask(task, {
      completed: !task.completed,
    });
  }

  function openDeleteConfirmation(task) {
    setActionError("");
    setDeleteError("");
    setTaskToDelete(task);
  }

  function closeDeleteConfirmation() {
    if (isDeletingTask) return;

    setTaskToDelete(null);
    setDeleteError("");
  }

  function keepFocusInDialog(event) {
    if (event.key !== "Tab") return;

    const buttons = Array.from(
      event.currentTarget.querySelectorAll("button:not(:disabled)")
    );

    if (buttons.length === 0) {
      event.preventDefault();
      return;
    }

    const firstButton = buttons[0];
    const lastButton = buttons[buttons.length - 1];

    if (event.shiftKey && document.activeElement === firstButton) {
      event.preventDefault();
      lastButton.focus();
    } else if (!event.shiftKey && document.activeElement === lastButton) {
      event.preventDefault();
      firstButton.focus();
    }
  }

  async function confirmDeleteTask(task) {
    setDeleteError("");
    setTaskPending(task._id, true);

    try {
      const response = await fetch(
        `${TASKS_URL}/${encodeURIComponent(String(task._id))}`,
        { method: "DELETE" }
      );

      await checkResponse(response, "Could not delete task");

      setTasks((currentTasks) =>
        currentTasks.filter(
          (currentTask) => String(currentTask._id) !== String(task._id)
        )
      );

      if (String(editingId) === String(task._id)) {
        setEditingId(null);
        setEditTitle("");
      }

      setTaskToDelete(null);

      try {
        await refreshTasks();
      } catch (refreshError) {
        setActionError(
          `Task was deleted, but the list could not be refreshed. ${
            refreshError.message || ""
          }`.trim()
        );
      }
    } catch (requestError) {
      setDeleteError(requestError.message || "Could not delete task.");
    } finally {
      setTaskPending(task._id, false);
    }
  }

  function startEditing(task) {
    setActionError("");
    setEditingId(task._id);
    setEditTitle(task.title);
  }

  async function saveEdit(event, id) {
    event.preventDefault();

    const title = editTitle.trim();

    if (!title) {
      setActionError("Task titles can’t be empty.");
      return;
    }

    const task = tasks.find(
      (currentTask) => String(currentTask._id) === String(id)
    );

    if (!task) {
      setEditingId(null);
      return;
    }

    if (title === task.title) {
      setEditingId(null);
      setActionError("");
      return;
    }

    await updateTask(task, { title }, () => setEditingId(null));
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <a className="brand" href="/">
          taskly<span>.</span>
        </a>
        <span className="topbar-note">A calmer way to get things done</span>
      </header>

      <main className="page-content">
        <section className="intro">
          <div>
            <p className="eyebrow">YOUR TASK SPACE</p>
            <h1>One thing at a time.</h1>
            <p className="intro-text">Keep the important things moving.</p>
          </div>
          <span className="date-label">TASK OVERVIEW</span>
        </section>

        <section className="stats-grid" aria-label="Task summary">
          <article className="stat-card">
            <span>Active</span>
            <strong>{activeCount}</strong>
          </article>
          <article className="stat-card">
            <span>Completed</span>
            <strong>{completedCount}</strong>
          </article>
          <article className="stat-card">
            <span>Total tasks</span>
            <strong>{tasks.length}</strong>
          </article>
        </section>

        <section className="task-panel">
          <div className="panel-heading">
            <div>
              <p className="eyebrow">YOUR LIST</p>
              <h2>Tasks</h2>
            </div>
            <span className="task-count">{tasks.length} total</span>
          </div>

          <form
            className="add-task-form"
            onSubmit={addTask}
            aria-busy={isAdding}
          >
            <label className="visually-hidden" htmlFor="new-task">
              New task
            </label>
            <input
              id="new-task"
              value={newTaskTitle}
              onChange={(event) => setNewTaskTitle(event.target.value)}
              placeholder="What needs to get done?"
              disabled={isAdding}
            />
            <button type="submit" disabled={isAdding}>
              {isAdding ? "Adding..." : "Add task"}{" "}
              <span aria-hidden="true">+</span>
            </button>
          </form>

          {actionError && (
            <p className="request-error" role="alert">
              {actionError}
            </p>
          )}

          <div className="list-toolbar">
            <span>{activeCount} left to do</span>
            <nav className="filters" aria-label="Filter tasks">
              {filters.map((item) => (
                <button
                  key={item}
                  type="button"
                  className={
                    filter === item
                      ? "filter-button selected"
                      : "filter-button"
                  }
                  onClick={() => setFilter(item)}
                >
                  {item[0].toUpperCase() + item.slice(1)}
                </button>
              ))}
            </nav>
          </div>

          <ul className="task-list">
            {isLoading ? (
              <li className="empty-state">Loading tasks...</li>
            ) : error ? (
              <li className="empty-state" role="alert">
                {error}
              </li>
            ) : visibleTasks.length === 0 ? (
              <li className="empty-state">No tasks in this view.</li>
            ) : (
              visibleTasks.map((task) => {
                const isPending = isTaskPending(task._id);

                return (
                  <li className="task-row" key={task._id}>
                    <button
                      type="button"
                      className={
                        task.completed
                          ? "check-button checked"
                          : "check-button"
                      }
                      onClick={() => toggleTask(task)}
                      aria-label={
                        task.completed
                          ? "Mark as active"
                          : "Mark as completed"
                      }
                      disabled={isPending}
                    >
                      {task.completed ? "✓" : ""}
                    </button>

                    {String(editingId) === String(task._id) ? (
                      <form
                        className="edit-form"
                        onSubmit={(event) => saveEdit(event, task._id)}
                      >
                        <input
                          autoFocus
                          value={editTitle}
                          onChange={(event) => setEditTitle(event.target.value)}
                          aria-label="Edit task title"
                          disabled={isPending}
                        />
                        <button type="submit" disabled={isPending}>
                          Save
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          disabled={isPending}
                        >
                          Cancel
                        </button>
                      </form>
                    ) : (
                      <>
                        <div className="task-copy">
                          <span
                            className={
                              task.completed
                                ? "task-title completed"
                                : "task-title"
                            }
                          >
                            {task.title}
                          </span>
                          <span className="task-status">
                            {task.completed ? "Completed" : "In progress"}
                          </span>
                        </div>
                        <div className="task-actions">
                          <button
                            type="button"
                            onClick={() => startEditing(task)}
                            disabled={isPending}
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => openDeleteConfirmation(task)}
                            disabled={isPending}
                            aria-haspopup="dialog"
                          >
                            Delete
                          </button>
                        </div>
                      </>
                    )}
                  </li>
                );
              })
            )}
          </ul>
        </section>
      </main>

      {taskToDelete && (
        <div
          className="delete-confirmation-backdrop"
          role="presentation"
          onMouseDown={(event) => {
            if (
              event.target === event.currentTarget &&
              !isDeletingTask
            ) {
              closeDeleteConfirmation();
            }
          }}
        >
          <section
            className="delete-confirmation-modal"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="delete-dialog-title"
            aria-describedby="delete-dialog-description"
            onKeyDown={keepFocusInDialog}
          >
            <p className="eyebrow">PLEASE CONFIRM</p>
            <h2 id="delete-dialog-title">Delete this task?</h2>
            <p id="delete-dialog-description">
              “{taskToDelete.title}” will be removed from your list.
            </p>
            <p className="delete-confirmation-warning">
              This action can’t be undone.
            </p>

            {deleteError && (
              <p className="delete-confirmation-error" role="alert">
                {deleteError}
              </p>
            )}

            <div className="delete-confirmation-actions">
              <button
                ref={cancelDeleteButtonRef}
                type="button"
                onClick={closeDeleteConfirmation}
                disabled={isDeletingTask}
              >
                Cancel
              </button>
              <button
                className="confirm-delete-button"
                type="button"
                onClick={() => confirmDeleteTask(taskToDelete)}
                disabled={isDeletingTask}
              >
                {isDeletingTask ? "Deleting..." : "Delete task"}
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}

export default App;
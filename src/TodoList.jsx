import { useEffect, useState } from "react";
import "./TodoList.css";

async function requestTaskApi(path = "", options = {}) {
    const response = await fetch(`/api/tasks${path}`, {
        ...options,
        headers: {
            "Content-Type": "application/json",
            ...options.headers,
        },
    });

    if (response.status === 204) {
        return null;
    }

    const result = await response.json();
    if (!response.ok) {
        throw new Error(result.error || `Request failed (${response.status}).`);
    }

    return result;
}

export default function TodoList() {
    const [todos, setTodos] = useState([]);
    const [pagination, setPagination] = useState({
        page: 1,
        limit: 10,
        total: 0,
        totalPages: 0,
    });
    const [newTitle, setNewTitle] = useState("");
    const [newDescription, setNewDescription] = useState("");
    const [editId, setEditId] = useState(null);
    const [editTitle, setEditTitle] = useState("");
    const [editDescription, setEditDescription] = useState("");
    const [page, setPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);
    const [statusFilter, setStatusFilter] = useState("all");
    const [searchText, setSearchText] = useState("");
    const [searchQuery, setSearchQuery] = useState("");
    const [sortBy, setSortBy] = useState("createdAt");
    const [sortOrder, setSortOrder] = useState("desc");
    const [refreshKey, setRefreshKey] = useState(0);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState("");

    useEffect(() => {
        let isMounted = true;
        const query = new URLSearchParams({
            page: String(page),
            limit: String(pageSize),
            sortBy,
            order: sortOrder,
        });
        if (statusFilter !== "all") {
            query.set("completed", statusFilter);
        }
        if (searchQuery) {
            query.set("q", searchQuery);
        }

        setIsLoading(true);
        setError("");

        requestTaskApi(`?${query.toString()}`)
            .then((result) => {
                if (isMounted) {
                    setTodos(result.data);
                    setPagination(result.pagination);
                }
            })
            .catch((requestError) => {
                if (isMounted) {
                    setError(requestError.message);
                }
            })
            .finally(() => {
                if (isMounted) {
                    setIsLoading(false);
                }
            });

        return () => {
            isMounted = false;
        };
    }, [
        page,
        pageSize,
        statusFilter,
        searchQuery,
        sortBy,
        sortOrder,
        refreshKey,
    ]);

    const changeListOption = (setter, value) => {
        setter(value);
        setPage(1);
    };

    const applySearch = (event) => {
        event.preventDefault();
        changeListOption(setSearchQuery, searchText.trim());
    };

    const addTask = async (event) => {
        event.preventDefault();
        setError("");

        try {
            const task = await requestTaskApi("", {
                method: "POST",
                body: JSON.stringify({
                    title: newTitle,
                    description: newDescription,
                }),
            });
            setNewTitle("");
            setNewDescription("");
            setRefreshKey((current) => current + 1);
        } catch (requestError) {
            setError(requestError.message);
        }
    };

    const deleteTask = async (id) => {
        setError("");
        try {
            await requestTaskApi(`/${id}`, { method: "DELETE" });
            if (todos.length === 1 && page > 1) {
                setPage((current) => current - 1);
            } else {
                setRefreshKey((current) => current + 1);
            }
        } catch (requestError) {
            setError(requestError.message);
        }
    };

    const updateTask = async (todo, changes, refresh = true) => {
        setError("");
        try {
            await requestTaskApi(`/${todo.id}`, {
                method: "PUT",
                body: JSON.stringify({
                    title: todo.title,
                    description: todo.description,
                    completed: todo.completed,
                    ...changes,
                }),
            });
            if (refresh) {
                setRefreshKey((current) => current + 1);
            }
            return true;
        } catch (requestError) {
            setError(requestError.message);
            return false;
        }
    };

    const startEditing = (todo) => {
        setEditId(todo.id);
        setEditTitle(todo.title);
        setEditDescription(todo.description);
    };

    const saveEdit = async (todo) => {
        const saved = await updateTask(todo, {
            title: editTitle,
            description: editDescription,
        });
        if (saved) {
            setEditId(null);
        }
    };

    const markAllDone = async () => {
        const unfinishedTasks = todos.filter((todo) => !todo.completed);
        const updates = await Promise.all(
            unfinishedTasks.map((todo) =>
                updateTask(todo, { completed: true }, false),
            ),
        );
        setRefreshKey((current) => current + 1);
        if (updates.every(Boolean)) {
            setError("");
        }
    };

    return (
        <div className="todo-container">
            <h4>Tasks Todo</h4>

            {error && (
                <p className="error-message" role="alert">
                    {error}
                </p>
            )}

            <form className="task-form" onSubmit={addTask}>
                <input
                    aria-label="Task title"
                    placeholder="Task title"
                    value={newTitle}
                    onChange={(event) => setNewTitle(event.target.value)}
                    required
                />
                <textarea
                    aria-label="Task description"
                    placeholder="Task description"
                    value={newDescription}
                    onChange={(event) => setNewDescription(event.target.value)}
                    rows="2"
                    required
                />
                <button className="add-btn" type="submit">
                    Add Task
                </button>
            </form>

            <section className="list-options" aria-label="Task list options">
                <form className="search-form" onSubmit={applySearch}>
                    <label>
                        Search tasks
                        <input
                            type="search"
                            value={searchText}
                            onChange={(event) => setSearchText(event.target.value)}
                            placeholder="Title or description"
                        />
                    </label>
                    <div className="option-actions">
                        <button type="submit">Search</button>
                        <button
                            type="button"
                            onClick={() => {
                                setSearchText("");
                                changeListOption(setSearchQuery, "");
                            }}
                        >
                            Clear
                        </button>
                    </div>
                </form>

                <div className="filter-controls">
                    <label>
                        Status
                        <select
                            value={statusFilter}
                            onChange={(event) =>
                                changeListOption(setStatusFilter, event.target.value)
                            }
                        >
                            <option value="all">All tasks</option>
                            <option value="false">Incomplete</option>
                            <option value="true">Completed</option>
                        </select>
                    </label>
                    <label>
                        Sort by
                        <select
                            value={sortBy}
                            onChange={(event) =>
                                changeListOption(setSortBy, event.target.value)
                            }
                        >
                            <option value="createdAt">Date created</option>
                            <option value="updatedAt">Date updated</option>
                            <option value="title">Title</option>
                            <option value="completed">Status</option>
                        </select>
                    </label>
                    <label>
                        Order
                        <select
                            value={sortOrder}
                            onChange={(event) =>
                                changeListOption(setSortOrder, event.target.value)
                            }
                        >
                            <option value="desc">Descending</option>
                            <option value="asc">Ascending</option>
                        </select>
                    </label>
                    <label>
                        Per page
                        <select
                            value={pageSize}
                            onChange={(event) =>
                                changeListOption(
                                    setPageSize,
                                    Number(event.target.value),
                                )
                            }
                        >
                            <option value={5}>5</option>
                            <option value={10}>10</option>
                            <option value={20}>20</option>
                        </select>
                    </label>
                </div>
            </section>

            {isLoading ? (
                <p className="status-message">Loading tasks...</p>
            ) : (
                <>
                    {todos.length === 0 ? (
                        <p className="status-message">
                            {pagination.total === 0 &&
                            (searchQuery || statusFilter !== "all")
                                ? "No tasks match these filters."
                                : "No tasks yet."}
                        </p>
                    ) : (
                        <ul>
                            {todos.map((todo) => (
                                <li key={todo.id}>
                                    {editId === todo.id ? (
                                        <div className="edit-form">
                                            <input
                                                aria-label="Edit task title"
                                                value={editTitle}
                                                onChange={(event) =>
                                                    setEditTitle(event.target.value)
                                                }
                                                required
                                            />
                                            <textarea
                                                aria-label="Edit task description"
                                                value={editDescription}
                                                onChange={(event) =>
                                                    setEditDescription(
                                                        event.target.value,
                                                    )
                                                }
                                                rows="2"
                                                required
                                            />
                                            <div className="task-actions">
                                                <button
                                                    type="button"
                                                    onClick={() => saveEdit(todo)}
                                                >
                                                    Save
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => setEditId(null)}
                                                >
                                                    Cancel
                                                </button>
                                            </div>
                                        </div>
                                    ) : (
                                        <>
                                            <div className="task-details">
                                                <span
                                                    className={`todo-text ${
                                                        todo.completed ? "done" : ""
                                                    }`}
                                                >
                                                    {todo.title}
                                                </span>
                                                <p className="task-description">
                                                    {todo.description}
                                                </p>
                                            </div>
                                            <div className="task-actions">
                                                {!todo.completed && (
                                                    <button
                                                        className="done-btn"
                                                        type="button"
                                                        onClick={() =>
                                                            updateTask(todo, {
                                                                completed: true,
                                                            })
                                                        }
                                                    >
                                                        Mark As Done
                                                    </button>
                                                )}
                                                <button
                                                    className="edit-btn"
                                                    type="button"
                                                    onClick={() => startEditing(todo)}
                                                >
                                                    Edit
                                                </button>
                                                <button
                                                    className="delete-btn"
                                                    type="button"
                                                    onClick={() =>
                                                        deleteTask(todo.id)
                                                    }
                                                >
                                                    Delete
                                                </button>
                                            </div>
                                        </>
                                    )}
                                </li>
                            ))}
                        </ul>
                    )}

                    {pagination.total > 0 && (
                        <div className="list-footer">
                            <span className="pagination-summary">
                                Page {pagination.page} of {pagination.totalPages}
                                {" · "}
                                {pagination.total} task
                                {pagination.total === 1 ? "" : "s"}
                            </span>
                            <div className="pagination-controls">
                                <button
                                    type="button"
                                    disabled={isLoading || page <= 1}
                                    onClick={() =>
                                        setPage((current) => current - 1)
                                    }
                                >
                                    Previous
                                </button>
                                <button
                                    type="button"
                                    disabled={
                                        isLoading ||
                                        page >= pagination.totalPages
                                    }
                                    onClick={() =>
                                        setPage((current) => current + 1)
                                    }
                                >
                                    Next
                                </button>
                            </div>
                        </div>
                    )}
                    {todos.some((todo) => !todo.completed) && (
                        <button
                            className="mark-all"
                            type="button"
                            onClick={markAllDone}
                        >
                            Mark This Page As Done
                        </button>
                    )}
                </>
            )}
        </div>
    );
}

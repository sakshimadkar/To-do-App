import express from "express";
import { randomUUID } from "node:crypto";

const sortableFields = new Set(["title", "createdAt", "updatedAt", "completed"]);
const maximumPageSize = 100;

function badRequest(message) {
    const error = new Error(message);
    error.status = 400;
    return error;
}

function validateTask(body) {
    if (!body || typeof body !== "object" || Array.isArray(body)) {
        throw badRequest("Request body must be a JSON object.");
    }

    const title = typeof body.title === "string" ? body.title.trim() : "";
    const description =
        typeof body.description === "string" ? body.description.trim() : "";

    if (!title) {
        throw badRequest("title is required and must be a non-empty string.");
    }

    if (!description) {
        throw badRequest("description is required and must be a non-empty string.");
    }

    if (body.completed !== undefined && typeof body.completed !== "boolean") {
        throw badRequest("completed must be a boolean.");
    }

    return { title, description, completed: body.completed ?? false };
}

function parsePositiveInteger(value, name, fallback) {
    if (value === undefined) {
        return fallback;
    }

    if (!/^[1-9]\d*$/.test(value)) {
        throw badRequest(`${name} must be a positive integer.`);
    }

    const parsed = Number(value);
    if (!Number.isSafeInteger(parsed)) {
        throw badRequest(`${name} must be a safe positive integer.`);
    }

    return parsed;
}

export function createApp() {
    const app = express();
    const tasks = [];

    app.use(express.json({ limit: "100kb" }));

    app.get("/", (req, res) => {
        res.status(200).json({
            message: "Tasks API is running.",
            endpoints: [
                "GET /tasks",
                "GET /tasks/:id",
                "POST /tasks",
                "PUT /tasks/:id",
                "DELETE /tasks/:id",
            ],
        });
    });

    app.get("/tasks", (req, res, next) => {
        try {
            const page = parsePositiveInteger(req.query.page, "page", 1);
            const limit = parsePositiveInteger(req.query.limit, "limit", 10);
            if (limit > maximumPageSize) {
                throw badRequest(`limit must not exceed ${maximumPageSize}.`);
            }

            const sortBy = req.query.sortBy ?? "createdAt";
            const order = req.query.order ?? "desc";
            if (!sortableFields.has(sortBy)) {
                throw badRequest(
                    `sortBy must be one of: ${[...sortableFields].join(", ")}.`,
                );
            }
            if (order !== "asc" && order !== "desc") {
                throw badRequest("order must be 'asc' or 'desc'.");
            }

            let results = [...tasks];
            if (req.query.completed !== undefined) {
                if (req.query.completed !== "true" && req.query.completed !== "false") {
                    throw badRequest("completed filter must be 'true' or 'false'.");
                }
                const completed = req.query.completed === "true";
                results = results.filter((task) => task.completed === completed);
            }

            if (req.query.q !== undefined) {
                if (typeof req.query.q !== "string") {
                    throw badRequest("q must be a single search string.");
                }
                const query = req.query.q.trim().toLocaleLowerCase();
                results = results.filter((task) =>
                    `${task.title} ${task.description}`
                        .toLocaleLowerCase()
                        .includes(query),
                );
            }

            const direction = order === "asc" ? 1 : -1;
            results.sort((left, right) => {
                const a = left[sortBy];
                const b = right[sortBy];
                const comparison =
                    typeof a === "string" && typeof b === "string"
                        ? a.localeCompare(b)
                        : Number(a) - Number(b);
                return comparison * direction;
            });

            const total = results.length;
            const start = (page - 1) * limit;
            res.status(200).json({
                data: results.slice(start, start + limit),
                pagination: {
                    page,
                    limit,
                    total,
                    totalPages: Math.ceil(total / limit),
                },
            });
        } catch (error) {
            next(error);
        }
    });

    app.get("/tasks/:id", (req, res) => {
        const task = tasks.find((item) => item.id === req.params.id);
        if (!task) {
            return res.status(404).json({ error: "Task not found." });
        }
        return res.status(200).json(task);
    });

    app.post("/tasks", (req, res, next) => {
        try {
            const task = {
                id: randomUUID(),
                ...validateTask(req.body),
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString(),
            };
            tasks.push(task);
            res.location(`/tasks/${task.id}`).status(201).json(task);
        } catch (error) {
            next(error);
        }
    });

    app.put("/tasks/:id", (req, res, next) => {
        try {
            const index = tasks.findIndex((item) => item.id === req.params.id);
            if (index === -1) {
                return res.status(404).json({ error: "Task not found." });
            }

            const task = {
                ...tasks[index],
                ...validateTask(req.body),
                updatedAt: new Date().toISOString(),
            };
            tasks[index] = task;
            return res.status(200).json(task);
        } catch (error) {
            return next(error);
        }
    });

    app.delete("/tasks/:id", (req, res) => {
        const index = tasks.findIndex((item) => item.id === req.params.id);
        if (index === -1) {
            return res.status(404).json({ error: "Task not found." });
        }
        tasks.splice(index, 1);
        return res.status(204).end();
    });

    app.use((req, res) => {
        res.status(404).json({ error: "Route not found." });
    });

    app.use((error, req, res, next) => {
        if (res.headersSent) {
            return next(error);
        }

        const status =
            Number.isInteger(error.status) && error.status >= 400 && error.status < 500
                ? error.status
                : 500;

        if (status === 500) {
            console.error(error);
        }

        const message =
            status === 400 && error.type === "entity.parse.failed"
                ? "Request body contains invalid JSON."
                : status === 413
                  ? "Request body is too large."
                  : status === 500
                    ? "An unexpected error occurred."
                    : error.message;

        return res.status(status).json({ error: message });
    });

    return app;
}

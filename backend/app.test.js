import assert from "node:assert/strict";
import { once } from "node:events";
import { after, before, test } from "node:test";
import { createApp } from "./app.js";

let baseUrl;
let server;

before(async () => {
    server = createApp().listen(0, "127.0.0.1");
    await once(server, "listening");
    baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
    server.close();
    await once(server, "close");
});

async function send(path, options = {}) {
    return fetch(`${baseUrl}${path}`, {
        ...options,
        headers: {
            ...(options.body ? { "Content-Type": "application/json" } : {}),
            ...options.headers,
        },
    });
}

async function createTask(title, description, completed = false) {
    const response = await send("/tasks", {
        method: "POST",
        body: JSON.stringify({ title, description, completed }),
    });
    assert.equal(response.status, 201);
    return response.json();
}

test("supports creating, reading, replacing, and deleting a task", async () => {
    const created = await createTask("  Plan release  ", "Prepare the checklist.");
    assert.equal(created.title, "Plan release");
    assert.equal(created.completed, false);
    assert.ok(created.id);
    assert.ok(created.createdAt);

    const read = await send(`/tasks/${created.id}`);
    assert.equal(read.status, 200);
    assert.equal((await read.json()).description, "Prepare the checklist.");

    const updated = await send(`/tasks/${created.id}`, {
        method: "PUT",
        body: JSON.stringify({
            title: "Ship release",
            description: "Finish and publish the checklist.",
            completed: true,
        }),
    });
    assert.equal(updated.status, 200);
    assert.equal((await updated.json()).completed, true);

    const deleted = await send(`/tasks/${created.id}`, { method: "DELETE" });
    assert.equal(deleted.status, 204);
    assert.equal((await send(`/tasks/${created.id}`)).status, 404);
});

test("rejects missing and invalid required task fields", async () => {
    for (const body of [
        { description: "No title" },
        { title: "No description" },
        { title: "  ", description: "Blank title" },
        { title: "Title", description: 12 },
        { title: "Title", description: "Details", completed: "yes" },
    ]) {
        const response = await send("/tasks", {
            method: "POST",
            body: JSON.stringify(body),
        });
        assert.equal(response.status, 400);
        assert.ok((await response.json()).error);
    }
});

test("paginates, filters, and sorts task results", async () => {
    await createTask("Cedar", "Third item");
    await createTask("Aspen", "Second item");
    await createTask("Birch", "Special item", true);

    const response = await send(
        "/tasks?completed=false&sortBy=title&order=asc&page=1&limit=1",
    );
    assert.equal(response.status, 200);
    const result = await response.json();
    assert.deepEqual(result.data.map((task) => task.title), ["Aspen"]);
    assert.deepEqual(result.pagination, {
        page: 1,
        limit: 1,
        total: 2,
        totalPages: 2,
    });

    const searched = await send("/tasks?q=special");
    assert.equal((await searched.json()).pagination.total, 1);
});

test("returns clear errors for malformed JSON, invalid query values, and missing routes", async () => {
    const root = await send("/");
    assert.equal(root.status, 200);
    assert.match((await root.json()).message, /API is running/);

    const malformed = await fetch(`${baseUrl}/tasks`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{invalid",
    });
    assert.equal(malformed.status, 400);
    assert.match((await malformed.json()).error, /invalid JSON/i);

    assert.equal((await send("/tasks?page=0")).status, 400);
    assert.equal(
        (await send("/tasks?page=999999999999999999999999999")).status,
        400,
    );
    assert.equal((await send("/tasks?sortBy=unknown")).status, 400);
    assert.equal((await send("/not-a-route")).status, 404);
});

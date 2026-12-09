# To-do App and Tasks API

This project contains the existing React/Vite to-do interface and an Express REST API. The API stores tasks in memory; restarting its process clears the collection.

See [REPORT.md](./REPORT.md) for the implementation approach, algorithm choices, testing, and limitations.

## Run locally (Windows)

Install Node.js and npm first. Open Command Prompt in the repository folder (the folder containing this README and `package.json`), then install dependencies:

```cmd
npm install
```

Open **Terminal 1** in that same folder and start the API:

```cmd
npm run api
```

The API listens at `http://localhost:3000`. Keep it running. Open **Terminal 2** in the repository folder and start the UI:

```cmd
npm run dev
```

Open the URL Vite prints, usually `http://localhost:5173`. The UI uses the Vite proxy to send requests to the API. Both terminals must stay open while using the app.

The task list includes search by title/description, a completion-status filter, sorting controls, page-size selection, and previous/next pagination.

Run the API tests from the repository folder with:

```cmd
npm run test:api
```

## Task format

Tasks have this shape:

```json
{
  "id": "generated-uuid",
  "title": "Plan release",
  "description": "Prepare the checklist.",
  "completed": false,
  "createdAt": "2026-01-01T10:00:00.000Z",
  "updatedAt": "2026-01-01T10:00:00.000Z"
}
```

`title` and `description` are required non-empty strings. They are trimmed before storage. `completed` is optional on create/update and defaults to `false`; when supplied it must be a boolean.

## Endpoints

| Method and path | Description | Success |
|---|---|---|
| `GET /tasks` | List tasks (paginated; supports filtering and sorting) | `200` |
| `GET /tasks/:id` | Retrieve one task | `200` |
| `POST /tasks` | Create a task | `201` |
| `PUT /tasks/:id` | Replace a task's editable fields | `200` |
| `DELETE /tasks/:id` | Delete a task | `204` |

Missing tasks return `404`; invalid task data or query parameters return `400`. Errors use a JSON object such as `{ "error": "Task not found." }`. Malformed JSON returns `400`, oversized request bodies return `413`, and unexpected server errors return `500`.

### Create a task

Request:

```sh
curl.exe -X POST http://localhost:3000/tasks -H "Content-Type: application/json" -d "{\"title\":\"Plan release\",\"description\":\"Prepare the checklist.\"}"
```

Example response (`201 Created`):

```json
{
  "id": "generated-uuid",
  "title": "Plan release",
  "description": "Prepare the checklist.",
  "completed": false,
  "createdAt": "2026-01-01T10:00:00.000Z",
  "updatedAt": "2026-01-01T10:00:00.000Z"
}
```

### List tasks

`GET /tasks` accepts these optional query parameters:

- `page` (default `1`) and `limit` (default `10`, maximum `100`)
- `completed=true|false` to filter by completion state
- `q` to search title and description (case-insensitive substring)
- `sortBy=title|createdAt|updatedAt|completed` (default `createdAt`)
- `order=asc|desc` (default `desc`)

Example request:

```sh
curl.exe "http://localhost:3000/tasks?completed=false&sortBy=title&order=asc&page=1&limit=10"
```

Example response (`200 OK`):

```json
{
  "data": [
    {
      "id": "generated-uuid",
      "title": "Plan release",
      "description": "Prepare the checklist.",
      "completed": false,
      "createdAt": "2026-01-01T10:00:00.000Z",
      "updatedAt": "2026-01-01T10:00:00.000Z"
    }
  ],
  "pagination": {
    "page": 1,
    "limit": 10,
    "total": 1,
    "totalPages": 1
  }
}
```

### Retrieve, update, and delete

```sh
curl.exe http://localhost:3000/tasks/your-task-id
curl.exe -X PUT http://localhost:3000/tasks/your-task-id -H "Content-Type: application/json" -d "{\"title\":\"Ship release\",\"description\":\"Publish the checklist.\",\"completed\":true}"
curl.exe -X DELETE http://localhost:3000/tasks/your-task-id
```

`PUT` requires both `title` and `description`; `completed` may be included. A successful delete returns `204 No Content`.

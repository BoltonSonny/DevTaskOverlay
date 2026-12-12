
from flask import Flask, jsonify, request, send_from_directory
from pathlib import Path
import json

app = Flask(__name__)

BASE_DIR = Path(__file__).resolve().parent
TASKS_FILE = BASE_DIR / "tasks.json"
DASHBOARD_DIR = BASE_DIR / "dashboard"
OVERLAY_DIR = BASE_DIR / "overlay"


def load_tasks():
    if not TASKS_FILE.exists():
        return {"tasks": [], "current_task_id": None}

    with open(TASKS_FILE, "r", encoding="utf-8") as file:
        return json.load(file)


def save_tasks(data):
    with open(TASKS_FILE, "w", encoding="utf-8") as file:
        json.dump(data, file, indent=4, ensure_ascii=False)


# HOME

@app.route("/")
def home():
    return jsonify({
        "message": "DevTaskOverlay backend is running!",
        "status": "online"
    })


# DASHBOARD

@app.route("/dashboard")
@app.route("/dashboard/")
def dashboard():
    return send_from_directory(DASHBOARD_DIR, "index.html")


@app.route("/dashboard/<path:filename>")
def dashboard_files(filename):
    return send_from_directory(DASHBOARD_DIR, filename)


# OVERLAY

@app.route("/overlay/")
def overlay():
    return send_from_directory(OVERLAY_DIR, "index.html")


@app.route("/overlay/<path:filename>")
def overlay_files(filename):
    return send_from_directory(OVERLAY_DIR, filename)


# TASK API

@app.route("/api/tasks", methods=["GET"])
def get_tasks():
    return jsonify(load_tasks())


@app.route("/api/tasks", methods=["POST"])
def add_task():
    data = load_tasks()
    request_data = request.json

    if not request_data or not request_data.get("title"):
        return jsonify({"error": "Task title is required"}), 400

    title = request_data["title"].strip()

    if not title:
        return jsonify({"error": "Task title cannot be empty"}), 400

    new_id = max(
        [task["id"] for task in data["tasks"]],
        default=0
    ) + 1

    new_task = {
        "id": new_id,
        "title": title,
        "completed": False
    }

    data["tasks"].append(new_task)

    if data["current_task_id"] is None:
        data["current_task_id"] = new_id

    save_tasks(data)

    return jsonify(new_task), 201


@app.route("/api/tasks/<int:task_id>", methods=["PATCH"])
def update_task(task_id):
    data = load_tasks()

    task = next(
        (task for task in data["tasks"] if task["id"] == task_id),
        None
    )

    if task is None:
        return jsonify({"error": "Task not found"}), 404

    request_data = request.json or {}

    if "title" in request_data:
        title = request_data["title"].strip()

        if not title:
            return jsonify({"error": "Task title cannot be empty"}), 400

        task["title"] = title

    if "completed" in request_data:
        task["completed"] = bool(request_data["completed"])

        if task["completed"] and data["current_task_id"] == task_id:
            next_task = next(
                (
                    t for t in data["tasks"]
                    if not t["completed"] and t["id"] != task_id
                ),
                None
            )

            data["current_task_id"] = (
                next_task["id"] if next_task else None
            )

    save_tasks(data)

    return jsonify(task)


@app.route("/api/tasks/<int:task_id>", methods=["DELETE"])
def delete_task(task_id):
    data = load_tasks()

    task = next(
        (task for task in data["tasks"] if task["id"] == task_id),
        None
    )

    if task is None:
        return jsonify({"error": "Task not found"}), 404

    data["tasks"] = [
        task for task in data["tasks"]
        if task["id"] != task_id
    ]

    if data["current_task_id"] == task_id:
        next_task = next(
            (t for t in data["tasks"] if not t["completed"]),
            None
        )

        data["current_task_id"] = (
            next_task["id"] if next_task else None
        )

    save_tasks(data)

    return jsonify({"message": "Task deleted"})


# CURRENT TASK

@app.route("/api/current-task", methods=["GET"])
def get_current_task():
    data = load_tasks()

    current_task = next(
        (
            task for task in data["tasks"]
            if task["id"] == data["current_task_id"]
        ),
        None
    )

    return jsonify({"current_task": current_task})


@app.route("/api/current-task", methods=["POST"])
def set_current_task():
    data = load_tasks()
    request_data = request.json or {}
    task_id = request_data.get("task_id")

    if task_id is not None:
        task = next(
            (task for task in data["tasks"] if task["id"] == task_id),
            None
        )

        if task is None:
            return jsonify({"error": "Task not found"}), 404

        if task["completed"]:
            return jsonify({
                "error": "Completed tasks cannot be current"
            }), 400

    data["current_task_id"] = task_id
    save_tasks(data)

    return jsonify({"current_task_id": task_id})


# PROGRESS

@app.route("/api/progress", methods=["GET"])
def get_progress():
    data = load_tasks()

    total = len(data["tasks"])
    completed = sum(
        1 for task in data["tasks"]
        if task["completed"]
    )

    percentage = round((completed / total) * 100) if total else 0

    return jsonify({
        "total": total,
        "completed": completed,
        "percentage": percentage
    })


# RUN SERVER

if __name__ == "__main__":
    app.run(
        host="127.0.0.1",
        port=5000,
        debug=False
    )

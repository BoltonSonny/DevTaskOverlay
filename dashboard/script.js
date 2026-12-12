const taskList = document.getElementById("taskList");
const taskForm = document.getElementById("taskForm");
const taskInput = document.getElementById("taskInput");

async function getData(url) {
    const response = await fetch(url);

    if (!response.ok) {
        throw new Error("Request failed");
    }

    return response.json();
}

async function sendData(url, method, data = null) {
    const options = {
        method,
        headers: {
            "Content-Type": "application/json"
        }
    };

    if (data !== null) {
        options.body = JSON.stringify(data);
    }

    const response = await fetch(url, options);

    if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || "Request failed");
    }

    return response.json();
}


async function refreshDashboard() {
    const data = await getData("/api/tasks");
    const progress = await getData("/api/progress");

    renderTasks(data);
    renderProgress(progress);
}


function renderProgress(progress) {
    document.getElementById("progressText").textContent =
        `${progress.completed} / ${progress.total} completed`;

    document.getElementById("progressPercent").textContent =
        `${progress.percentage}%`;

    document.getElementById("progressFill").style.width =
        `${progress.percentage}%`;
}


function renderTasks(data) {
    taskList.innerHTML = "";

    document.getElementById("taskCount").textContent =
        `${data.tasks.length} TASK${data.tasks.length === 1 ? "" : "S"}`;

    if (data.tasks.length === 0) {
        taskList.innerHTML = `
            <div class="empty">
                No tasks yet. Add your first task above.
            </div>
        `;
        return;
    }

    data.tasks.forEach(task => {
        const isCurrent = task.id === data.current_task_id;

        const taskElement = document.createElement("div");

        taskElement.className = "task";

        if (isCurrent) {
            taskElement.classList.add("current");
        }

        if (task.completed) {
            taskElement.classList.add("completed");
        }

        const info = document.createElement("div");
        info.className = "task-info";

        const title = document.createElement("div");
        title.className = "task-title";
        title.textContent = task.title;

        info.appendChild(title);

        if (isCurrent) {
            const tag = document.createElement("div");
            tag.className = "task-tag";
            tag.textContent = "CURRENT TASK";
            info.appendChild(tag);
        }

        const actions = document.createElement("div");
        actions.className = "task-actions";

        const completeButton = document.createElement("button");
        completeButton.className = "done";
        completeButton.textContent = task.completed ? "UNDO" : "COMPLETE";

        completeButton.onclick = async () => {
            await sendData(`/api/tasks/${task.id}`, "PATCH", {
                completed: !task.completed
            });

            await refreshDashboard();
        };

        const currentButton = document.createElement("button");
        currentButton.textContent = "SET CURRENT";
        currentButton.disabled = task.completed;

        currentButton.onclick = async () => {
            await sendData("/api/current-task", "POST", {
                task_id: task.id
            });

            await refreshDashboard();
        };

        const editButton = document.createElement("button");
        editButton.textContent = "EDIT";

        editButton.onclick = async () => {
            const newTitle = prompt("Edit task:", task.title);

            if (newTitle === null) return;

            const cleaned = newTitle.trim();

            if (!cleaned) {
                alert("Task title cannot be empty.");
                return;
            }

            await sendData(`/api/tasks/${task.id}`, "PATCH", {
                title: cleaned
            });

            await refreshDashboard();
        };

        const deleteButton = document.createElement("button");
        deleteButton.className = "delete";
        deleteButton.textContent = "DELETE";

        deleteButton.onclick = async () => {
            if (!confirm(`Delete "${task.title}"?`)) return;

            await sendData(`/api/tasks/${task.id}`, "DELETE");

            await refreshDashboard();
        };

        actions.appendChild(completeButton);
        actions.appendChild(currentButton);
        actions.appendChild(editButton);
        actions.appendChild(deleteButton);

        taskElement.appendChild(info);
        taskElement.appendChild(actions);

        taskList.appendChild(taskElement);
    });
}


taskForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const title = taskInput.value.trim();

    if (!title) return;

    await sendData("/api/tasks", "POST", { title });

    taskInput.value = "";

    await refreshDashboard();
});


document.getElementById("resetButton").onclick = async () => {
    const data = await getData("/api/tasks");

    const completedTasks = data.tasks.filter(task => task.completed);

    if (completedTasks.length === 0) {
        alert("There are no completed tasks to reset.");
        return;
    }

    if (!confirm("Mark all completed tasks as unfinished?")) return;

    for (const task of completedTasks) {
        await sendData(`/api/tasks/${task.id}`, "PATCH", {
            completed: false
        });
    }

    await refreshDashboard();
};


refreshDashboard().catch(error => {
    console.error(error);
    alert("Could not load tasks. Make sure the Python server is running.");
});
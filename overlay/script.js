
async function refreshOverlay() {
    try {
        const [taskData, progress] = await Promise.all([
            fetch("/api/tasks").then(response => response.json()),
            fetch("/api/progress").then(response => response.json())
        ]);

        renderTasks(taskData);
        renderProgress(progress);

    } catch (error) {
        console.error("Overlay update failed:", error);
    }
}

function renderProgress(progress) {
    document.getElementById("progressText").textContent =
        `${progress.completed} / ${progress.total}`;

    document.getElementById("progressFill").style.width =
        `${progress.percentage}%`;
}

function renderTasks(data) {
    const taskList = document.getElementById("taskList");

    taskList.innerHTML = "";

    if (data.tasks.length === 0) {
        taskList.innerHTML = `
            <div class="empty-message">
                No tasks added yet.
            </div>
        `;
        return;
    }

    data.tasks.forEach(task => {
        const isCurrent = task.id === data.current_task_id;

        const item = document.createElement("div");
        item.className = "task-item";

        if (task.completed) {
            item.classList.add("completed");
        }

        if (isCurrent && !task.completed) {
            item.classList.add("current");
        }

        const indicator = document.createElement("div");
        indicator.className = "task-indicator";
        indicator.textContent = task.completed ? "✓" : "";

        const title = document.createElement("div");
        title.className = "task-title";
        title.textContent = task.title;

        item.appendChild(indicator);
        item.appendChild(title);

        if (isCurrent && !task.completed) {
            const label = document.createElement("span");
            label.className = "current-label";
            label.textContent = "NOW";

            item.appendChild(label);
        }

        taskList.appendChild(item);
    });
}

// Initial load
refreshOverlay();

// Update every 2 seconds
setInterval(refreshOverlay, 2000);

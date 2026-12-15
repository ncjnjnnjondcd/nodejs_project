const API_URL = '/api/tasks';

const form = document.getElementById('task-form');
const titleInput = document.getElementById('task-title');
const dueDateInput = document.getElementById('task-duedate');
const searchForm = document.getElementById('search-form');
const searchInput = document.getElementById('search-id');
const resetSearchBtn = document.getElementById('reset-search');
const taskList = document.getElementById('task-list');
const errorMsg = document.getElementById('error-msg');


let currentPage = 1;
const PAGE_LIMIT = 20;
const pageInfo = document.getElementById('page-info');
const prevBtn = document.getElementById('prev-page');
const nextBtn = document.getElementById('next-page');

async function request(url, options = {}) {
  const res = await fetch(url, options);
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    const msg = Array.isArray(data.message)
      ? data.message.join(', ')
      : data.message || `Помилка HTTP ${res.status}`;
    throw new Error(msg);
  }
  return res.json();
}

function formatDateTime(isoString) {
  if (!isoString) return null;
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return isoString;
  return date.toLocaleString('uk-UA', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function renderTasks(tasks) {
  if (!tasks.length) {
    taskList.innerHTML = '<li class="empty">Завдань не знайдено</li>';
    return;
  }

  taskList.innerHTML = tasks
    .map((task) => {
      const createdText = formatDateTime(task.createdAt) || '—';
      const dueText = formatDateTime(task.dueDate);

      return `
      <li>
        <div class="task-top">
          <span class="task-title">${escapeHtml(task.title)}</span>
          <div class="task-actions">
            <select onchange="changeStatus('${task.id}', this.value)">
              <option value="TODO" ${task.status === 'TODO' ? 'selected' : ''}>TODO</option>
              <option value="IN_PROGRESS" ${task.status === 'IN_PROGRESS' ? 'selected' : ''}>IN_PROGRESS</option>
              <option value="DONE" ${task.status === 'DONE' ? 'selected' : ''}>DONE</option>
            </select>
            <button type="button" class="btn-outline btn-small" onclick="editTask('${task.id}', '${escapeAttr(task.title)}', '${escapeAttr(task.dueDate || '')}')">Змінити</button>
            <button type="button" class="btn-small" onclick="deleteTask('${task.id}')">Видалити</button>
          </div>
        </div>
        <div class="task-dates">
          <span>Створено: <strong>${escapeHtml(createdText)}</strong></span>
          ${dueText ? `<span class="task-deadline">Дедлайн: ${escapeHtml(dueText)}</span>` : ''}
        </div>
        <div class="task-id">ID: ${escapeHtml(task.id)}</div>
      </li>
    `;
    })
    .join('');
}

// 1. Завантаження всіх завдань (GET /api/tasks)
async function loadTasks(page = currentPage) {
  errorMsg.textContent = '';
  currentPage = page;

  try {
    // Використовуємо request() для обробки HTTP-помилок + передаємо параметри сторінки
    const data = await request(`${API_URL}?page=${currentPage}&limit=${PAGE_LIMIT}`);

    // Підтримка як об'єкта пагінації { items, totalPages }, так і звичайного масиву
    const items = Array.isArray(data) ? data : data.items || [];
    const totalPages = Array.isArray(data) ? 1 : Math.max(1, data.totalPages || 1);

    renderTasks(items);

    // Оновлення індикатора та стану кнопок «Назад» / «Далі»
    if (pageInfo) pageInfo.textContent = `Сторінка ${currentPage} з ${totalPages}`;
    if (prevBtn) prevBtn.disabled = currentPage <= 1;
    if (nextBtn) nextBtn.disabled = currentPage >= totalPages;
  } catch (err) {
    errorMsg.textContent = err.message;
  }
}

// 2. Створення завдання з дедлайном (POST /api/tasks)
form.addEventListener('submit', async (e) => {
  e.preventDefault();
  errorMsg.textContent = '';

  const title = titleInput.value.trim();
  if (!title) return;

  const payload = { title };
  if (dueDateInput.value) {
    payload.dueDate = new Date(dueDateInput.value).toISOString();
  }

  try {
    await request(API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    titleInput.value = '';
    dueDateInput.value = '';
    searchInput.value = '';
    await loadTasks(1);
  } catch (err) {
    errorMsg.textContent = err.message;
  }
});

// 3. Пошук завдання за ID (GET /api/tasks/:id)
searchForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  errorMsg.textContent = '';

  const id = searchInput.value.trim();
  if (!id) {
    await loadTasks();
    return;
  }

  try {
    const task = await request(`${API_URL}/${encodeURIComponent(id)}`);
    renderTasks([task]);
    if (pageInfo) pageInfo.textContent = 'Результат пошуку за ID';
    if (prevBtn) prevBtn.disabled = true;
    if (nextBtn) nextBtn.disabled = true;
  } catch (err) {
    taskList.innerHTML = '';
    errorMsg.textContent = err.message;
  }
});

resetSearchBtn.addEventListener('click', () => {
  searchInput.value = '';
  loadTasks(1);
});

// 4. Зміна статусу (PATCH /api/tasks/:id)
window.changeStatus = async (id, status) => {
  errorMsg.textContent = '';
  try {
    await request(`${API_URL}/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    });
    if (!searchInput.value.trim()) await loadTasks();
  } catch (err) {
    errorMsg.textContent = err.message;
  }
};

// 5. Зміна назви та дедлайну (PATCH /api/tasks/:id)
window.editTask = async (id, currentTitle, currentDueDate) => {
  const newTitle = prompt('Нова назва завдання:', currentTitle);
  if (newTitle === null) return;

  const trimmedTitle = newTitle.trim();
  if (!trimmedTitle) {
    errorMsg.textContent = 'Назва не може бути порожньою';
    return;
  }

  const currentLocal = currentDueDate
    ? new Date(currentDueDate).toISOString().slice(0, 16)
    : '';
  const newDeadlineInput = prompt(
    'Новий дедлайн (РРРР-ММ-ДДTГГ:ХХ) або залиште порожнім, щоб прибрати:',
    currentLocal
  );
  if (newDeadlineInput === null) return;

  const payload = { title: trimmedTitle };
  const trimmedDeadline = newDeadlineInput.trim();
  if (trimmedDeadline) {
    const parsed = new Date(trimmedDeadline);
    if (Number.isNaN(parsed.getTime())) {
      errorMsg.textContent = 'Некоректний формат дати дедлайну';
      return;
    }
    payload.dueDate = parsed.toISOString();
  } else {
    payload.dueDate = null;
  }

  errorMsg.textContent = '';
  try {
    await request(`${API_URL}/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (searchInput.value.trim()) {
      const updated = await request(`${API_URL}/${id}`);
      renderTasks([updated]);
    } else {
      await loadTasks();
    }
  } catch (err) {
    errorMsg.textContent = err.message;
  }
};

// 6. Видалення завдання (DELETE /api/tasks/:id)
window.deleteTask = async (id) => {
  errorMsg.textContent = '';
  try {
    await request(`${API_URL}/${id}`, { method: 'DELETE' });
    searchInput.value = '';
    await loadTasks();
  } catch (err) {
    errorMsg.textContent = err.message;
  }
};

prevBtn?.addEventListener('click', () => {
  if (currentPage > 1) {
    loadTasks(currentPage - 1);
  }
});
nextBtn?.addEventListener('click', () => {
  loadTasks(currentPage + 1);
});

function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, (m) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#039;',
  }[m]));
}

function escapeAttr(str) {
  return String(str).replace(/['"\\]/g, '\\$&');
}

loadTasks(1);
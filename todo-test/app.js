(() => {
  const STORAGE_KEY = 'po-punktam.tasks.v1';
  const form = document.querySelector('#task-form');
  const input = document.querySelector('#task-input');
  const list = document.querySelector('#task-list');
  const empty = document.querySelector('#empty-state');
  const emptyTitle = document.querySelector('#empty-title');
  const emptyCopy = document.querySelector('#empty-copy');
  const summary = document.querySelector('#task-summary');
  const allCount = document.querySelector('#all-count');
  const clearDone = document.querySelector('#clear-done');
  const announcer = document.querySelector('#announcer');
  const filters = [...document.querySelectorAll('[data-filter]')];
  let activeFilter = 'all';
  let tasks = loadTasks();

  function loadTasks() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
      return Array.isArray(saved) ? saved.filter(task => task && typeof task.text === 'string' && typeof task.done === 'boolean' && typeof task.id === 'string') : [];
    } catch { return []; }
  }

  function persist() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks)); }
    catch { announce('Не удалось сохранить список. Проверьте настройки хранилища браузера.'); }
  }

  function announce(message) { announcer.textContent = ''; requestAnimationFrame(() => { announcer.textContent = message; }); }

  function render() {
    const active = tasks.filter(task => !task.done).length;
    const done = tasks.length - active;
    const visible = tasks.filter(task => activeFilter === 'all' || (activeFilter === 'active' ? !task.done : task.done));
    list.replaceChildren();
    visible.forEach(task => {
      const row = document.createElement('li');
      row.className = `task-row${task.done ? ' is-done' : ''}`;
      const check = document.createElement('button');
      check.type = 'button'; check.className = 'check-button'; check.setAttribute('aria-label', task.done ? `Вернуть задачу «${task.text}» в активные` : `Отметить задачу «${task.text}» выполненной`);
      check.setAttribute('aria-pressed', String(task.done)); check.textContent = '✓';
      check.addEventListener('click', () => { task.done = !task.done; persist(); render(); announce(task.done ? `Готово: ${task.text}` : `Снова активна: ${task.text}`); });
      const text = document.createElement('span'); text.className = 'task-text'; text.textContent = task.text;
      const time = document.createElement('span'); time.className = 'task-time'; time.textContent = task.done ? 'Выполнено' : 'В планах';
      const remove = document.createElement('button'); remove.type = 'button'; remove.className = 'delete-button'; remove.setAttribute('aria-label', `Удалить задачу «${task.text}»`); remove.textContent = '×';
      remove.addEventListener('click', () => { tasks = tasks.filter(item => item.id !== task.id); persist(); render(); announce(`Задача удалена: ${task.text}`); });
      row.append(check, text, time, remove); list.append(row);
    });

    allCount.textContent = String(tasks.length);
    summary.textContent = tasks.length ? (active ? `${active} ${plural(active, ['задача осталась', 'задачи осталось', 'задач осталось'])}` : 'Всё выполнено') : '';
    empty.hidden = visible.length > 0;
    if (activeFilter === 'active') { emptyTitle.textContent = 'Активных задач нет'; emptyCopy.textContent = 'Можно передохнуть или добавить что-то новое.'; }
    else if (activeFilter === 'done') { emptyTitle.textContent = 'Пока ничего не выполнено'; emptyCopy.textContent = 'Отмечайте задачи галочкой — они появятся здесь.'; }
    else { emptyTitle.textContent = 'Пока чистый лист'; emptyCopy.textContent = 'Добавьте первую задачу — дальше будет проще.'; }
    clearDone.hidden = done === 0;
    filters.forEach(button => { const selected = button.dataset.filter === activeFilter; button.classList.toggle('is-active', selected); button.setAttribute('aria-pressed', String(selected)); });
  }

  function plural(number, forms) {
    const mod10 = number % 10, mod100 = number % 100;
    return forms[mod10 === 1 && mod100 !== 11 ? 0 : mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14) ? 1 : 2];
  }

  form.addEventListener('submit', event => {
    event.preventDefault();
    const text = input.value.trim();
    if (!text) { input.focus(); return; }
    tasks.unshift({ id: globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`, text, done: false, createdAt: Date.now() });
    persist(); activeFilter = 'all'; input.value = ''; render(); input.focus(); announce(`Добавлена задача: ${text}`);
  });

  filters.forEach(button => button.addEventListener('click', () => { activeFilter = button.dataset.filter; render(); }));
  clearDone.addEventListener('click', () => { const count = tasks.filter(task => task.done).length; tasks = tasks.filter(task => !task.done); persist(); render(); announce(`Удалено выполненных задач: ${count}`); });

  const date = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long', weekday: 'long' }).format(new Date());
  document.querySelector('#today-date').textContent = date.charAt(0).toUpperCase() + date.slice(1);
  render();
})();


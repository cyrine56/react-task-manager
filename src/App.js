import React, { useEffect, useMemo, useState } from "react";
import "./App.css";

const STATUSES = ["À faire", "En cours", "Terminé"];

function uid() {
  return Math.random().toString(36).slice(2, 9);
}

function parseISO(dateStr) {
  // dateStr au format "YYYY-MM-DD"
  if (!dateStr) return null;
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Date(y, m - 1, d, 12, 0, 0); // midi pour éviter TZ issues
}

function isWithinNextDays(dateStr, days = 3) {
  const d = parseISO(dateStr);
  if (!d) return false;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const limit = new Date(today);
  limit.setDate(limit.getDate() + days);
  return d >= today && d <= limit;
}

function isOverdue(dateStr) {
  const d = parseISO(dateStr);
  if (!d) return false;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return d < today;
}

function formatDateForUI(dateStr) {
  if (!dateStr) return "—";
  const d = parseISO(dateStr);
  return d.toLocaleDateString();
}

export default function App() {
  const [lists, setLists] = useState(() => {
    // charge depuis localStorage si dispo
    const raw = localStorage.getItem("todo_lists_v1");
    if (raw) {
      try {
        return JSON.parse(raw);
      } catch {
        // ignore
      }
    }
    // valeur par défaut
    return [
      { id: uid(), listName: "Travail", tasks: [] },
      { id: uid(), listName: "Personnel", tasks: [] },
    ];
  });
  const [currentListId, setCurrentListId] = useState(lists[0]?.id || null);

  // form states
  const [newListName, setNewListName] = useState("");
  const [taskText, setTaskText] = useState("");
  const [taskDeadline, setTaskDeadline] = useState("");
  const [taskStatus, setTaskStatus] = useState(STATUSES[0]);

  // filtres
  const [statusFilter, setStatusFilter] = useState("Tous");

  // persistance
  useEffect(() => {
    localStorage.setItem("todo_lists_v1", JSON.stringify(lists));
  }, [lists]);

  // list courante
  const currentList = useMemo(
    () => lists.find((l) => l.id === currentListId) || lists[0] || null,
    [lists, currentListId]
  );

  useEffect(() => {
    if (!currentListId && lists[0]) setCurrentListId(lists[0].id);
  }, [lists, currentListId]);

  const addList = () => {
    const name = newListName.trim();
    if (!name) return;
    const newL = { id: uid(), listName: name, tasks: [] };
    setLists((prev) => [...prev, newL]);
    setNewListName("");
    setCurrentListId(newL.id);
  };

  const deleteList = (id) => {
    setLists((prev) => prev.filter((l) => l.id !== id));
    if (currentListId === id && lists.length > 1) {
      const remaining = lists.filter((l) => l.id !== id);
      setCurrentListId(remaining[0]?.id || null);
    }
  };

  const addTask = () => {
    const text = taskText.trim();
    if (!text || !currentList) return;

    const newTask = {
      id: uid(),
      text,
      deadline: taskDeadline || "",
      status: taskStatus,
    };

    setLists((prev) =>
      prev.map((l) =>
        l.id === currentList.id ? { ...l, tasks: [...l.tasks, newTask] } : l
      )
    );

    setTaskText("");
    setTaskDeadline("");
    setTaskStatus(STATUSES[0]);
  };

  const updateTask = (taskId, patch) => {
    if (!currentList) return;
    setLists((prev) =>
      prev.map((l) =>
        l.id === currentList.id
          ? {
              ...l,
              tasks: l.tasks.map((t) =>
                t.id === taskId ? { ...t, ...patch } : t
              ),
            }
          : l
      )
    );
  };

  const deleteTask = (taskId) => {
    if (!currentList) return;
    setLists((prev) =>
      prev.map((l) =>
        l.id === currentList.id
          ? { ...l, tasks: l.tasks.filter((t) => t.id !== taskId) }
          : l
      )
    );
  };

  const markDone = (taskId) => updateTask(taskId, { status: "Terminé" });

  // tâches filtrées par statut
  const filteredTasks = useMemo(() => {
    if (!currentList) return [];
    if (statusFilter === "Tous") return currentList.tasks;
    return currentList.tasks.filter((t) => t.status === statusFilter);
  }, [currentList, statusFilter]);

  // Upcoming (prochains 3 jours) — non terminées
  const upcoming = useMemo(() => {
    const allTasks = lists.flatMap((l) =>
      l.tasks.map((t) => ({ ...t, listName: l.listName }))
    );
    return allTasks
      .filter((t) => t.status !== "Terminé")
      .filter((t) => isWithinNextDays(t.deadline, 3))
      .sort((a, b) => (a.deadline || "").localeCompare(b.deadline || ""));
  }, [lists]);

  // Compteurs par statut pour la liste courante
  const counters = useMemo(() => {
    const base = { "À faire": 0, "En cours": 0, Terminé: 0 };
    if (!currentList) return base;
    for (const t of currentList.tasks) {
      base[t.status] = (base[t.status] || 0) + 1;
    }
    return base;
  }, [currentList]);

  return (
    <div className="app">
      {/* Sidebar */}
      <aside className="sidebar">
        <h2>📂 Mes listes</h2>

        <div className="lists">
          {lists.map((list) => (
            <button
              key={list.id}
              className={
                "list-chip " + (list.id === currentList?.id ? "active" : "")
              }
              onClick={() => setCurrentListId(list.id)}
              title={`${list.listName}`}
            >
              {list.listName}
              <span className="badge">
                {list.tasks.filter((t) => t.status !== "Terminé").length}
              </span>
            </button>
          ))}
        </div>

        <div className="new-list">
          <input
            type="text"
            value={newListName}
            onChange={(e) => setNewListName(e.target.value)}
            placeholder="Nouvelle liste…"
          />
          <button className="btn" onClick={addList}>
            ➕ Ajouter
          </button>
        </div>

        {currentList && lists.length > 1 && (
          <button
            className="btn danger"
            onClick={() => deleteList(currentList.id)}
            title="Supprimer la liste courante"
          >
            Supprimer « {currentList.listName} »
          </button>
        )}

        <div className="upcoming">
          <h3>⏰ À venir (3 jours)</h3>
          {upcoming.length === 0 ? (
            <p className="muted">Aucune tâche imminente</p>
          ) : (
            <ul className="upcoming-list">
              {upcoming.map((t) => (
                <li key={t.id}>
                  <div>
                    <strong>{t.text}</strong>
                    <div className="muted small">
                      {t.listName} • {t.status}
                    </div>
                  </div>
                  <span className="date-pill">{formatDateForUI(t.deadline)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </aside>

      {/* Main */}
      <main className="content">
        <header className="header">
          <div>
            <h1>{currentList ? currentList.listName : "Aucune liste"}</h1>
            <div className="counters">
              <span className="counter">À faire: {counters["À faire"]}</span>
              <span className="counter">En cours: {counters["En cours"]}</span>
              <span className="counter done">Terminé: {counters["Terminé"]}</span>
            </div>
          </div>

          <div className="filters">
            <label>
              Filtre statut :
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                <option value="Tous">Tous</option>
                {STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </header>

        {/* Formulaire ajout tâche */}
        {currentList && (
          <section className="add-task">
            <input
              type="text"
              placeholder="Nouvelle tâche…"
              value={taskText}
              onChange={(e) => setTaskText(e.target.value)}
            />
            <input
              type="date"
              value={taskDeadline}
              onChange={(e) => setTaskDeadline(e.target.value)}
            />
            <select
              value={taskStatus}
              onChange={(e) => setTaskStatus(e.target.value)}
            >
              {STATUSES.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
            <button className="btn" onClick={addTask}>
              Ajouter
            </button>
          </section>
        )}

        {/* Liste des tâches */}
        <section>
          {currentList && filteredTasks.length === 0 ? (
            <p className="muted">Aucune tâche à afficher.</p>
          ) : (
            <ul className="task-list">
              {filteredTasks.map((t) => (
                <li
                  key={t.id}
                  className={[
                    "task-item",
                    t.status === "Terminé" ? "is-done" : "",
                    isOverdue(t.deadline) && t.status !== "Terminé"
                      ? "is-overdue"
                      : "",
                    isWithinNextDays(t.deadline, 3) &&
                    t.status !== "Terminé" &&
                    !isOverdue(t.deadline)
                      ? "is-soon"
                      : "",
                  ].join(" ")}
                >
                  <div className="task-main">
                    <input
                      type="checkbox"
                      checked={t.status === "Terminé"}
                      onChange={() =>
                        updateTask(t.id, {
                          status: t.status === "Terminé" ? "À faire" : "Terminé",
                        })
                      }
                      title="Marquer terminé"
                    />
                    <div className="task-text">
                      <div className="title">{t.text}</div>
                      <div className="meta">
                        <span className="pill">{t.status}</span>
                        <span className="date-pill">
                          📅 {formatDateForUI(t.deadline)}
                        </span>
                      </div>
                    </div>
                  </div>
                  <div className="task-actions">
                    <select
                      value={t.status}
                      onChange={(e) => updateTask(t.id, { status: e.target.value })}
                      title="Changer le statut"
                    >
                      {STATUSES.map((s) => (
                        <option key={s}>{s}</option>
                      ))}
                    </select>
                    <button className="btn ghost" onClick={() => markDone(t.id)}>
                      Terminer
                    </button>
                    <button className="btn danger ghost" onClick={() => deleteTask(t.id)}>
                      Supprimer
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>
    </div>
  );
}

(() => {
  "use strict";

  // ==========================================
  // PR1ME - CORE DATA SYSTEM
  // ==========================================

  const KEY = "pr1me_v1_data";

  const empty = {
    trainings: [],
    matches: [],
    recovery: [],
    goals: [],
    programs: [],
    plannedSessions: [],
    workoutSessions: [],
    profile: {}
  };

  const $ = (s, root = document) => root.querySelector(s);
  const $$ = (s, root = document) => [...root.querySelectorAll(s)];

  let loadWarning = false;
  let data = load();
  let lastSavedSnapshot = loadWarning ? null : JSON.stringify(data);

  // ==========================================
  // DATA MANAGEMENT
  // ==========================================

  function normalizeData(saved) {
    if (!saved || typeof saved !== "object" || Array.isArray(saved)) {
      throw new Error("Formato dati non valido");
    }

    const result = { ...empty, ...saved };

    [
      "trainings",
      "matches",
      "recovery",
      "goals",
      "programs",
      "plannedSessions",
      "workoutSessions"
    ].forEach(key => {
      if (!Array.isArray(result[key])) {
        throw new Error(`Sezione ${key} non valida`);
      }

      if (result[key].some(item =>
        !item || typeof item !== "object" || Array.isArray(item)
      )) {
        throw new Error(`Elementi non validi nella sezione ${key}`);
      }
    });

    if (
      !result.profile ||
      typeof result.profile !== "object" ||
      Array.isArray(result.profile)
    ) {
      throw new Error("Profilo non valido");
    }

    return result;
  }

  function load() {
    try {
      const raw = localStorage.getItem(KEY);

      if (!raw) {
        return {
          trainings: [],
          matches: [],
          recovery: [],
          goals: [],
          profile: {}
        };
      }

      return normalizeData(JSON.parse(raw));

    } catch (error) {
      console.error("Errore caricamento PR1ME:", error);
      loadWarning = true;

      return {
        trainings: [],
        matches: [],
        recovery: [],
        goals: [],
        profile: {}
      };
    }
  }

  function save() {
    if (loadWarning) {
      toast("Importa un backup prima di salvare nuovi dati.");
      return false;
    }

    try {
      const serialized = JSON.stringify(data);

      localStorage.setItem(KEY, serialized);
      lastSavedSnapshot = serialized;

      renderAll();
      queueCloudSync();

      return true;

    } catch (error) {
      console.error("Errore salvataggio PR1ME:", error);

      if (lastSavedSnapshot) {
        try {
          data = normalizeData(JSON.parse(lastSavedSnapshot));
        } catch (restoreError) {
          console.error("Errore ripristino:", restoreError);
        }
      }

      toast("Salvataggio non riuscito. Controlla lo spazio disponibile.");
      renderAll();

      return false;
    }
  }

  // ==========================================
  // UTILITIES
  // ==========================================

  function toast(message) {
    const el = $("#toast");

    if (!el) {
      console.log(message);
      return;
    }

    el.textContent = message;
    el.classList.add("show");

    setTimeout(() => el.classList.remove("show"), 2500);
  }

  function uid() {
    return crypto.randomUUID
      ? crypto.randomUUID()
      : String(Date.now()) + Math.random().toString(16).slice(2);
  }

  function dateToday() {
    const now = new Date();

    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const day = String(now.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
  }

  function prettyDate(value) {
    if (!value) return "";

    return new Date(value + "T12:00:00").toLocaleDateString("it-CH", {
      day: "2-digit",
      month: "short",
      year: "numeric"
    });
  }

  function esc(value) {
    return String(value ?? "").replace(/[&<>"']/g, c => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    }[c]));
  }

  // ==========================================
  // NAVIGATION
  // ==========================================

  function showPage(name) {
    const valid = [
      "home",
      "training",
      "program",
      "unihockey",
      "analytics",
      "coach",
      "recovery",
      "goals",
      "profile"
    ];

    if (!valid.includes(name)) name = "home";

    $$(".page").forEach(p =>
      p.classList.toggle("active", p.dataset.page === name)
    );

    $$(".nav-item").forEach(b =>
      b.classList.toggle("active", b.dataset.page === name)
    );

    if (name === "coach") renderCoach();

    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  // ==========================================
  // CARDS AND LISTS
  // ==========================================

  function card(title, meta, body, id, type) {
    return `
      <article class="list-card">
        <div class="list-card-head">
          <div>
            <b>${esc(title)}</b>
            <div class="meta">${esc(meta)}</div>
          </div>
          <button
            class="delete-button"
            data-delete="${type}"
            data-id="${esc(id)}"
            aria-label="Elimina"
          >×</button>
        </div>
        ${body ? `<p>${esc(body)}</p>` : ""}
      </article>
    `;
  }

  function renderLists() {
    $("#trainingList").innerHTML = data.trainings.length
      ? data.trainings.slice()
          .sort((a, b) => String(b.date).localeCompare(String(a.date)))
          .map(x => card(
            x.sport,
            `${prettyDate(x.date)} · ${x.duration} min · Intensità ${x.intensity}/10`,
            x.notes,
            x.id,
            "trainings"
          )).join("")
      : `
        <div class="empty-state">
          <b>Nessun allenamento registrato</b>
          <p>La tua cronologia apparirà qui.</p>
        </div>
      `;

    $("#matchList").innerHTML = data.matches.length
      ? data.matches.slice()
          .sort((a, b) => String(b.date).localeCompare(String(a.date)))
          .map(x => card(
            `vs ${x.opponent}`,
            `${prettyDate(x.date)} · ${x.competition || "Partita"} · ${x.teamGoals ?? 0}–${x.opponentGoals ?? 0} · ${x.goals || 0} gol / ${x.assists || 0} assist`,
            [
              `Bene: ${x.good || "—"}`,
              `Da migliorare: ${x.improve || "—"}`,
              `Sensazioni: ${x.feeling || "—"}`
            ].join("\n"),
            x.id,
            "matches"
          )).join("")
      : `
        <div class="empty-state">
          <b>Nessuna partita registrata</b>
          <p>Le tue analisi personali appariranno qui.</p>
        </div>
      `;

    $("#goalList").innerHTML = data.goals.length
      ? data.goals.map(x => card(
          x.title,
          x.category,
          x.description,
          x.id,
          "goals"
        )).join("")
      : `
        <div class="empty-state">
          <b>Nessun obiettivo ancora</b>
          <p>Aggiungi un traguardo su cui lavorare.</p>
        </div>
      `;

    $("#recoveryList").innerHTML = data.recovery.length
      ? data.recovery.slice()
          .sort((a, b) => String(b.date).localeCompare(String(a.date)))
          .map(x => card(
            `Check-in · ${prettyDate(x.date)}`,
            `Sonno ${x.sleep}/5 · Energia ${x.energy}/5 · Stanchezza ${x.fatigue}/5`,
            x.notes,
            x.id,
            "recovery"
          )).join("")
      : "";
  }

  // ==========================================
  // ANALYTICS
  // ==========================================

  function renderStats() {
    const counts = {};
    const now = new Date();
    const start = new Date(now);

    start.setDate(now.getDate() - now.getDay() + 1);
    start.setHours(0, 0, 0, 0);

    const week = data.trainings.filter(x =>
      new Date(x.date + "T12:00:00") >= start
    );

    const mins = week.reduce(
      (s, x) => s + Number(x.duration || 0),
      0
    );

    $("#weekSessions").textContent = week.length;
    $("#weekMinutes").innerHTML = `${mins} <small>min</small>`;
    $("#matchCount").textContent = data.matches.length;
    $("#goalCount").textContent = data.goals.length;

    $("#allSessions").textContent = data.trainings.length;

    $("#allMinutes").textContent = data.trainings.reduce(
      (s, x) => s + Number(x.duration || 0),
      0
    );

    $("#allGoals").textContent = data.matches.reduce(
      (s, x) => s + Number(x.goals || 0),
      0
    );

    $("#allAssists").textContent = data.matches.reduce(
      (s, x) => s + Number(x.assists || 0),
      0
    );
        data.trainings.forEach(x => {
      counts[x.sport] = (counts[x.sport] || 0) + 1;
    });

    const max = Math.max(1, ...Object.values(counts));

    $("#sportBreakdown").innerHTML = Object.keys(counts).length
      ? Object.entries(counts).map(([name, n]) => `
          <div class="breakdown-row">
            <div class="breakdown-label">
              <span>${esc(name)}</span>
              <b>${n}</b>
            </div>
            <div class="bar">
              <span style="width:${n / max * 100}%"></span>
            </div>
          </div>
        `).join("")
      : `
        <p class="muted">
          Registra le tue attività per visualizzare le statistiche.
        </p>
      `;

    const recent = [
      ...data.trainings.map(x => ({
        ...x,
        kind: "training",
        title: x.sport,
        meta: `${prettyDate(x.date)} · ${x.duration} min`
      })),

      ...data.matches.map(x => ({
        ...x,
        kind: "match",
        title: `Partita vs ${x.opponent}`,
        meta: `${prettyDate(x.date)} · ${x.goals || 0} gol, ${x.assists || 0} assist`
      }))
    ]
      .sort((a, b) => String(b.date).localeCompare(String(a.date)))
      .slice(0, 4);

    $("#recentActivity").innerHTML = recent.length
      ? recent.map(x => `
          <div class="activity-row">
            <span class="activity-mark">
              ${x.kind === "match" ? "🏑" : "◈"}
            </span>
            <div>
              <b>${esc(x.title)}</b>
              <small>${esc(x.meta)}</small>
            </div>
          </div>
        `).join("")
      : `
        <div class="empty-state">
          <span>◷</span>
          <b>Ancora nessuna attività</b>
          <p>Registra il tuo primo allenamento per iniziare a costruire il tuo storico.</p>
        </div>
      `;
  }

  // ==========================================
  // COACH
  // ==========================================

  function renderCoach() {
    const n = data.trainings.length;
    const m = data.matches.length;

    const mins = data.trainings.reduce(
      (s, x) => s + Number(x.duration || 0),
      0
    );

    $("#coachSummary").textContent = n || m
      ? `Nel tuo archivio ci sono ${n} allenamenti (${mins} minuti complessivi) e ${m} partite. Continua a registrare anche le sensazioni: aiuteranno a dare contesto ai numeri.`
      : "Registra alcuni allenamenti e partite: qui apparirà una sintesi basata sui tuoi dati.";
  }

  function renderAll() {
    renderLists();
    renderStats();
    renderCoach();
    renderPrograms();
    renderCalendar();
    renderWorkoutHistory();
  }

  // ==========================================
  // BACKUP EXPORT
  // ==========================================

  function exportBackup() {
    const blob = new Blob(
      [JSON.stringify(data, null, 2)],
      { type: "application/json" }
    );

    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");

    a.href = url;
    a.download = `pr1me-backup-${dateToday()}.json`;

    document.body.appendChild(a);
    a.click();
    a.remove();

    setTimeout(() => URL.revokeObjectURL(url), 1000);

    toast("Backup esportato");
  }

  // ==========================================
  // BACKUP IMPORT
  // ==========================================

  function setupImport() {
    const exportButton = $("#exportButton");

    if (!exportButton) return;

    const importButton = document.createElement("button");

    importButton.type = "button";
    importButton.className = exportButton.className;
    importButton.textContent = "Importa backup";

    const fileInput = document.createElement("input");

    fileInput.type = "file";
    fileInput.accept = ".json,application/json";
    fileInput.hidden = true;

    exportButton.insertAdjacentElement("afterend", importButton);
    importButton.insertAdjacentElement("afterend", fileInput);

    importButton.addEventListener("click", () => {
      fileInput.click();
    });

    fileInput.addEventListener("change", async () => {
      const file = fileInput.files[0];

      if (!file) return;

      try {
        const textContent = await file.text();
        const parsed = JSON.parse(textContent);

        const imported = normalizeData(
          parsed.data && typeof parsed.data === "object"
            ? parsed.data
            : parsed
        );

        const total =
          imported.trainings.length +
          imported.matches.length +
          imported.recovery.length +
          imported.goals.length;

        const accepted = confirm(
          `Vuoi importare questo backup?\n\n` +
          `Allenamenti: ${imported.trainings.length}\n` +
          `Partite: ${imported.matches.length}\n` +
          `Check-in: ${imported.recovery.length}\n` +
          `Obiettivi: ${imported.goals.length}\n\n` +
          `Totale elementi: ${total}\n\n` +
          `ATTENZIONE: i dati attuali verranno sostituiti.`
        );

        if (!accepted) return;

        const previousData = data;
        const previousWarning = loadWarning;

        data = imported;
        loadWarning = false;

        if (save()) {
          fillProfile();
          toast("Backup importato correttamente!");
        } else {
          data = previousData;
          loadWarning = previousWarning;
          renderAll();
        }

      } catch (error) {
        console.error("Errore importazione backup:", error);
        toast("Backup non valido o danneggiato.");
      } finally {
        fileInput.value = "";
      }
    });
  }

  // ==========================================
  // PROFILE
  // ==========================================

  function fillProfile() {
    const form = $("#profileForm");

    if (!form) return;

    if (form.elements.namedItem("name")) {
      form.elements.namedItem("name").value = data.profile.name || "";
    }

    if (form.elements.namedItem("sports")) {
      form.elements.namedItem("sports").value = data.profile.sports || "";
    }

    if (form.elements.namedItem("objective")) {
      form.elements.namedItem("objective").value = data.profile.objective || "";
    }
  }

  // ==========================================
  // EVENTS
  // ==========================================

  document.addEventListener("click", e => {
    const nav = e.target.closest("[data-page]");

    if (nav) showPage(nav.dataset.page);

    const go = e.target.closest("[data-go]");

    if (go) showPage(go.dataset.go);

    const del = e.target.closest("[data-delete]");

    if (del) {
      const type = del.dataset.delete;
      const id = del.dataset.id;

      if (!["trainings", "matches", "recovery", "goals"].includes(type)) {
        return;
      }

      if (confirm("Vuoi eliminare questo elemento?")) {
        const previous = data;

        data = {
          ...data,
          [type]: data[type].filter(x => x.id !== id)
        };

        if (save()) toast("Elemento eliminato");
        else data = previous;
      }
    }
  });

  // ==========================================
  // TRAINING FORM
  // ==========================================

  $("#trainingForm").addEventListener("submit", e => {
    e.preventDefault();

    const f = new FormData(e.currentTarget);

    data.trainings.push({
      id: uid(),
      sport: f.get("sport"),
      date: f.get("date"),
      duration: Number(f.get("duration")),
      intensity: Number(f.get("intensity")),
      notes: f.get("notes")
    });

    if (save()) {
      e.currentTarget.reset();
      e.currentTarget.date.value = dateToday();
      $("#intensityValue").textContent = "5/10";
      toast("Allenamento salvato");
    }
  });

  // ==========================================
  // MATCH FORM
  // ==========================================

  $("#matchForm").addEventListener("submit", e => {
    e.preventDefault();

    const f = new FormData(e.currentTarget);

    data.matches.push({
      id: uid(),
      opponent: f.get("opponent"),
      date: f.get("date"),
      competition: f.get("competition"),
      teamGoals: f.get("teamGoals"),
      opponentGoals: f.get("opponentGoals"),
      goals: Number(f.get("goals") || 0),
      assists: Number(f.get("assists") || 0),
      good: f.get("good"),
      improve: f.get("improve"),
      feeling: f.get("feeling")
    });

    if (save()) {
      e.currentTarget.reset();
      e.currentTarget.date.value = dateToday();
      toast("Partita salvata");
    }
  });

  // ==========================================
  // RECOVERY FORM
  // ==========================================

  $("#recoveryForm").addEventListener("submit", e => {
    e.preventDefault();

    const f = new FormData(e.currentTarget);

    data.recovery.push({
      id: uid(),
      date: f.get("date"),
      sleep: f.get("sleep"),
      energy: f.get("energy"),
      fatigue: f.get("fatigue"),
      notes: f.get("notes")
    });

    if (save()) {
      e.currentTarget.reset();
      e.currentTarget.date.value = dateToday();
      toast("Check-in salvato");
    }
  });

  // ==========================================
  // GOALS FORM
  // ==========================================

  $("#goalForm").addEventListener("submit", e => {
    e.preventDefault();

    const f = new FormData(e.currentTarget);

    data.goals.push({
      id: uid(),
      title: f.get("title"),
      category: f.get("category"),
      description: f.get("description")
    });

    if (save()) {
      e.currentTarget.reset();
      toast("Obiettivo aggiunto");
    }
  });

  // ==========================================
  // PROFILE FORM
  // ==========================================

  $("#profileForm").addEventListener("submit", e => {
    e.preventDefault();

    const f = new FormData(e.currentTarget);

    data.profile = {
      name: f.get("name"),
      sports: f.get("sports"),
      objective: f.get("objective")
    };

    if (save()) toast("Profilo salvato");
  });

  // ==========================================
  // PR1ME — MY PROGRAM ENGINE
  // ==========================================

  let exerciseDraft = [];
  let activeWorkoutId = null;

  function renderExerciseDraft() {
    const box = $("#exerciseDraftList");
    if (!box) return;

    box.innerHTML = exerciseDraft.length
      ? exerciseDraft.map((x, i) => `
          <div class="program-exercise">
            <b>${esc(x.name)}</b>
            <small>
              ${esc(x.sport)} ·
              ${x.sets || "—"} serie ·
              ${x.reps || "—"} ripetizioni ·
              ${x.duration || 0} min ·
              Recupero ${x.rest || 0}s
            </small>
            <button type="button"
              class="text-button"
              data-remove-draft="${i}">
              Rimuovi
            </button>
          </div>
        `).join("")
      : `<div class="program-empty">Aggiungi il primo esercizio.</div>`;
  }

  function addExerciseToDraft() {
    const name = $("#exerciseName").value.trim();

    if (!name) {
      toast("Inserisci il nome dell'esercizio.");
      return;
    }

    exerciseDraft.push({
      id: uid(),
      name,
      sport: $("#exerciseSport").value,
      sets: Number($("#exerciseSets").value || 0),
      reps: Number($("#exerciseReps").value || 0),
      load: Number($("#exerciseLoad").value || 0),
      duration: Number($("#exerciseDuration").value || 0),
      rest: Number($("#exerciseRest").value || 0),
      notes: $("#exerciseNotes").value.trim()
    });

    $("#exerciseName").value = "";
    $("#exerciseSets").value = "";
    $("#exerciseReps").value = "";
    $("#exerciseLoad").value = "";
    $("#exerciseDuration").value = "";
    $("#exerciseRest").value = "";
    $("#exerciseNotes").value = "";

    renderExerciseDraft();
    toast("Esercizio aggiunto");
  }

  function refreshProgramOptions() {
    const select = $("#calendarProgram");
    if (!select) return;

    const current = select.value;

    select.innerHTML =
      `<option value="">Seleziona un programma</option>` +
      data.programs.map(p => `
        <option value="${esc(p.id)}">${esc(p.name)}</option>
      `).join("");

    if (data.programs.some(p => p.id === current)) {
      select.value = current;
    }
  }

  function renderPrograms() {
    const box = $("#programList");
    if (!box) return;

    box.innerHTML = data.programs.length
      ? data.programs.map(p => `
          <article class="program-card">
            <h3>${esc(p.name)}</h3>
            <small>${esc(p.goal)} · ${p.exercises.length} esercizi</small>

            ${p.exercises.map(x => `
              <div class="program-exercise">
                <b>${esc(x.name)}</b>
                <small>
                  ${esc(x.sport)} ·
                  ${x.sets || "—"} serie ×
                  ${x.reps || "—"} ripetizioni
                  ${x.load ? ` · ${x.load} kg` : ""}
                  ${x.duration ? ` · ${x.duration} min` : ""}
                  · Recupero ${x.rest}s
                </small>
                ${x.notes ? `<small>${esc(x.notes)}</small>` : ""}
              </div>
            `).join("")}

            <div class="program-actions">
              <button class="primary-button"
                data-start-program="${esc(p.id)}">
                Avvia
              </button>
              <button class="secondary-button"
                data-delete-program="${esc(p.id)}">
                Elimina
              </button>
            </div>
          </article>
        `).join("")
      : `<div class="program-empty">
          Non hai ancora creato un programma.
        </div>`;

    refreshProgramOptions();
  }

  function renderCalendar() {
    const box = $("#calendarList");
    if (!box) return;

    const items = [...data.plannedSessions]
      .sort((a, b) =>
        String(a.date).localeCompare(String(b.date)) ||
        String(a.time).localeCompare(String(b.time))
      );

    box.innerHTML = items.length
      ? items.map(s => {
          const program = data.programs.find(p => p.id === s.programId);

          return `
            <article class="calendar-item">
              <div class="calendar-date">
                ${prettyDate(s.date)} ${s.time ? `· ${esc(s.time)}` : ""}
              </div>
              <b>${esc(program?.name || "Programma non disponibile")}</b>
              ${s.notes ? `<small>${esc(s.notes)}</small>` : ""}
              <div class="program-actions">
                <button class="primary-button"
                  data-start-planned="${esc(s.id)}">
                  Inizia sessione
                </button>
                <button class="secondary-button"
                  data-delete-planned="${esc(s.id)}">
                  Rimuovi
                </button>
              </div>
            </article>
          `;
        }).join("")
      : `<div class="program-empty">
          Nessun allenamento pianificato.
        </div>`;
  }

  function renderActiveWorkout() {
    const box = $("#activeWorkout");
    if (!box) return;

    const session = data.workoutSessions.find(
      x => x.id === activeWorkoutId && !x.completed
    );

    if (!session) {
      box.innerHTML = `
        <div class="program-empty">
          Nessuna sessione attiva.
          <p>Avvia un programma per iniziare.</p>
        </div>
      `;
      return;
    }

    const total = session.exercises.length;
    const done = session.exercises.filter(x => x.done).length;
    const percent = total ? done / total * 100 : 0;

    box.innerHTML = `
      <div class="panel">
        <p class="eyebrow">SESSION IN PROGRESS</p>
        <h2>${esc(session.programName)}</h2>

        <div class="workout-progress">
          <span style="width:${percent}%"></span>
        </div>

        <p class="muted">${done} / ${total} esercizi completati</p>

        ${session.exercises.map((x, i) => `
          <label class="workout-step ${x.done ? "done" : ""}">
            <input type="checkbox"
              data-workout-check="${i}"
              ${x.done ? "checked" : ""}>
            <span>
              <b>${esc(x.name)}</b>
              <small>
                ${esc(x.sport)} ·
                ${x.sets || "—"} serie ×
                ${x.reps || "—"} ripetizioni
                ${x.load ? ` · ${x.load} kg` : ""}
                ${x.duration ? ` · ${x.duration} min` : ""}
              </small>
            </span>
          </label>
        `).join("")}

        <button class="primary-button" id="finishWorkoutButton">
          Termina sessione
        </button>
      </div>
    `;
  }

  function renderWorkoutHistory() {
    const box = $("#workoutHistory");
    if (!box) return;

    const completed = data.workoutSessions
      .filter(x => x.completed)
      .sort((a, b) => String(b.date).localeCompare(String(a.date)));

    box.innerHTML = completed.length
      ? completed.map(x => `
          <article class="program-card">
            <b>${esc(x.programName)}</b>
            <small>
              ${prettyDate(x.date)} ·
              ${x.completedCount}/${x.exercises.length} esercizi completati
            </small>
            ${x.notes ? `<p>${esc(x.notes)}</p>` : ""}
            <button class="text-button"
              data-delete-workout="${esc(x.id)}">
              Elimina sessione
            </button>
          </article>
        `).join("")
      : `<div class="program-empty">
          Le sessioni completate appariranno qui.
        </div>`;
  }

  function startWorkout(programId, plannedId = null) {
    const program = data.programs.find(p => p.id === programId);

    if (!program) {
      toast("Programma non trovato.");
      return;
    }

    if (data.workoutSessions.some(x => !x.completed)) {
      toast("Termina prima la sessione già attiva.");
      return;
    }

    const session = {
      id: uid(),
      programId: program.id,
      programName: program.name,
      plannedId,
      date: dateToday(),
      completed: false,
      completedCount: 0,
      notes: "",
      exercises: program.exercises.map(x => ({
        ...x,
        done: false
      }))
    };

    data.workoutSessions.push(session);

    if (plannedId) {
      data.plannedSessions = data.plannedSessions.filter(
        x => x.id !== plannedId
      );
    }

    activeWorkoutId = session.id;

    if (save()) {
      renderActiveWorkout();
      showPage("program");
      toast("Sessione iniziata!");
    }
  }

  function finishWorkout() {
    const session = data.workoutSessions.find(
      x => x.id === activeWorkoutId && !x.completed
    );

    if (!session) return;

    const done = session.exercises.filter(x => x.done).length;

    if (!confirm(`Hai completato ${done} esercizi su ${session.exercises.length}. Terminare la sessione?`)) {
      return;
    }

    session.completed = true;
    session.completedAt = new Date().toISOString();
    session.completedCount = done;

    activeWorkoutId = null;

    if (save()) {
      renderActiveWorkout();
      toast("Sessione registrata!");
    }
  }

  // ==========================================
  // PROGRAM EVENTS
  // ==========================================

  $("#addExerciseButton")?.addEventListener("click", addExerciseToDraft);

  $("#programForm")?.addEventListener("submit", e => {
    e.preventDefault();

    const f = new FormData(e.currentTarget);

    if (!exerciseDraft.length) {
      toast("Aggiungi almeno un esercizio.");
      return;
    }

    data.programs.push({
      id: uid(),
      name: String(f.get("name") || "").trim(),
            goal: f.get("goal"),
      exercises: [...exerciseDraft],
      createdAt: new Date().toISOString()
    });

    if (save()) {
      exerciseDraft = [];
      e.currentTarget.reset();
      renderExerciseDraft();
      toast("Programma salvato!");
    }
  });

  $("#planForm")?.addEventListener("submit", e => {
    e.preventDefault();

    const f = new FormData(e.currentTarget);
    const programId = f.get("programId");

    if (!data.programs.some(p => p.id === programId)) {
      toast("Seleziona un programma valido.");
      return;
    }

    data.plannedSessions.push({
      id: uid(),
      programId,
      date: f.get("date"),
      time: f.get("time"),
      notes: f.get("notes")
    });

    if (save()) {
      e.currentTarget.reset();
      e.currentTarget.date.value = dateToday();
      toast("Allenamento pianificato!");
    }
  });

  $("#programList")?.addEventListener("click", e => {
    const start = e.target.closest("[data-start-program]");
    const del = e.target.closest("[data-delete-program]");

    if (start) startWorkout(start.dataset.startProgram);

    if (del && confirm("Eliminare questo programma?")) {
      data.programs = data.programs.filter(
        x => x.id !== del.dataset.deleteProgram
      );
      save();
    }
  });

  $("#calendarList")?.addEventListener("click", e => {
    const start = e.target.closest("[data-start-planned]");
    const del = e.target.closest("[data-delete-planned]");

    if (start) {
      const item = data.plannedSessions.find(
        x => x.id === start.dataset.startPlanned
      );

      if (item) startWorkout(item.programId, item.id);
    }

    if (del && confirm("Rimuovere questo allenamento dal calendario?")) {
      data.plannedSessions = data.plannedSessions.filter(
        x => x.id !== del.dataset.deletePlanned
      );
      save();
    }
  });

  $("#activeWorkout")?.addEventListener("change", e => {
    const checkbox = e.target.closest("[data-workout-check]");
    if (!checkbox) return;

    const session = data.workoutSessions.find(
      x => x.id === activeWorkoutId && !x.completed
    );

    if (!session) return;

    const exercise = session.exercises[Number(checkbox.dataset.workoutCheck)];

    if (!exercise) return;

    exercise.done = checkbox.checked;

    session.completedCount = session.exercises.filter(
      x => x.done
    ).length;

    if (save()) renderActiveWorkout();
  });

  $("#activeWorkout")?.addEventListener("click", e => {
    if (e.target.closest("#finishWorkoutButton")) {
      finishWorkout();
    }
  });

  $("#workoutHistory")?.addEventListener("click", e => {
    const del = e.target.closest("[data-delete-workout]");
    if (!del || !confirm("Eliminare questa sessione dallo storico?")) return;

    data.workoutSessions = data.workoutSessions.filter(
      x => x.id !== del.dataset.deleteWorkout
    );

    save();
  });

  $("#exerciseDraftList")?.addEventListener("click", e => {
    const del = e.target.closest("[data-remove-draft]");
    if (!del) return;

    exerciseDraft.splice(Number(del.dataset.removeDraft), 1);
    renderExerciseDraft();
  });

  renderExerciseDraft();
  renderActiveWorkout();

  // ==========================================
  // INITIALIZATION
  // ==========================================

  $("#exportButton").addEventListener("click", exportBackup);

  setupImport();

  $("#intensityRange").addEventListener("input", e => {
    $("#intensityValue").textContent = e.target.value + "/10";
  });

  $("#profileButton").addEventListener("click", () => {
    showPage("profile");
  });

  $$('input[type="date"]').forEach(x => {
    x.value = dateToday();
  });

  fillProfile();
  renderAll();

  if (loadWarning) {
    toast("Dati non leggibili: importa un backup per recuperarli.");
  }

  // ==========================================
  // PR1ME ACCOUNT + CLOUD SYNC (SUPABASE)
  // ==========================================

  let cloudClient = null;
  let cloudUser = null;
  let cloudSyncTimer = null;
  let cloudSyncBusy = false;

  function accountStatus(message, isError = false) {
    const el = $("#accountStatus");
    if (!el) return;
    el.textContent = message;
    el.dataset.state = isError ? "error" : "normal";
  }

  function updateAccountPanel() {
    const loggedOut = $("#accountLoggedOut");
    const loggedIn = $("#accountLoggedIn");
    const name = $("#accountUsername");
    if (!loggedOut || !loggedIn) return;

    const connected = Boolean(cloudUser);
    loggedOut.hidden = connected;
    loggedIn.hidden = !connected;
    if (name && connected) {
      name.textContent = cloudUser.user_metadata?.username || "Account PR1ME";
    }
    if (connected) accountStatus("Account connesso. Sincronizzazione cloud attiva.");
  }

  function hasLocalRecords(value) {
    return ["trainings", "matches", "recovery", "goals", "programs", "plannedSessions", "workoutSessions"]
      .some(key => Array.isArray(value[key]) && value[key].length > 0) ||
      Boolean(value.profile && Object.values(value.profile).some(v => String(v ?? "").trim()));
  }

  function mergeCloudAndLocal(remote, local) {
    const merged = {
      ...remote,
      ...local,
      profile: {
        ...(remote.profile || {}),
        ...(local.profile || {})
      }
    };

    [
      "trainings",
      "matches",
      "recovery",
      "goals",
      "programs",
      "plannedSessions",
      "workoutSessions"
    ].forEach(key => {
      const map = new Map();

      [...(remote[key] || []), ...(local[key] || [])].forEach((item, index) => {
        const identity = item.id != null
          ? String(item.id)
          : `${key}:${JSON.stringify(item)}:${index}`;

        map.set(identity, item);
      });

      merged[key] = [...map.values()];
    });

    return normalizeData(merged);
  }

  async function pushCloudData(showMessage = false) {
    if (!cloudClient || !cloudUser || loadWarning || cloudSyncBusy) return;

    cloudSyncBusy = true;

    try {
      const { error } = await cloudClient
        .from("athlete_records")
        .upsert({
          user_id: cloudUser.id,
          category: "app_state",
          record_id: "main",
          payload: data
        }, {
          onConflict: "user_id,category,record_id"
        });

      if (error) throw error;

      if (showMessage) {
        accountStatus("Dati sincronizzati con il cloud.");
      }

    } catch (error) {
      console.error("PR1ME cloud sync:", error);

      accountStatus(
        "Sincronizzazione non riuscita. I dati restano salvati su questo dispositivo.",
        true
      );

    } finally {
      cloudSyncBusy = false;
    }
  }

  function queueCloudSync() {
    if (!cloudUser || !cloudClient) return;

    clearTimeout(cloudSyncTimer);

    cloudSyncTimer = setTimeout(() => {
      pushCloudData(false);
    }, 900);
  }

  async function syncAfterLogin() {
    if (!cloudClient || !cloudUser) return;

    if (loadWarning) {
      accountStatus(
        "Prima importa il tuo backup: i dati locali non sono stati caricati.",
        true
      );
      return;
    }

    accountStatus("Controllo dei dati online…");

    try {
      const { data: row, error } = await cloudClient
        .from("athlete_records")
        .select("payload")
        .eq("category", "app_state")
        .eq("record_id", "main")
        .maybeSingle();

      if (error) throw error;

      if (row?.payload) {
        const remote = normalizeData(row.payload);

        data = hasLocalRecords(data)
          ? mergeCloudAndLocal(remote, data)
          : remote;

        localStorage.setItem(KEY, JSON.stringify(data));
        lastSavedSnapshot = JSON.stringify(data);

        renderAll();
      }

      await pushCloudData(false);

      accountStatus("Account connesso · dati sincronizzati.");

    } catch (error) {
      console.error("PR1ME initial sync:", error);

      accountStatus(
        "Account connesso, ma la sincronizzazione ha avuto un problema. I dati locali sono al sicuro.",
        true
      );
    }
  }

  async function handleAccountAction(action) {
    if (!cloudClient) {
      accountStatus(
        "Configura prima URL e chiave pubblicabile di Supabase nel file supabase-config.js.",
        true
      );
      return;
    }

    const usernameInput = $("#accountUsernameInput");
    const passwordInput = $("#accountPasswordInput");

    const username = usernameInput?.value.trim();
    const password = passwordInput?.value || "";

    if (!username || !/^[a-z0-9._-]{3,20}$/i.test(username)) {
      accountStatus(
        "Username: 3–20 caratteri, solo lettere, numeri, punto, _ o -.",
        true
      );
      return;
    }

    if (password.length < 10 || password.length > 128) {
      accountStatus(
        "La password deve contenere almeno 10 caratteri.",
        true
      );
      return;
    }

    const buttons = $$("#accountLoggedOut button");
    buttons.forEach(button => button.disabled = true);

    accountStatus(
      action === "register"
        ? "Creo il tuo account…"
        : "Accesso in corso…"
    );

    try {
      const { data: result, error } =
        await cloudClient.functions.invoke("dynamic-function", {
          body: { action, username, password }
        });

      if (error) throw error;
      if (result?.error) throw new Error(result.error);

      if (
        result?.session?.access_token &&
        result?.session?.refresh_token
      ) {
        const { error: sessionError } =
          await cloudClient.auth.setSession({
            access_token: result.session.access_token,
            refresh_token: result.session.refresh_token
          });

        if (sessionError) throw sessionError;

        passwordInput.value = "";

        accountStatus("Accesso riuscito. Sincronizzo i tuoi dati…");

        const { data: sessionData } =
          await cloudClient.auth.getSession();

        cloudUser = sessionData.session?.user || null;

        updateAccountPanel();

        await syncAfterLogin();

      } else if (action === "register" && result?.ok) {
        accountStatus(
          "Account creato. Ora accedi con username e password."
        );

        passwordInput.value = "";

      } else {
        throw new Error("Risposta del server non valida.");
      }

    } catch (error) {
      console.error("PR1ME account:", error);

      accountStatus(
        error.message || "Operazione non riuscita. Riprova.",
        true
      );

    } finally {
      buttons.forEach(button => button.disabled = false);
    }
  }

  function setupCloudAccount() {
    const config = window.PR1ME_SUPABASE_CONFIG;

    if (
      !config ||
      !config.url ||
      !config.anonKey ||
      config.url.includes("INSERISCI") ||
      config.anonKey.includes("INSERISCI")
    ) {
      accountStatus(
        "Manca la configurazione Supabase. Apri assets/js/supabase-config.js.",
        true
      );
      return;
    }

    if (!window.supabase?.createClient) {
      accountStatus(
        "Libreria Supabase non caricata. Controlla la connessione internet.",
        true
      );
      return;
    }

    cloudClient = window.supabase.createClient(
      config.url,
      config.anonKey,
      {
        auth: {
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: true
        }
      }
    );

    $("#registerAccountButton")?.addEventListener("click", () => {
      handleAccountAction("register");
    });

    $("#loginAccountButton")?.addEventListener("click", () => {
      handleAccountAction("login");
    });

    $("#logoutAccountButton")?.addEventListener("click", async () => {
      const { error } = await cloudClient.auth.signOut();

      if (error) {
        accountStatus("Uscita non riuscita. Riprova.", true);
        return;
      }

      cloudUser = null;
      updateAccountPanel();

      accountStatus(
        "Sei uscito. I dati restano disponibili su questo dispositivo."
      );
    });

    cloudClient.auth.onAuthStateChange((_event, session) => {
      cloudUser = session?.user || null;
      updateAccountPanel();
    });

    cloudClient.auth.getSession().then(async ({ data: sessionData, error }) => {
      if (error) {
        accountStatus(
          "Non riesco a verificare la sessione. Accedi di nuovo.",
          true
        );
        return;
      }

      cloudUser = sessionData.session?.user || null;

      updateAccountPanel();

      if (cloudUser) {
        await syncAfterLogin();
      }
    });
  }

  setupCloudAccount();

})();




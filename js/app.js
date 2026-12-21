const YEAR = 2027;
const MONTHS = [
  "Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio",
  "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"
];

const SUPABASE_URL = "https://vfthldsacbbnqghzfpse.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_CwYxJxCT3gJor9t9DXmjdA_MgAQ5aRK";
const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

let activities = {};
let currentMonthIndex = 0;

const loginView = document.getElementById("login-view");
const appView = document.getElementById("app-view");
const monthsView = document.getElementById("months-view");
const calendarView = document.getElementById("calendar-view");
const monthsGrid = document.getElementById("months-grid");
const calendarGrid = document.getElementById("calendar-grid");
const dayModal = document.getElementById("day-modal");


document.getElementById("login-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  
  const email = document.getElementById("username").value.trim();
  const password = document.getElementById("password").value;
  const errEl = document.getElementById("login-error");
  errEl.textContent = "";

  const {data, error} = await sb.auth.signInWithPassword({ email, password });

  if (error) {
    errEl.textContent = "Correo o contraseña incorrectos.";
    return;
  }
  await showApp(data.user);
});

document.getElementById("logout-btn").addEventListener("click", async () => {
  await sb.auth.signOut();
  activities = {};
  appView.classList.add("hidden");
  loginView.classList.remove("hidden");
});

async function showApp(user) {
  loginView.classList.add("hidden");
  appView.classList.remove("hidden");
  document.getElementById("user-greeting").textContent = user.email;
  await loadActivitiesFromDB();
  renderMonths();
}

async function loadActivitiesFromDB() {
  const { data, error } = await sb
    .from("actividades")
    .select("*")
    .gte("fecha", `${YEAR}-01-01`)
    .lte("fecha", `${YEAR}-12-31`)
    .order("hora_inicio", {ascending: true});

  if (error) {
    console.error("Error cargando actividades:", error);
    return;
  }

  activities = {};
  data.forEach((row) => {
    const key = row.fecha;
    if (!activities[key]) activities[key] = [];
    activities[key].push({
      id: row.id,
      title: row.titulo,
      start: row.hora_inicio.slice(0, 5),
      end: row.hora_fin.slice(0, 5),
      notes: row.notas || ""
    });
  });

}

function renderMonths() {
  monthsGrid.innerHTML = "";
  MONTHS.forEach((name, idx) => {
    const count = countEventsInMonth(idx);
    const card = document.createElement("div");
    card.className = "month-card";
    card.innerHTML = `<h4>${name} ${YEAR}</h4><span>${count} actividad(es)</span>`;
    card.addEventListener("click", () => openMonth(idx));
    monthsGrid.appendChild(card);
  });
}

function countEventsInMonth(monthIdx) {
  const prefix = `${YEAR}-${String(monthIdx + 1).padStart(2, "0")}-`;
  return Object.keys(activities)
    .filter((k) => k.startsWith(prefix))
    .reduce((sum, k) => sum + activities[k].length, 0);
}


function openMonth(monthIdx) {
  currentMonthIndex = monthIdx;
  monthsView.classList.add("hidden");
  calendarView.classList.remove("hidden");
  document.getElementById("current-month-title").textContent = `${MONTHS[monthIdx]} ${YEAR}`;
  renderCalendar(monthIdx);
}

document.getElementById("back-to-months").addEventListener("click", () => {
  calendarView.classList.add("hidden");
  monthsView.classList.remove("hidden");
  renderMonths();
});

const homeLogo = document.getElementById("home-logo");
if (homeLogo) {
  homeLogo.addEventListener("click", () => {
    calendarView.classList.add("hidden");
    monthsView.classList.remove("hidden");
    renderMonths();
  })
}

function renderCalendar(monthIdx) {
  calendarGrid.innerHTML = "";
  const firstDay = new Date(YEAR, monthIdx, 1).getDay(); 
  const offset = firstDay; 
  const daysInMonth = new Date(YEAR, monthIdx + 1, 0).getDate();

  for (let i = 0; i < offset; i++) {
    const empty = document.createElement("div");
    empty.className = "day-cell empty";
    calendarGrid.appendChild(empty);
  }

  for (let day = 1; day <= daysInMonth; day++) {
    const dateObj = new Date(YEAR, monthIdx, day);
    const isSabbath = dateObj.getDay() === 6;
    const dateKey = `${YEAR}-${String(monthIdx + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    const dayEvents = activities[dateKey] || [];

    const cell = document.createElement("div");
    cell.className = `day-cell ${isSabbath ? "sabbath" : ""}`;
    cell.innerHTML = `<span class="day-num">${day}</span>`;

    dayEvents.forEach((ev) => {
      const pill = document.createElement("div");
      const isMaranata = ev.title.toLowerCase().includes("maranata") || ev.title.toLowerCase().includes("culto joven");
      pill.className = `event-pill ${isMaranata ? "maranata" : ""}`;
      pill.textContent = `${ev.start} ${ev.title}`;
      cell.appendChild(pill);
    });

    cell.addEventListener("click", () => openDayModal(dateKey, day, isSabbath));
    calendarGrid.appendChild(cell);
  }
}

// Botón rápido 
document.getElementById("fill-sabbaths-btn").addEventListener("click", async () => {
  const daysInMonth = new Date(YEAR, currentMonthIndex + 1, 0).getDate();
  for (let day = 1; day <= daysInMonth; day++) {
    const d = new Date(YEAR, currentMonthIndex, day);
    if (d.getDay() === 6) {
      const key = `${YEAR}-${String(currentMonthIndex + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
      activities[key] = activities[key] || [];
      const exists = activities[key].some((e) => e.title.toLowerCase().includes("maranata"));
      if (!exists) {
        activities[key].push({
          fecha: key,
          titulo: "Culto Joven: Maranata Adoración",
          hora_inicio: "18:00",
          hora_fin: "19:00",
          notas: "Programa semanal Tema JA 2027"
        });
      }
    }
  }
  
  if (nuevas.length === 0) return;

  const {error} = await sb.from("actividades").insert(nuevas);
  if (error) {
    console.error("Error insertando sábados:", error);
    return
  }

  await loadActivitiesFromDB();
  renderCalendar(currentMonthIndex);
});


// --- MODAL DE DÍA (VER / AGREGAR / EDITAR) ---
const dayListView = document.getElementById("day-list-view");
const activityForm = document.getElementById("activity-form");
const formModeTitle = document.getElementById("form-mode-title");
const saveActivityBtn = document.getElementById("save-activity-btn");
const editingIdInput = document.getElementById("editing-activity-id");
let currentIsSabbath = false;

function showListView() {
  activityForm.classList.add("hidden");
  dayListView.classList.remove("hidden");
  editingIdInput.value = "";
}

function showFormView(ev = null) {
  dayListView.classList.add("hidden");
  activityForm.classList.remove("hidden");

  const quickBtn = document.getElementById("quick-maranata-btn");

  if (ev) {
    // Modo edición (lápiz)
    formModeTitle.textContent = "Editar actividad";
    saveActivityBtn.textContent = "Guardar cambios";
    editingIdInput.value = ev.id;
    document.getElementById("act-title").value = ev.title;
    document.getElementById("act-start").value = ev.start;
    document.getElementById("act-end").value = ev.end;
    document.getElementById("act-notes").value = ev.notes || "";
    quickBtn.classList.add("hidden");
  } else {
    // Modo nueva actividad (+)
    formModeTitle.textContent = "Nueva actividad";
    saveActivityBtn.textContent = "Guardar actividad";
    editingIdInput.value = "";
    activityForm.reset();
    document.getElementById("act-start").value = "18:00";
    document.getElementById("act-end").value = "19:00";
    quickBtn.classList.toggle("hidden", !currentIsSabbath);
  }
}

function openDayModal(dateKey, day, isSabbath) {
  currentIsSabbath = isSabbath;
  document.getElementById("selected-date-key").value = dateKey;
  document.getElementById("modal-date-title").textContent =
    `${day} de ${MONTHS[currentMonthIndex]} de ${YEAR}${isSabbath ? " (Sábado)" : ""}`;

  renderDayActivities(dateKey);
  showListView();
  dayModal.classList.remove("hidden");
}

function renderDayActivities(dateKey) {
  const list = document.getElementById("activities-list");
  const dayEvents = activities[dateKey] || [];
  list.innerHTML = dayEvents.length
    ? ""
    : `<li class="subtitle" style="margin-bottom:0.5rem;">Sin actividades registradas para este día.</li>`;

  dayEvents.forEach((ev) => {
    const li = document.createElement("li");
    li.className = "activity-item";
    li.innerHTML = `
      <div class="activity-info">
        <strong>${ev.title}</strong>
        <small>${ev.start} - ${ev.end}${ev.notes ? " · " + ev.notes : ""}</small>
      </div>
      <div class="activity-actions">
        <button type="button" class="btn-edit" title="Editar">✏️</button>
        <button type="button" class="btn-delete" title="Eliminar">🗑️</button>
      </div>
    `;

    li.querySelector(".btn-edit").addEventListener("click", () => {
      showFormView(ev);
    });

    li.querySelector(".btn-delete").addEventListener("click", async () => {
      const { error } = await sb.from("actividades").delete().eq("id", ev.id);
      if (error) {
        console.error("Error eliminando:", error);
        return;
      }
      await loadActivitiesFromDB();
      renderCalendar(currentMonthIndex);
      renderDayActivities(dateKey);
    });

    list.appendChild(li);
  });
}

document.getElementById("open-add-form-btn").addEventListener("click", () => showFormView(null));
document.getElementById("cancel-form-btn").addEventListener("click", showListView);

document.getElementById("quick-maranata-btn").addEventListener("click", () => {
  document.getElementById("act-title").value = "Culto Joven: Maranata Adoración";
  document.getElementById("act-start").value = "18:00";
  document.getElementById("act-end").value = "19:00";
  document.getElementById("act-notes").value = "Programa semanal Tema JA 2027";
});

activityForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const key = document.getElementById("selected-date-key").value;
  const editingId = editingIdInput.value;

  const payload = {
    fecha: key,
    titulo: document.getElementById("act-title").value.trim(),
    hora_inicio: document.getElementById("act-start").value,
    hora_fin: document.getElementById("act-end").value,
    notas: document.getElementById("act-notes").value.trim()
  };

  let error;
  if (editingId) {
    ({ error } = await sb.from("actividades").update(payload).eq("id", editingId));
  } else {
    ({ error } = await sb.from("actividades").insert(payload));
  }

  if (error) {
    console.error("Error guardando:", error);
    return;
  }

  await loadActivitiesFromDB();
  renderCalendar(currentMonthIndex);
  renderDayActivities(key);
  showListView();
});

document.getElementById("close-modal").addEventListener("click", () => {
  dayModal.classList.add("hidden");
});

dayModal.addEventListener("click", (e) => {
  if (e.target === dayModal) dayModal.classList.add("hidden");
});

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !dayModal.classList.contains("hidden")) {
    dayModal.classList.add("hidden");
  }
});

(async () => {
  const {data: {session}} = await sb.auth.getSession();
  if (session?.user) {
    await showApp(session.user)
  }
})();

// Escuchar cambios en tiempo real de otros usuarios de la directiva
sb.channel("cambios-actividades")
  .on(
    "postgres_changes",
    { event: "*", schema: "public", table: "actividades" },
    async () => {
      if (!appView.classList.contains("hidden")) {
        await loadActivitiesFromDB();
        if (!calendarView.classList.contains("hidden")) {
          renderCalendar(currentMonthIndex);
        } else {
          renderMonths();
        }
      }
    }
  )
  .subscribe();
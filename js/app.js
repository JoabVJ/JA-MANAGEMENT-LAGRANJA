const YEAR = 2027;
const MONTHS = [
  "Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio",
  "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"
];

// Credenciales demo (en producción, reemplaza esto por un fetch a login.php)
const DEMO_USERS = {
  benja: "lagranja2027",
  sheila: "sheila123",
  joab: "123"
};

const STORAGE_KEY = "mj_lagranja_actividades_2027";
let activities = JSON.parse(localStorage.getItem(STORAGE_KEY)) || {};
let currentMonthIndex = 0;

// Elementos del DOM
const loginView = document.getElementById("login-view");
const appView = document.getElementById("app-view");
const monthsView = document.getElementById("months-view");
const calendarView = document.getElementById("calendar-view");
const monthsGrid = document.getElementById("months-grid");
const calendarGrid = document.getElementById("calendar-grid");
const dayModal = document.getElementById("day-modal");

// --- AUTENTICACIÓN ---
document.getElementById("login-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const user = document.getElementById("username").value.trim().toLowerCase();
  const pass = document.getElementById("password").value;

  if (DEMO_USERS[user] && DEMO_USERS[user] === pass) {
    sessionStorage.setItem("mj_user", user);
    showApp(user);
  } else {
    document.getElementById("login-error").textContent = "Usuario o contraseña incorrectos.";
  }
});

document.getElementById("logout-btn").addEventListener("click", () => {
  sessionStorage.removeItem("mj_user");
  appView.classList.add("hidden");
  loginView.classList.remove("hidden");
});

function showApp(user) {
  loginView.classList.add("hidden");
  appView.classList.remove("hidden");
  document.getElementById("user-greeting").textContent = `Hola, ${user}`;
  renderMonths();
}

// --- MESES ---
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

// --- CALENDARIO ---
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

// Botón rápido para llenar todos los sábados del mes con Maranata Adoración
document.getElementById("fill-sabbaths-btn").addEventListener("click", () => {
  const daysInMonth = new Date(YEAR, currentMonthIndex + 1, 0).getDate();
  for (let day = 1; day <= daysInMonth; day++) {
    const d = new Date(YEAR, currentMonthIndex, day);
    if (d.getDay() === 6) {
      const key = `${YEAR}-${String(currentMonthIndex + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
      activities[key] = activities[key] || [];
      const exists = activities[key].some((e) => e.title.toLowerCase().includes("maranata"));
      if (!exists) {
        activities[key].push({
          title: "Culto Joven: Maranata Adoración",
          start: "18:00",
          end: "19:00",
          notes: "Programa semanal Tema JA 2027"
        });
      }
    }
  }
  saveAndRefresh();
});

// --- MODAL DE DÍA ---
function openDayModal(dateKey, day, isSabbath) {
  document.getElementById("selected-date-key").value = dateKey;
  document.getElementById("modal-date-title").textContent =
    `${day} de ${MONTHS[currentMonthIndex]} de ${YEAR}${isSabbath ? " (Sábado)" : ""}`;

  const quickBtn = document.getElementById("quick-maranata-btn");
  quickBtn.classList.toggle("hidden", !isSabbath);

  renderDayActivities(dateKey);
  dayModal.classList.remove("hidden");
}

function renderDayActivities(dateKey) {
  const list = document.getElementById("activities-list");
  const dayEvents = activities[dateKey] || [];
  list.innerHTML = dayEvents.length
    ? ""
    : `<li class="subtitle">Sin actividades registradas para este día.</li>`;

  dayEvents.forEach((ev, idx) => {
    const li = document.createElement("li");
    li.className = "activity-item";
    li.innerHTML = `
      <div>
        <strong>${ev.title}</strong>
        <small>${ev.start} - ${ev.end} ${ev.notes ? "· " + ev.notes : ""}</small>
      </div>
      <button class="btn-delete" data-idx="${idx}">Eliminar</button>
    `;
    li.querySelector(".btn-delete").addEventListener("click", () => {
      activities[dateKey].splice(idx, 1);
      saveAndRefresh();
      renderDayActivities(dateKey);
    });
    list.appendChild(li);
  });
}

document.getElementById("quick-maranata-btn").addEventListener("click", () => {
  document.getElementById("act-title").value = "Culto Joven: Maranata Adoración";
  document.getElementById("act-start").value = "18:00";
  document.getElementById("act-end").value = "19:00";
  document.getElementById("act-notes").value = "Programa semanal Tema JA 2027";
});

document.getElementById("activity-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const key = document.getElementById("selected-date-key").value;
  activities[key] = activities[key] || [];
  activities[key].push({
    title: document.getElementById("act-title").value.trim(),
    start: document.getElementById("act-start").value,
    end: document.getElementById("act-end").value,
    notes: document.getElementById("act-notes").value.trim()
  });
  e.target.reset();
  document.getElementById("act-start").value = "18:00";
  document.getElementById("act-end").value = "19:00";
  saveAndRefresh();
  renderDayActivities(key);
});

document.getElementById("close-modal").addEventListener("click", () => {
  dayModal.classList.add("hidden");
});

function saveAndRefresh() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(activities));
  renderCalendar(currentMonthIndex);
}

// Mantener sesión si recarga la página
const savedUser = sessionStorage.getItem("mj_user");
if (savedUser) showApp(savedUser);

// Cerrar al hacer clic fuera del cuadro del modal
dayModal.addEventListener("click", (e) => {
  if (e.target === dayModal) {
    dayModal.classList.add("hidden");
  }
});

// Cerrar con la tecla Escape
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !dayModal.classList.contains("hidden")) {
    dayModal.classList.add("hidden");
  }
});
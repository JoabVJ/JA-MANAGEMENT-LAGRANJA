const YEAR = 2027;
const MONTHS = [
  "Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio",
  "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"
];

const SUPABASE_URL = "https://vfthldsacbbnqghzfpse.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_CwYxJxCT3gJor9t9DXmjdA_MgAQ5aRK";
const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

let activities = {};
let programs = {};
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
      notes: row.notas || "",
      color: row.color || "#3b82f6"
    });
  });

  // Cargar también los programas de culto del año
  const { data: progData, error: progError } = await sb
    .from("programas_culto")
    .select("fecha, items")
    .gte("fecha", `${YEAR}-01-01`)
    .lte("fecha", `${YEAR}-12-31`);

  if (progError) {
    console.error("Error cargando programas:", progError);
    return;
  }

  programs = {};
  (progData || []).forEach((row) => {
    programs[row.fecha] = row.items || [];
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

    // Revisar si el día tiene programa con encargado y si está todo confirmado
    const progItems = programs[dateKey];
    if (Array.isArray(progItems) && progItems.length > 0) {
      const encargadoItem = progItems.find((i) =>
        i.seccion.toLowerCase().includes("encargado")
      );
      const tieneEncargado =
        encargadoItem &&
        ((encargadoItem.valor || "").trim() !== "" || encargadoItem.confirmado);

      const todosConfirmados = progItems.every((i) => i.confirmado === true);
      const todosAvisados = progItems.every((i) => i.fijo || i.avisado === true);

      if (tieneEncargado && !todosConfirmados) {
        cell.classList.add("program-pending");    // 🔴 
      } else if (tieneEncargado && todosConfirmados && !todosAvisados) {
        cell.classList.add("program-notifying");  // 🟡 
      } else if (tieneEncargado && todosConfirmados && todosAvisados) {
        cell.classList.add("program-complete");   // 🟢 uu
      }
    }
    
    cell.innerHTML = `<span class="day-num">${day}</span>`;

    dayEvents.forEach((ev) => {
      const pill = document.createElement("div");
      const isMaranata = ev.title.toLowerCase().includes("maranata") || ev.title.toLowerCase().includes("culto joven");
      pill.className = `event-pill ${isMaranata ? "maranata" : ""}`;
      pill.textContent = `${ev.start} ${ev.title}`;
      if (ev.color) {
        pill.style.backgroundColor = ev.color;
        pill.style.color = "#ffffff";
      }
      cell.appendChild(pill);
    });

    cell.addEventListener("click", () => openDayModal(dateKey, day, isSabbath));
    calendarGrid.appendChild(cell);
  }
}

const prevMonthBtn = document.getElementById("prev-month-btn");
const nextMonthBtn = document.getElementById("next-month-btn");

function updateMonthNavButtons() {
  prevMonthBtn.disabled = currentMonthIndex === 0;  // Enero
  nextMonthBtn.disabled = currentMonthIndex === 11; // Diciembre
}

function openMonth(monthIdx) {
  currentMonthIndex = monthIdx;
  monthsView.classList.add("hidden");
  calendarView.classList.remove("hidden");
  document.getElementById("current-month-title").textContent = `${MONTHS[monthIdx]} ${YEAR}`;
  updateMonthNavButtons();
  renderCalendar(monthIdx);
}

prevMonthBtn.addEventListener("click", () => {
  if (currentMonthIndex > 0) {
    openMonth(currentMonthIndex - 1);
  }
});

nextMonthBtn.addEventListener("click", () => {
  if (currentMonthIndex < 11) {
    openMonth(currentMonthIndex + 1);
  }
});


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

    //LAPIZ
    formModeTitle.textContent = "Editar actividad";
    saveActivityBtn.textContent = "Guardar cambios";
    editingIdInput.value = ev.id;
    document.getElementById("act-title").value = ev.title;
    document.getElementById("act-start").value = ev.start;
    document.getElementById("act-end").value = ev.end;
    document.getElementById("act-notes").value = ev.notes || "";
    quickBtn.classList.add("hidden");

    document.getElementById("act-color").value = ev.color || "#3b82f6";

  } else {

    // +
    formModeTitle.textContent = "Nueva actividad";
    saveActivityBtn.textContent = "Guardar actividad";
    editingIdInput.value = "";
    activityForm.reset();
    document.getElementById("act-start").value = "18:00";
    document.getElementById("act-end").value = "19:00";
    quickBtn.classList.toggle("hidden", !currentIsSabbath);

    document.getElementById("act-color").value = currentIsSabbath ? "#d97706" : "#3b82f6";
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
    li.style.borderLeft = `4px solid ${ev.color || "#aa00f9"}`;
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

document.querySelectorAll(".color-dot").forEach((dot) => {
  dot.addEventListener("click", () => {
    document.getElementById("act-color").value = dot.dataset.color;
  });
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
    notas: document.getElementById("act-notes").value.trim(),
    color: document.getElementById("act-color").value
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

// CULTO JOVEN 
const DEFAULT_PROGRAM_TEMPLATE = [
  { emoji: "🧑‍💼", seccion: "Encargado/a Culto JA", placeholder: "Vacío", valor: "", confirmado: false, avisado: false},
  { emoji: "👣", seccion: "Entrada", placeholder: "Todos", valor: "", confirmado: true, avisado: true, fijo: true},
  { emoji: "🤚", seccion: "Ideales JA", placeholder: "Encargado/a de Culto", valor: "", confirmado: true, avisado: true, fijo: true},
  { emoji: "👋🏻", seccion: "Bienvenida/Presentadores", placeholder: "Vacío", valor: "", confirmado: false, avisado: false},
  { emoji: "🫂", seccion: "Dinámica de Bienvenida", placeholder: "Ej: Abrazo, saludo al hermano...", valor: "", confirmado: false, avisado: false},
  { emoji: "🎶", seccion: "Canto Lema", placeholder: "Somos la Iglesia ~ Tema JA 2027", valor: "", confirmado: true, avisado: true, fijo: true},
  { emoji: "🙏🏻", seccion: "Meditación y Oración", placeholder: "Pregúntale a Predicador/a", valor: "", confirmado: false, avisado: false},
  { emoji: "🧩", seccion: "Dinámica", placeholder: "Vacío", valor: "", confirmado: false, avisado: false},
  { emoji: "🛐", seccion: "Momento de Oración", placeholder: "Vacío", valor: "", confirmado: false, avisado: false},
  { emoji: "🙌", seccion: "Testimonio", placeholder: "Vacío", valor: "", confirmado: false, avisado: false},
  { emoji: "🤝🏻", seccion: "Diezmos y Ofrendas", placeholder: "Himno (77) 'Sea Exaltado'", valor: "", confirmado: true, avisado: true, fijo: true},
  { emoji: "🎤", seccion: "Ofrenda Musical", placeholder: "Vacío", valor: "", confirmado: false, avisado: false},
  { emoji: "📖", seccion: "Tema Central", placeholder: "Vacío", valor: "", confirmado: false, avisado: false},
  { emoji: "🎼", seccion: "Canto Final", placeholder: "Pregúntale a Predicador/a", valor: "", confirmado: false},
  { emoji: "🙏🏻", seccion: "Oración Final", placeholder: "Predicador/a", valor: "", confirmado: true, avisado: true, fijo: true},
  { emoji: "🫂", seccion: "Dinámica de Despedida", placeholder: "Feliz Semana a su hermano", valor: "", confirmado: true, avisado: true, fijo: true}
];

const programModal = document.getElementById("program-modal");
const programTitle = document.getElementById("program-title");
const programItemsList = document.getElementById("program-items-list");
const openProgramBtn = document.getElementById("open-program-btn");
const closeProgramModalBtn = document.getElementById("close-program-modal");
const copyProgramBtn = document.getElementById("copy-program-btn");
const resetProgramBtn = document.getElementById("reset-program-btn");

let currentProgramDate = null;
let currentProgramItems = [];

async function openProgramModal(dateKey) {
  currentProgramDate = dateKey;
  const [, month, day] = dateKey.split("-");
  programTitle.textContent = `⛪ Culto Joven ${day}/${month}`;

  // Buscar programa existente en Supabase
  const { data, error } = await sb
    .from("programas_culto")
    .select("items")
    .eq("fecha", dateKey)
    .maybeSingle();

  if (error) {
    console.error("Error cargando programa:", error);
  }

  if (data && Array.isArray(data.items) && data.items.length > 0) {
    // Toma la plantilla actual del JS y conserva valor, confirmado y avisado
    currentProgramItems = DEFAULT_PROGRAM_TEMPLATE.map((tpl) => {
      const saved = data.items.find((item) => item.seccion === tpl.seccion);
      return saved
        ? {
            ...tpl,
            valor: saved.valor,
            confirmado: saved.confirmado,
            avisado: Boolean(saved.avisado)
          }
        : { ...tpl };
    });
  } else {
    currentProgramItems = DEFAULT_PROGRAM_TEMPLATE.map((item) => ({ ...item }));
  }

  renderProgramItems();
  programModal.classList.remove("hidden");
}

async function saveProgramToDB() {
  if (!currentProgramDate) return;
  const { error } = await sb
    .from("programas_culto")
    .upsert(
      {
        fecha: currentProgramDate,
        items: currentProgramItems,
        updated_at: new Date().toISOString()
      },
      { onConflict: "fecha" }
    );

  if (error) {
    console.error("Error guardando programa:", error);
  }
  programs[currentProgramDate] = currentProgramItems.map((i) => ({ ...i }));

  if (!calendarView.classList.contains("hidden")) {
    renderCalendar(currentMonthIndex);
  }
}

function renderProgramItems() {
  programItemsList.innerHTML = "";

  currentProgramItems.forEach((item, index) => {
    const row = document.createElement("div");
    row.className = `program-row ${item.confirmado ? "confirmed" : ""}`;

    const isNotified = Boolean(item.avisado);

    row.innerHTML = `
      <div class="program-row-top">
        <span class="program-label">${item.emoji} ${item.seccion}</span>
      </div>
      <div class="program-row-input-group">
        <input
          type="text"
          class="program-input"
          placeholder="${item.placeholder || ""}"
          value="${(item.valor || "").replace(/"/g, "&quot;")}"
          ${item.confirmado ? "disabled" : ""}
        />
        ${
          item.confirmado
            ? `${
                item.fijo
                  ? ""
                  : `<button type="button" class="btn-program-bell ${isNotified ? "notified" : ""}" title="${isNotified ? "Avisado (clic para desmarcar)" : "Marcar como avisado"}">🔔</button>`
              }
               <button type="button" class="btn-program-edit" title="Editar">✏️</button>`
            : `<button type="button" class="btn-program-check" title="Confirmar">✅</button>`
        }
      </div>
    `;

    const input = row.querySelector(".program-input");

    if (item.confirmado) {
      // 🔔 Campanita: solo existe si NO es una fila fija
      const bellBtn = row.querySelector(".btn-program-bell");
      if (bellBtn) {
        bellBtn.addEventListener("click", async () => {
          currentProgramItems[index].avisado = !currentProgramItems[index].avisado;
          renderProgramItems();
          await saveProgramToDB();
        });
      }

      // ✏️ Lápiz: desbloquea para editar (y quita el "avisado" si no es fija)
      row.querySelector(".btn-program-edit").addEventListener("click", async () => {
        currentProgramItems[index].confirmado = false;
        currentProgramItems[index].avisado = false;
        renderProgramItems();
        await saveProgramToDB();
      });
    } else {
      const confirmBtn = row.querySelector(".btn-program-check");

      const toggleConfirmBtn = () => {
        confirmBtn.disabled = input.value.trim() === "";
      };

      toggleConfirmBtn();
      input.addEventListener("input", toggleConfirmBtn);

      const confirmar = async () => {
        const val = input.value.trim();
        if (!val) return;
        currentProgramItems[index].valor = val;
        currentProgramItems[index].confirmado = true;
        currentProgramItems[index].avisado = false;
        renderProgramItems();
        await saveProgramToDB();
      };

      confirmBtn.addEventListener("click", confirmar);
      input.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          confirmar();
        }
      });
    }

    programItemsList.appendChild(row);
  });
}

// Botón ⛪ dentro del modal del día
if (openProgramBtn) {
  openProgramBtn.addEventListener("click", () => {
    const dateKey = document.getElementById("selected-date-key").value;
    if (dateKey) openProgramModal(dateKey);
  });
}

// Botón para copiar el programa listo para WhatsApp
if (copyProgramBtn) {
  copyProgramBtn.addEventListener("click", async () => {
    const [, month, day] = currentProgramDate.split("-");
    const encabezado = `*====| CULTO JOVEN ${day}/${month} |====*\n\n`;
    const cuerpo = currentProgramItems
      .map((item) => {
        const val = item.valor || item.placeholder || "Por confirmar";
        if (item.seccion === "Encargado/a Culto JA") {
          return `_(${item.seccion}: ${val})_\n`;
        }
        return `${item.emoji} *${item.seccion}:*\n       ${val}\n`;
      })
      .join("\n");

    try {
      await navigator.clipboard.writeText(encabezado + cuerpo);
      const original = copyProgramBtn.textContent;
      copyProgramBtn.textContent = "✅ ¡Copiado!";
      setTimeout(() => (copyProgramBtn.textContent = original), 1800);
    } catch (err) {
      console.error("No se pudo copiar:", err);
    }
  });
}

// Botón 🔄
if (resetProgramBtn) {
  resetProgramBtn.addEventListener("click", async () => {
    if (!currentProgramDate) return;

    const confirmarReset = confirm(
      "¿Seguro que quieres reiniciar este Culto Joven?\nSe borrarán todas las partes escritas y se volverá a la plantilla predeterminada."
    );
    if (!confirmarReset) return;

    const { error } = await sb
      .from("programas_culto")
      .delete()
      .eq("fecha", currentProgramDate);

    if (error) {
      console.error("Error reiniciando programa:", error);
      return;
    }

    delete programs[currentProgramDate];
    if (!calendarView.classList.contains("hidden")) {
      renderCalendar(currentMonthIndex);
    }

    currentProgramItems = DEFAULT_PROGRAM_TEMPLATE.map((item) => ({ ...item }));
    renderProgramItems();
  });
}

// Cerrar modal de programa
if (closeProgramModalBtn) {
  closeProgramModalBtn.addEventListener("click", () => {
    programModal.classList.add("hidden");
  });
}
if (programModal) {
  programModal.addEventListener("click", (e) => {
    if (e.target === programModal) programModal.classList.add("hidden");
  });
}

// Tiempo real para programas_culto
sb.channel("cambios-programas")
  .on(
    "postgres_changes",
    { event: "*", schema: "public", table: "programas_culto" },
    async (payload) => {

      if (payload.eventType === "DELETE" && payload.old?.fecha) {
        delete programs[payload.old.fecha];
        if (!calendarView.classList.contains("hidden")) {
          renderCalendar(currentMonthIndex);
        }
        if (
          !programModal.classList.contains("hidden") &&
          payload.old.fecha === currentProgramDate
        ) {
          currentProgramItems = DEFAULT_PROGRAM_TEMPLATE.map((item) => ({ ...item }));
          renderProgramItems();
        }
        return;
      }

      if (payload.new && payload.new.fecha && Array.isArray(payload.new.items)) {
        programs[payload.new.fecha] = payload.new.items;
        if (!calendarView.classList.contains("hidden")) {
          renderCalendar(currentMonthIndex);
        }
        if (
          !programModal.classList.contains("hidden") &&
          payload.new.fecha === currentProgramDate
        ) {
          currentProgramItems = payload.new.items;
          renderProgramItems();
        }
      }
    }
  )
  .subscribe();
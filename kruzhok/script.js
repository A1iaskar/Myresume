const OPEN = 8;
const CLOSE = 21;

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const pad = (n) => String(n).padStart(2, "0");

// Время считаем по Алматы, даже если сайт открыт в другом городе
function almatyNow() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Almaty", hourCycle: "h23",
    year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit",
  }).formatToParts(new Date());
  const get = (type) => parts.find((p) => p.type === type).value;
  return { date: `${get("year")}-${get("month")}-${get("day")}`, hour: Number(get("hour")), minute: Number(get("minute")) };
}

/* ---------- Открыто ли сейчас и что в печи ---------- */
function showDay() {
  const { hour } = almatyNow();
  const isOpen = hour >= OPEN && hour < CLOSE;
  $("[data-status]").textContent = isOpen
    ? `Сейчас открыто, ждём до ${CLOSE}:00`
    : `Сейчас закрыто, откроемся в ${OPEN}:00`;

  const items = $$(".bakery li");
  const ready = items.filter((item) => isOpen && Number(item.dataset.from) <= hour);
  items.forEach((item) => item.classList.toggle("now", item === ready.at(-1)));
}

/* ---------- Меню ---------- */
function showDrink(input) {
  $(".menu-cup").dataset.drink = input.value;
  $("[data-volume]", $(".menu-info")).textContent = `${input.dataset.volume} мл`;
  $("[data-recipe]", $(".menu-info")).textContent = input.dataset.recipe;
}

$(".drinks").addEventListener("change", (event) => showDrink(event.target));

/* ---------- Бронь ---------- */
const form = $(".booking");
const done = $(".done");
const hint = $("[data-room-hint]");
const tables = $$('input[name="table"]', form);
const { guests, date, time, name } = form.elements;

for (let h = OPEN; h < CLOSE; h++) {
  time.add(new Option(`${h}:00`, `${pad(h)}:00`));
  if (h < CLOSE - 1) time.add(new Option(`${h}:30`, `${pad(h)}:30`));
}

function describeTable(input) {
  const seats = Number(input.dataset.seats);
  return `Стол ${input.value}, ${seats} ${seats > 4 ? "мест" : "места"}, ${input.dataset.place}.`;
}

// Столы, за которыми компания не поместится, выбрать нельзя
function updateTables() {
  const count = Number(guests.value);
  let dropped = false;
  tables.forEach((input) => {
    input.disabled = Number(input.dataset.seats) < count;
    if (input.disabled && input.checked) {
      input.checked = false;
      dropped = true;
    }
  });
  if (dropped) hint.textContent = "За прежним столом стало тесно, выберите другой.";
}

function setError(id, message, fields = []) {
  const box = document.getElementById(id);
  box.textContent = message;
  box.hidden = !message;
  fields.forEach((field) => (message ? field.setAttribute("aria-invalid", "true") : field.removeAttribute("aria-invalid")));
  return !message;
}

function checkTable() {
  return setError("error-table", tables.some((t) => t.checked) ? "" : "Нажмите на стол на плане зала.");
}

function checkDate() {
  const now = almatyNow();
  const current = `${pad(now.hour)}:${pad(now.minute)}`;
  let message = "";
  if (!date.value) message = "Выберите дату.";
  else if (date.value < now.date) message = "Эта дата уже прошла, выберите другую.";
  else if (date.value === now.date && time.value <= current) message = "Это время уже прошло, выберите позже.";
  return setError("error-date", message, [date, time]);
}

function checkName() {
  return setError("error-name", name.value.trim() ? "" : "Напишите имя, чтобы мы знали, кого ждать.", [name]);
}

// По умолчанию предлагаем ближайшее свободное время
function setDefaultTime() {
  const now = almatyNow();
  date.min = now.date;
  const next = now.hour + 1;
  if (next < CLOSE) {
    date.value = now.date;
    time.value = `${pad(Math.max(next, OPEN))}:00`;
  } else {
    const tomorrow = new Date(`${now.date}T00:00:00Z`);
    tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);
    date.value = tomorrow.toISOString().slice(0, 10);
    time.value = "10:00";
  }
}

form.addEventListener("change", ({ target }) => {
  if (target === guests) updateTables();
  if (target.name === "table") {
    hint.textContent = describeTable(target);
    checkTable();
  }
  if (target === date || target === time) checkDate();
});
name.addEventListener("input", () => name.hasAttribute("aria-invalid") && checkName());

form.addEventListener("submit", (event) => {
  event.preventDefault();
  const results = [[checkTable(), tables.find((t) => !t.disabled)], [checkDate(), date], [checkName(), name]];
  const failed = results.find(([ok]) => !ok);
  if (failed) {
    failed[1].focus();
    return;
  }
  const day = new Date(`${date.value}T00:00:00Z`).toLocaleDateString("ru-RU", { day: "numeric", month: "long", timeZone: "UTC" });
  const people = guests.selectedOptions[0].textContent;
  const table = tables.find((t) => t.checked).value;
  $("[data-done-title]").textContent = `Стол ${table} ждёт вас`;
  $("[data-done-text]").textContent = `${name.value.trim()}, встречаемся ${day} в ${time.selectedOptions[0].textContent}. За столом ${people}.`;
  form.hidden = true;
  done.hidden = false;
  done.focus();
});

$("[data-edit]").addEventListener("click", () => {
  done.hidden = true;
  form.hidden = false;
  name.focus();
});

/* ---------- Запуск ---------- */
showDay();
setInterval(showDay, 60_000);
setDefaultTime();
updateTables();
showDrink($(".drinks input:checked"));

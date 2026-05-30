const STORAGE_KEY = "task-arcade-state";

const symbols = ["☎", "★", "◆", "7", "☻", "✦", "▣", "●"];
const phones = [
  { name: "Samsung Gusto SCH-U360", image: "assets/phones/phone-1.jpg" },
  { name: "Samsung Knack SCH-U310", image: "assets/phones/phone-2.jpg" },
  { name: "Samsung Gusto 2 SCH-U365", image: "assets/phones/phone-3.jpg" },
  { name: "LG Lotus LX600", image: "assets/phones/phone-4.jpg" },
  { name: "LG VX8300", image: "assets/phones/phone-5.jpg" },
  { name: "Kyocera KX2 Koi", image: "assets/phones/phone-6.jpg" },
  { name: "Kyocera KX1", image: "assets/phones/phone-7.png" },
  { name: "LG Lotus Elite LX610", image: "assets/phones/phone-8.jpg" }
];

const state = loadState();

const taskForm = document.querySelector("#taskForm");
const taskInput = document.querySelector("#taskInput");
const taskList = document.querySelector("#taskList");
const taskTemplate = document.querySelector("#taskTemplate");
const clearDoneBtn = document.querySelector("#clearDoneBtn");
const tokenCounts = document.querySelectorAll("#tokenCount, #mobileTokenCount");
const openCount = document.querySelector("#openCount");
const doneCount = document.querySelector("#doneCount");
const streakCount = document.querySelector("#streakCount");
const spinBtn = document.querySelector("#spinBtn");
const leverBtn = document.querySelector("#leverBtn");
const slotMessage = document.querySelector("#slotMessage");
const reelEls = [
  document.querySelector("#reelA"),
  document.querySelector("#reelB"),
  document.querySelector("#reelC")
];
const phoneShelf = document.querySelector("#phoneShelf");
const collectionCount = document.querySelector("#collectionCount");
const machine = document.querySelector(".machine");

let spinning = false;
let audioContext;

taskForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const title = taskInput.value.trim();
  if (!title) return;

  state.tasks.unshift({
    id: crypto.randomUUID(),
    title,
    done: false,
    createdAt: Date.now()
  });
  taskInput.value = "";
  saveAndRender();
});

clearDoneBtn.addEventListener("click", () => {
  state.tasks = state.tasks.filter((task) => !task.done);
  saveAndRender();
});

spinBtn.addEventListener("click", spin);
leverBtn.addEventListener("click", spin);

function loadState() {
  const fallback = {
    tasks: [],
    tokens: 0,
    streak: 0,
    unlockedPhones: [],
    reels: ["☎", "★", "◆"]
  };

  try {
    return { ...fallback, ...JSON.parse(localStorage.getItem(STORAGE_KEY)) };
  } catch {
    return fallback;
  }
}

function saveAndRender() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  render();
}

function render() {
  renderTasks();
  renderStats();
  renderSlot();
  renderPhones();
}

function renderTasks() {
  taskList.innerHTML = "";

  if (state.tasks.length === 0) {
    const empty = document.createElement("li");
    empty.className = "task-item";
    empty.innerHTML = "<span class=\"task-title\">Drop in a task and start earning spins.</span>";
    taskList.append(empty);
    return;
  }

  state.tasks.forEach((task) => {
    const node = taskTemplate.content.firstElementChild.cloneNode(true);
    const checkbox = node.querySelector("input");
    const title = node.querySelector(".task-title");
    const deleteBtn = node.querySelector("button");

    node.classList.toggle("done", task.done);
    checkbox.checked = task.done;
    title.textContent = task.title;

    checkbox.addEventListener("change", () => {
      task.done = checkbox.checked;
      if (task.done) {
        state.tokens += 1;
        state.streak += 1;
        slotMessage.textContent = "Token earned. The machine is awake.";
        beep(520, 0.08, "triangle");
      } else {
        state.tokens = Math.max(0, state.tokens - 1);
        state.streak = 0;
      }
      saveAndRender();
    });

    deleteBtn.addEventListener("click", () => {
      state.tasks = state.tasks.filter((item) => item.id !== task.id);
      saveAndRender();
    });

    taskList.append(node);
  });
}

function renderStats() {
  const done = state.tasks.filter((task) => task.done).length;
  const open = state.tasks.length - done;
  tokenCounts.forEach((count) => {
    count.textContent = state.tokens;
  });
  openCount.textContent = open;
  doneCount.textContent = done;
  streakCount.textContent = state.streak;
}

function renderSlot() {
  reelEls.forEach((el, index) => {
    el.textContent = state.reels[index] || symbols[index];
  });

  const hasTokens = state.tokens > 0 && !spinning;
  spinBtn.disabled = !hasTokens;
  leverBtn.disabled = !hasTokens;
}

function renderPhones() {
  phoneShelf.innerHTML = "";
  collectionCount.textContent = `${state.unlockedPhones.length} / ${phones.length}`;

  phones.forEach((phone, index) => {
    const item = document.createElement("div");
    const unlocked = state.unlockedPhones.includes(index);
    item.className = `phone${unlocked ? " unlocked" : ""}`;
    item.setAttribute("aria-label", unlocked ? phone.name : "Locked phone");

    const image = document.createElement("img");
    image.src = phone.image;
    image.alt = unlocked ? phone.name : "";
    image.loading = "lazy";
    item.append(image);

    const name = document.createElement("span");
    name.className = "phone-name";
    name.textContent = unlocked ? phone.name : "Locked";
    item.append(name);
    phoneShelf.append(item);
  });
}

function spin() {
  if (spinning || state.tokens <= 0) return;

  spinning = true;
  state.tokens -= 1;
  state.reels = [...state.reels];
  slotMessage.textContent = "Reels spinning...";
  renderSlot();
  leverBtn.classList.add("pulled");
  document.querySelectorAll(".reel").forEach((reel) => reel.classList.add("spin"));
  beep(180, 0.08, "square");

  let ticks = 0;
  const maxTicks = 10;
  const spinTimer = setInterval(() => {
    ticks += 1;
    state.reels = state.reels.map(() => pick(symbols));
    reelEls.forEach((el, index) => {
      el.textContent = state.reels[index];
    });
    beep(220 + ticks * 18, 0.025, "square");

    if (ticks >= maxTicks) {
      clearInterval(spinTimer);
      finishSpin();
    }
  }, 56);
}

function finishSpin() {
  const roll = Math.random();

  if (roll > 0.82) {
    const winning = pick(symbols);
    state.reels = [winning, winning, winning];
  } else if (roll > 0.58) {
    const pair = pick(symbols);
    state.reels = [pair, pair, pick(symbols.filter((symbol) => symbol !== pair))];
  }

  reelEls.forEach((el, index) => {
    el.textContent = state.reels[index];
  });
  document.querySelectorAll(".reel").forEach((reel) => reel.classList.remove("spin"));
  leverBtn.classList.remove("pulled");

  const unique = new Set(state.reels);
  if (unique.size === 1) {
    unlockPhone();
    slotMessage.textContent = "Jackpot. New phone unlocked.";
    machine.classList.add("win-flash");
    beep(720, 0.18, "sawtooth");
  } else if (unique.size === 2) {
    slotMessage.textContent = "Nice pair. Quick win, then back to the mission queue.";
    beep(560, 0.12, "triangle");
  } else {
    slotMessage.textContent = state.tokens > 0 ? "No match. Try another earned spin." : "No match. Clear a task to reload.";
    beep(120, 0.14, "sine");
  }

  spinning = false;
  setTimeout(() => machine.classList.remove("win-flash"), 600);
  saveAndRender();
}

function unlockPhone() {
  const locked = phones
    .map((_, index) => index)
    .filter((index) => !state.unlockedPhones.includes(index));

  if (locked.length === 0) return;
  state.unlockedPhones.push(pick(locked));
}

function pick(items) {
  return items[Math.floor(Math.random() * items.length)];
}

function beep(frequency, duration, type) {
  try {
    audioContext ||= new AudioContext();
    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();
    oscillator.frequency.value = frequency;
    oscillator.type = type;
    gain.gain.setValueAtTime(0.06, audioContext.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioContext.currentTime + duration);
    oscillator.connect(gain);
    gain.connect(audioContext.destination);
    oscillator.start();
    oscillator.stop(audioContext.currentTime + duration);
  } catch {
    // Browsers may block audio until the page has a user gesture.
  }
}

render();

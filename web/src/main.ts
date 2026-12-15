
// describes the data the page gets from the server
type Song = {
  music_id: number;
  title: string;
  composer: string | null;
  duration_seconds: number | null;
};

type SongsResponse = {
  total: number;
  songs: Song[];
};

type Composer = {
  name: string;
  songs: number;
};

type BoardSummary = {
  board_number: number;
  master: boolean;
  first_note: number;
  last_note: number;
};

type BoardInfo = {
  connected: boolean;
  // all simulator code was created with the help of tools
  simulated: boolean;
  boards: BoardSummary[];
  first_note: number | null;
  last_note: number | null;
  pedal: boolean;
};

type PlayerStatus = {
  state: "idle" | "playing" | "paused";
  music_id: number | null;
  title: string | null;
  position: number;
  length: number;
  speed: number;
  error: string | null;
};

// stores the button icons so we can reuse them
// Figma start
const PLAY_ICON = '<svg class="icon" viewBox="0 0 24 24"><path d="M8 5.5v13l10.5-6.5z" /></svg>';
const PAUSE_ICON = '<svg class="icon" viewBox="0 0 24 24"><path d="M7 5.5h3.5v13H7zM13.5 5.5H17v13h-3.5z" /></svg>';
const EDIT_ICON = '<svg class="icon" viewBox="0 0 24 24"><path d="M5 19l1-4.5L15.5 5l3.5 3.5L9.5 18z" /><path opacity=".45" d="M13.5 7l3.5 3.5" /></svg>';
// Figma end
const NOTE_NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
const TABS = ["now", "library", "keys", "voicing"];

function el(id: string): HTMLElement {
  return document.getElementById(id) as HTMLElement;
}
// finds the screens and controls once when the page loads
const app = document.querySelector(".app") as HTMLElement;
const navLinks = document.querySelectorAll<HTMLAnchorElement>(".nav a");
const nowScreen = el("now");
const libraryScreen = el("library");
const keysScreen = el("keys");
const voicingScreen = el("voicing");
const panicScreen = el("panicScreen");

const headerDot = el("headerDot");
const statusText = el("statusText");
const connectButton = el("connectButton") as HTMLButtonElement;
const panicButton = el("panicButton") as HTMLButtonElement;
const panicPill = el("panicPill");
const reconnectButton = el("reconnectButton") as HTMLButtonElement;
const panicNote = el("panicNote");

const card = el("card");
const mirror = el("mirror");
const nowTitle = el("nowTitle");
const nowComposer = el("nowComposer");
const openLibrary = el("openLibrary");
const progress = el("progress");
const groove = el("groove");
const progressFill = el("progressFill");
const timePos = el("timePos");
const timeLen = el("timeLen");
const playButton = el("playButton") as HTMLButtonElement;
const stopButton = el("stopButton") as HTMLButtonElement;
const slower = el("slower") as HTMLButtonElement;
const faster = el("faster") as HTMLButtonElement;
const speedText = el("speedText");
const nowError = el("nowError");

const mini = el("mini");
const miniBar = el("miniBar");
const miniTitle = el("miniTitle");
const miniComposer = el("miniComposer");
const miniPlay = el("miniPlay") as HTMLButtonElement;
const miniStop = el("miniStop") as HTMLButtonElement;

const searchBox = el("searchBox") as HTMLInputElement;
const dropBox = el("dropBox");
const fileInput = el("fileInput") as HTMLInputElement;
const uploadStatus = el("uploadStatus");
const viewButtons = document.querySelectorAll<HTMLButtonElement>(".view");
const songsView = el("songsView");
const composersView = el("composersView");
const mineView = el("mineView");
const statusLine = el("statusLine");
const songList = el("songList");

const flow = el("flow");
const flowLeft = el("flowLeft") as HTMLButtonElement;
const flowRight = el("flowRight") as HTMLButtonElement;
const flowSlider = el("flowSlider") as HTMLInputElement;
const flowName = el("flowName");
const flowCount = el("flowCount");
const flowHeader = el("flowHeader");
const composerSongs = el("composerSongs");

const mineStatus = el("mineStatus");
const mineList = el("mineList");

const boardDot = el("boardDot");
const boardState = el("boardState");
const boardNumber = el("boardNumber");
const boardNotes = el("boardNotes");
const boardPedal = el("boardPedal");
const boardConnect = el("boardConnect") as HTMLButtonElement;
const noteNumber = el("noteNumber");
const noteNameText = el("noteName");
const noteDown = el("noteDown") as HTMLButtonElement;
const noteUp = el("noteUp") as HTMLButtonElement;
const keyStrip = el("keyStrip");
const testButton = el("testButton") as HTMLButtonElement;
const keyCheckStatus = el("keyCheckStatus");

const calDown = el("calDown") as HTMLButtonElement;
const calUp = el("calUp") as HTMLButtonElement;
const calNumber = el("calNumber");
const calName = el("calName");
const calBoard = el("calBoard");
const strikeSlider = el("strikeSlider") as HTMLInputElement;
const strikeValue = el("strikeValue");
const holdSlider = el("holdSlider") as HTMLInputElement;
const holdValue = el("holdValue");
const calTest = el("calTest") as HTMLButtonElement;
const calSave = el("calSave") as HTMLButtonElement;
const calStatus = el("calStatus");
const pedalSlider = el("pedalSlider") as HTMLInputElement;
const pedalValue = el("pedalValue");
const pedalTest = el("pedalTest") as HTMLButtonElement;
const pedalSave = el("pedalSave") as HTMLButtonElement;
const pedalStatus = el("pedalStatus");

let currentTab = "library";
let libraryView = "songs";
let panicked = false;
let panicCount = 0;
let keyTested = false;
let pedalTested = false;
let currentSong: Song | null = null;
let player: PlayerStatus = { state: "idle", music_id: null, title: null, position: 0, length: 0, speed: 1, error: null };
let board: BoardInfo = { connected: false, simulated: false, boards: [], first_note: null, last_note: null, pedal: false };
let boardMessage = "";
let cardShows = "";
let iconShows = "";
let stripFirst = 21;
let stripLast = 36;
let pickedNote = 21;
let calNote = 21;
let calBusy = false;
let pedalBusy = false;
let composers: Composer[] = [];
let flowCards: HTMLElement[] = [];
let flowIndex = 0;
let flowTimer: number | undefined;
let swipeStart: number | null = null;
let swiped = false;

// sends changes to the server and checks for errors
async function post(url: string, body?: object): Promise<any> {
  const options: RequestInit = { method: "POST" };
  if (url === "/api/panic") {
    options.signal = AbortSignal.timeout(12000);
  }
  if (body) {
    options.headers = { "Content-Type": "application/json" };
    options.body = JSON.stringify(body);
  }
  const response = await fetch(url, options);
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error ?? "Something went wrong");
  }
  return data;
}

async function get(url: string): Promise<any> {
  const response = await fetch(url);
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error ?? "Something went wrong");
  }
  return data;
}

// turns seconds into minutes and seconds
function formatLength(seconds: number | null): string {
  if (seconds === null) {
    return "–";
  }
  const minutes = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return minutes + ":" + String(secs).padStart(2, "0");
}

// turns a midi number like 60 into C4
function noteName(note: number): string {
  return NOTE_NAMES[note % 12] + (Math.floor(note / 12) - 1);
}

function works(count: number): string {
  return count + (count === 1 ? " work" : " works");
}

// splits off the last name for the composer card
function splitName(composer: string | null): string[] {
  let name = composer ?? "";
  if (name.startsWith("[")) {
    name = "";
  }
  name = name.split(" — ")[0];
  const names = name === "" ? [] : name.split(" ");
  const surname = names.pop() ?? "";
  return [names.join(" "), surname];
}

// uses the end of the url to pick which screen to show
function showScreens() {
  let tab = location.hash.slice(1);
  if (!TABS.includes(tab)) {
    tab = "library";
  }
  const changed = tab !== currentTab;
  currentTab = tab;
  nowScreen.hidden = panicked || tab !== "now";
  libraryScreen.hidden = panicked || tab !== "library";
  keysScreen.hidden = panicked || tab !== "keys";
  voicingScreen.hidden = panicked || tab !== "voicing";
  panicScreen.hidden = !panicked;
  // highlights the tab youre on
  for (const link of navLinks) {
    link.classList.toggle("active", link.dataset.tab === tab);
  }
  showMini();
  if (!panicked && changed && tab === "voicing") {
    loadVoicing();
  }
}

// decides when to show the little player
function showMini() {
  mini.hidden = currentTab === "now" || panicked || (player.state === "idle" && !player.error);
}

window.addEventListener("hashchange", showScreens);
// keeps you on the panic screen until you reconnect
for (const link of navLinks) {
  link.addEventListener("click", (event) => {
    if (panicked) {
      event.preventDefault();
      return;
    }
    showScreens();
  });
}

// makes a song row you can click to play
function makeSongRow(song: Song): HTMLLIElement {
  // Figma start
  const row = document.createElement("li");
  row.className = "song";
  row.dataset.id = String(song.music_id);

  const text = document.createElement("div");
  text.className = "song-text";
  const title = document.createElement("span");
  title.className = "song-title";
  title.textContent = song.title;
  const composer = document.createElement("span");
  composer.className = "song-composer";
  composer.textContent = song.composer ?? "";
  text.append(title, composer);

  const length = document.createElement("span");
  length.className = "song-length";
  length.textContent = formatLength(song.duration_seconds);

  const button = document.createElement("button");
  button.className = "row-play";
  button.setAttribute("aria-label", "Play " + song.title);
  button.innerHTML = "<span>" + PLAY_ICON + "</span>";

  row.append(text, length, button);
  // Figma end
  row.addEventListener("click", () => playSong(song));
  return row;
}

function showSongs(list: HTMLElement, songs: Song[]) {
  list.replaceChildren();
  // adds a row for each song
  for (const song of songs) {
    list.appendChild(makeSongRow(song));
  }
  markPlayingRow();
}

async function search(query: string) {
  try {
    const response = await fetch("/api/songs?q=" + encodeURIComponent(query));
    if (!response.ok) {
      throw new Error("bad response");
    }
    const data: SongsResponse = await response.json();

    // skips the results if you already typed something else
    if (query !== searchBox.value.trim()) {
      return;
    }

    showSongs(songList, data.songs);
    if (data.total === 0) {
      statusLine.textContent = "No songs match '" + query + "'";
    } else {
      statusLine.textContent =
        "Showing " + data.songs.length.toLocaleString() + " of " + data.total.toLocaleString() + " songs";
    }
  } catch {
    if (query !== searchBox.value.trim()) {
      return;
    }
    statusLine.textContent = "Couldn't load the library";
  }
}

let typingTimer: number | undefined;
searchBox.addEventListener("input", () => {
  if (libraryView !== "songs") {
    showView("songs");
  }
  clearTimeout(typingTimer);
  // waits a quarter second after you stop typing
  typingTimer = setTimeout(() => search(searchBox.value.trim()), 250);
});

// switches between songs composers and your files
function showView(view: string) {
  libraryView = view;
  songsView.hidden = view !== "songs";
  composersView.hidden = view !== "composers";
  mineView.hidden = view !== "mine";
  // highlights the view you picked
  for (const button of viewButtons) {
    button.classList.toggle("active", button.dataset.view === view);
  }
  if (view === "composers" && composers.length === 0) {
    loadComposers();
  }
  if (view === "mine") {
    loadMine();
  }
}

// sets up the buttons to switch views
for (const button of viewButtons) {
  button.addEventListener("click", () => showView(button.dataset.view ?? "songs"));
}

// checks the file size before uploading the song
async function uploadFile(file: File) {
  if (file.size > 2 * 1024 * 1024) {
    uploadStatus.textContent = "The file is too big (2 MB max)";
    return;
  }
  uploadStatus.textContent = "Adding " + file.name + "…";
  try {
    const response = await fetch("/api/songs/upload?name=" + encodeURIComponent(file.name), {
      method: "POST",
      body: file,
    });
    const data = await response.json();
    if (response.ok) {
      uploadStatus.textContent = "Added '" + data.title + "'";
      showView("mine");
    } else {
      uploadStatus.textContent = data.error;
    }
  } catch {
    uploadStatus.textContent = "Couldn't add the file";
  }
}

fileInput.addEventListener("change", () => {
  const file = fileInput.files?.[0];
  if (file) {
    uploadFile(file);
  }
  fileInput.value = "";
});

// highlights the box when you drag a file over it
dropBox.addEventListener("dragover", (event) => {
  event.preventDefault();
  dropBox.classList.add("over");
});
dropBox.addEventListener("dragleave", () => dropBox.classList.remove("over"));
dropBox.addEventListener("drop", (event) => {
  event.preventDefault();
  dropBox.classList.remove("over");
  const file = event.dataTransfer?.files[0];
  if (file) {
    uploadFile(file);
  }
});

// keeps the browser from opening a file dropped outside the box
window.addEventListener("dragover", (event) => event.preventDefault());
window.addEventListener("drop", (event) => event.preventDefault());

// adds an edit button to each song you uploaded
async function loadMine(message = "") {
  try {
    const data = await get("/api/songs/personal");
    mineList.replaceChildren();
    // loops through your uploaded songs
    for (const song of data.songs as Song[]) {
      const row = makeSongRow(song);
      row.classList.add("mine");
      // Figma start
      const edit = document.createElement("button");
      edit.className = "row-edit";
      edit.setAttribute("aria-label", "Edit " + song.title);
      edit.innerHTML = EDIT_ICON;
      // Figma end
      edit.addEventListener("click", (event) => {
        event.stopPropagation();
        openEditor(row, song);
      });
      row.insertBefore(edit, row.lastChild);
      mineList.appendChild(row);
    }
    mineStatus.textContent = data.songs.length === 0 ? "No MIDI files of your own yet" : message;
    markPlayingRow();
  } catch (e) {
    mineStatus.textContent = (e as Error).message;
  }
}

// opens a form to change the title and composer
function openEditor(row: HTMLElement, song: Song) {
  // gets rid of the old edit box
  for (const old of mineList.querySelectorAll(".edit-row")) {
    old.remove();
  }
  // Figma start
  const item = document.createElement("li");
  item.className = "edit-row";
  const form = document.createElement("form");
  form.className = "editor";
  form.innerHTML =
    '<label><span>Title</span><input name="title" maxlength="120" autocomplete="off" /></label>' +
    '<label><span>Composer</span><input name="composer" maxlength="120" autocomplete="off" /></label>' +
    '<div class="buttons"><button type="button" class="pill lacquer">Cancel</button>' +
    '<button type="submit" class="pill brass">Save</button></div>' +
    '<p class="error" role="alert"></p>';
  // Figma end
  const titleBox = form.querySelector('[name="title"]') as HTMLInputElement;
  const composerBox = form.querySelector('[name="composer"]') as HTMLInputElement;
  const cancel = form.querySelector('[type="button"]') as HTMLButtonElement;
  const problem = form.querySelector(".error") as HTMLElement;
  titleBox.value = song.title;
  composerBox.value = song.composer ?? "";

  cancel.addEventListener("click", () => item.remove());
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    try {
      const saved: Song = await post("/api/songs/edit?music_id=" + song.music_id, {
        title: titleBox.value,
        composer: composerBox.value,
      });
      if (currentSong && currentSong.music_id === saved.music_id) {
        currentSong = saved;
      }
      loadMine("Saved '" + saved.title + "'");
    } catch (e) {
      problem.textContent = (e as Error).message;
    }
  });

  item.appendChild(form);
  row.after(item);
  titleBox.focus();
}

// makes a copy of the card for one composer
function makeCard(given: string, surname: string, bottom: string): HTMLElement {
  const copy = card.cloneNode(true) as HTMLElement;
  copy.removeAttribute("id");
  (copy.querySelector(".card-given") as HTMLElement).textContent = given;
  (copy.querySelector(".card-surname") as HTMLElement).textContent = surname;
  (copy.querySelector(".card-title") as HTMLElement).textContent = bottom;
  return copy;
}

async function loadComposers() {
  flowName.textContent = "Loading composers…";
  try {
    const data = await get("/api/composers");
    composers = data.composers;
  } catch (e) {
    flowName.textContent = (e as Error).message;
    return;
  }
  flow.replaceChildren();
  flowCards = [];
  // makes a card for each composer
  for (let i = 0; i < composers.length; i++) {
    const [given, surname] = splitName(composers[i].name);
    const composerCard = makeCard(given, surname, works(composers[i].songs));
    composerCard.classList.add("flow-card");
    composerCard.addEventListener("click", () => {
      if (!swiped) {
        moveFlow(i);
      }
    });
    flow.appendChild(composerCard);
    flowCards.push(composerCard);
  }
  flowSlider.max = String(Math.max(composers.length - 1, 0));
  moveFlow(flowIndex);
}

// keeps the picked composer in the middle and tilts the others
function placeCards() {
  for (let i = 0; i < flowCards.length; i++) {
    const d = i - flowIndex;
    const side = Math.sign(d);
    let x = 0;
    let z = 0;
    let angle = 0;
    if (d !== 0) {
      x = side * (60 + (Math.abs(d) - 1) * 28);
      z = -180;
      angle = side * -65;
    }
    const flowCard = flowCards[i];
    flowCard.hidden = Math.abs(d) > 8;
    flowCard.style.transform = "translateX(" + x + "%) translateZ(" + z + "px) rotateY(" + angle + "deg)";
    flowCard.style.zIndex = String(100 - Math.abs(d));
    flowCard.classList.toggle("centre", d === 0);
  }
}

// keeps the selection between the first and last composer
function moveFlow(index: number) {
  if (composers.length === 0) {
    return;
  }
  flowIndex = Math.min(Math.max(index, 0), composers.length - 1);
  flowSlider.value = String(flowIndex);
  placeCards();
  const composer = composers[flowIndex];
  flowName.textContent = composer.name;
  flowCount.textContent = works(composer.songs);
  flowLeft.disabled = flowIndex === 0;
  flowRight.disabled = flowIndex === composers.length - 1;
  clearTimeout(flowTimer);
  // waits for you to stop scrolling before loading songs
  flowTimer = setTimeout(() => loadComposerSongs(composer), 150);
}

async function loadComposerSongs(composer: Composer) {
  const surname = splitName(composer.name)[1];
  try {
    const data = await get("/api/composer?name=" + encodeURIComponent(composer.name));
    // skips the songs if you picked another composer
    if (composers[flowIndex] !== composer) {
      return;
    }
    flowHeader.textContent = surname + " · " + works(data.songs.length);
    showSongs(composerSongs, data.songs);
  } catch (e) {
    flowHeader.textContent = (e as Error).message;
  }
}

flowLeft.addEventListener("click", () => moveFlow(flowIndex - 1));
flowRight.addEventListener("click", () => moveFlow(flowIndex + 1));
flowSlider.addEventListener("input", () => moveFlow(Number(flowSlider.value)));

// remembers where the swipe started
flow.addEventListener("pointerdown", (event) => {
  swipeStart = event.clientX;
  swiped = false;
});
flow.addEventListener("pointerup", (event) => {
  if (swipeStart === null) {
    return;
  }
  const moved = event.clientX - swipeStart;
  swipeStart = null;
  // ignores small swipes and moves one card per 60 pixels
  if (Math.abs(moved) > 30) {
    swiped = true;
    moveFlow(flowIndex - Math.round(moved / 60));
  }
});

// updates the connection status and the keys screen
function showBoard(info: BoardInfo) {
  const justConnected = info.connected && !board.connected;
  board = info;
  if (!info.connected) {
    keyTested = false;
    pedalTested = false;
  }
  app.classList.toggle("connected", info.connected);

  // updates both connection dots
  for (const dot of [headerDot, boardDot]) {
    dot.classList.toggle("ok", info.connected);
    dot.classList.toggle("err", !info.connected && boardMessage !== "");
  }

  if (info.connected) {
    const keyBoards = info.boards.filter((b) => !b.master);
    let keys = 0;
    for (const b of keyBoards) {
      keys += b.last_note - b.first_note + 1;
    }
    let numbers = keyBoards.map((b) => String(b.board_number)).join(", ");
    if (numbers === "") {
      numbers = "None";
    }

    if (info.simulated) {
      statusText.textContent = "Simulated piano · " + keys + " keys";
    } else if (keyBoards.length === 1) {
      statusText.textContent = "Board " + keyBoards[0].board_number + " · notes " + info.first_note + "–" + info.last_note;
    } else {
      statusText.textContent = keyBoards.length + " boards · " + keys + " keys";
    }
    if (info.pedal) {
      statusText.textContent += " · pedal";
    }

    boardState.textContent = "Connected";
    boardNumber.textContent = info.simulated ? numbers + " · simulated" : numbers;
    boardPedal.textContent = info.pedal ? "Connected" : "Not found";
    boardConnect.textContent = "Reconnect";
    if (info.first_note !== null && info.last_note !== null) {
      boardNotes.textContent =
        info.first_note + " – " + info.last_note + "  ·  " + noteName(info.first_note) + " – " + noteName(info.last_note);
      // only redraws the keys if the range changed
      if (info.first_note !== stripFirst || info.last_note !== stripLast) {
        buildKeyStrip(info.first_note, info.last_note);
      }
    } else {
      boardNotes.textContent = "–";
    }
  } else {
    statusText.textContent = boardMessage || "Not connected";
    boardState.textContent = boardMessage || "Not connected";
    boardNumber.textContent = "–";
    boardNotes.textContent = "–";
    boardPedal.textContent = "–";
    boardConnect.textContent = "Connect";
  }

  if (justConnected && currentTab === "voicing") {
    loadVoicing();
  }
}

// turns off the connect buttons while looking for boards
async function connect() {
  const before = panicCount;
  keyTested = false;
  pedalTested = false;
  boardMessage = "";
  statusText.textContent = "Connecting…";
  boardState.textContent = "Connecting…";
  for (const button of [connectButton, boardConnect, reconnectButton]) {
    button.disabled = true;
  }
  try {
    const info = await post("/api/board/connect");
    // ignores the reply if you hit panic while connecting
    if (before !== panicCount) {
      return;
    }
    showBoard(info);
    panicNote.textContent = "";
    panicked = false;
    document.querySelector("nav")!.inert = false;
    showScreens();
  } catch (e) {
    if (before !== panicCount) {
      return;
    }
    boardMessage = (e as Error).message;
    showBoard({ ...board, connected: false });
    panicNote.textContent = boardMessage;
  }
  // turns the connect buttons back on
  for (const button of [connectButton, boardConnect, reconnectButton]) {
    button.disabled = false;
  }
}

// shows the stop screen while the boards respond
async function panic() {
  if (panicButton.disabled) {
    return;
  }
  // marks any earlier connection attempts as out of date
  panicCount++;
  panicked = true;
  keyTested = false;
  pedalTested = false;
  document.querySelector("nav")!.inert = true;
  panicButton.disabled = true;
  connectButton.disabled = true;
  reconnectButton.disabled = true;
  const title = el("panicTitle");
  title.textContent = "Stopping…";
  panicNote.textContent = "";
  showScreens();
  panicPill.classList.add("pending");
  try {
    const info = await post("/api/panic");
    boardMessage = info.confirmed ? "All outputs off" : "Shutdown unconfirmed";
    title.textContent = boardMessage;
    if (!info.confirmed) {
      panicNote.textContent = "No confirmation from one or more boards.";
    }
    showBoard(info);
  } catch {
    title.textContent = "Shutdown unconfirmed";
    panicNote.textContent = "Couldn't reach the server. Try Panic again.";
  }
  panicButton.disabled = false;
  connectButton.disabled = false;
  boardConnect.disabled = false;
  reconnectButton.disabled = false;
  panicPill.classList.remove("pending");
}

connectButton.addEventListener("click", connect);
boardConnect.addEventListener("click", connect);
reconnectButton.addEventListener("click", connect);
panicButton.addEventListener("click", panic);

// makes a button for each note in the range
function buildKeyStrip(first: number, last: number) {
  stripFirst = first;
  stripLast = last;
  keyStrip.replaceChildren();
  keyStrip.classList.toggle("many", last - first > 30);
  for (let note = first; note <= last; note++) {
    // Figma start
    const key = document.createElement("button");
    key.className = noteName(note).includes("#") ? "key sharp" : "key";
    // Figma end
    key.dataset.note = String(note);
    key.setAttribute("aria-label", noteName(note));
    key.addEventListener("click", () => pickNote(note));
    keyStrip.appendChild(key);
  }
  pickNote(pickedNote);
}

function pickNote(note: number) {
  pickedNote = Math.min(Math.max(note, stripFirst), stripLast);
  noteNumber.textContent = String(pickedNote);
  noteNameText.textContent = noteName(pickedNote);
  // highlights the key you picked
  for (const key of keyStrip.children) {
    const button = key as HTMLButtonElement;
    button.classList.toggle("picked", button.dataset.note === String(pickedNote));
  }
}

noteDown.addEventListener("click", () => pickNote(pickedNote - 1));
noteUp.addEventListener("click", () => pickNote(pickedNote + 1));

// plays the key you picked once
testButton.addEventListener("click", async () => {
  const name = pickedNote + " · " + noteName(pickedNote);
  keyCheckStatus.textContent = "Testing note " + name + "…";
  try {
    await post("/api/board/test?note=" + pickedNote);
    keyCheckStatus.textContent = "Played note " + name;
  } catch (e) {
    keyCheckStatus.textContent = (e as Error).message;
  }
});

function showSliders() {
  strikeValue.textContent = strikeSlider.value;
  holdValue.textContent = holdSlider.value;
  pedalValue.textContent = pedalSlider.value;
}

// makes you test again if you move a slider
for (const slider of [strikeSlider, holdSlider, pedalSlider]) {
  slider.addEventListener("input", () => {
    if (slider === pedalSlider) {
      pedalTested = false;
      pedalStatus.textContent = "Test before saving";
    } else {
      keyTested = false;
      calStatus.textContent = "Test before saving";
    }
    showSliders();
    setCalButtons();
  });
}

// keeps save off until the new settings pass a test
function setCalButtons() {
  const ready = board.connected && board.first_note !== null;
  strikeSlider.disabled = holdSlider.disabled = calBusy;
  calDown.disabled = calUp.disabled = calBusy;
  pedalSlider.disabled = pedalBusy;
  calTest.disabled = !ready || calBusy;
  calSave.disabled = !ready || calBusy || !keyTested;
  pedalTest.disabled = !board.pedal || pedalBusy;
  pedalSave.disabled = !board.connected || !board.pedal || pedalBusy || !pedalTested;
}

// loads the key and pedal settings together
function loadVoicing() {
  pickCalNote(calNote);
  loadPedal();
}

async function pickCalNote(note: number) {
  const first = board.first_note ?? 21;
  const last = board.last_note ?? 108;
  keyTested = false;
  calNote = Math.min(Math.max(note, first), last);
  calNumber.textContent = String(calNote);
  calName.textContent = noteName(calNote);
  setCalButtons();
  if (!board.connected || board.first_note === null) {
    calBoard.textContent = "–";
    calStatus.textContent = "Connect the boards first";
    return;
  }
  const asked = calNote;
  calStatus.textContent = "";
  try {
    const data = await get("/api/key?note=" + asked);
    // ignores the settings if you switched keys
    if (asked !== calNote) {
      return;
    }
    strikeSlider.value = String(data.strike);
    holdSlider.value = String(data.hold);
    calBoard.textContent = String(data.board);
    showSliders();
  } catch (e) {
    if (asked === calNote) {
      calBoard.textContent = "–";
      calStatus.textContent = (e as Error).message;
    }
  }
}

async function loadPedal() {
  pedalTested = false;
  setCalButtons();
  if (!board.pedal) {
    pedalStatus.textContent = "Pedal board not connected";
    return;
  }
  try {
    const data = await get("/api/pedal");
    pedalSlider.value = String(data.hold);
    pedalStatus.textContent = "";
    showSliders();
  } catch (e) {
    pedalStatus.textContent = (e as Error).message;
  }
}

calDown.addEventListener("click", () => pickCalNote(calNote - 1));
calUp.addEventListener("click", () => pickCalNote(calNote + 1));

// tries the strike and hold values without saving them
calTest.addEventListener("click", async () => {
  const name = calNote + " · " + noteName(calNote);
  keyTested = false;
  calBusy = true;
  setCalButtons();
  calStatus.textContent = "Testing note " + name + "…";
  try {
    await post("/api/key/test?note=" + calNote + "&strike=" + strikeSlider.value + "&hold=" + holdSlider.value);
    keyTested = !panicked;
    calStatus.textContent = "Tested note " + name + ", not saved yet";
  } catch (e) {
    calStatus.textContent = (e as Error).message;
    // reloads the settings from the board if the test failed
    pickCalNote(calNote);
  }
  calBusy = false;
  setCalButtons();
});

// saves the settings for the board this key is on
calSave.addEventListener("click", async () => {
  keyTested = false;
  calBusy = true;
  setCalButtons();
  calStatus.textContent = "Saving…";
  try {
    const data = await post("/api/key/save?note=" + calNote);
    calStatus.textContent = "Saved to board " + data.saved + " and read back";
  } catch (e) {
    calStatus.textContent = (e as Error).message;
  }
  calBusy = false;
  setCalButtons();
});

// tries the pedal power you picked
pedalTest.addEventListener("click", async () => {
  pedalTested = false;
  pedalBusy = true;
  setCalButtons();
  pedalStatus.textContent = "Testing the pedal…";
  try {
    await post("/api/pedal/test?hold=" + pedalSlider.value);
    pedalTested = !panicked;
    pedalStatus.textContent = "Tested hold " + pedalSlider.value + ", not saved yet";
  } catch (e) {
    pedalStatus.textContent = (e as Error).message;
    loadPedal();
  }
  pedalBusy = false;
  setCalButtons();
});

// saves the tested pedal setting
pedalSave.addEventListener("click", async () => {
  pedalTested = false;
  pedalBusy = true;
  setCalButtons();
  pedalStatus.textContent = "Saving…";
  try {
    await post("/api/pedal/save");
    pedalStatus.textContent = "Saved to the master and read back";
  } catch (e) {
    pedalStatus.textContent = (e as Error).message;
  }
  pedalBusy = false;
  setCalButtons();
});

// starts the song and opens now playing
async function playSong(song: Song) {
  currentSong = song;
  nowError.textContent = "";
  location.hash = "now";
  try {
    showPlayer(await post("/api/play?music_id=" + song.music_id));
  } catch (e) {
    showPlayer(player);
    nowError.textContent = (e as Error).message;
  }
}

// figures out what the play button should do
async function playOrPause() {
  try {
    if (player.state === "playing") {
      showPlayer(await post("/api/pause"));
    } else if (player.state === "paused") {
      showPlayer(await post("/api/resume"));
    } else if (currentSong) {
      await playSong(currentSong);
    }
  } catch (e) {
    nowError.textContent = (e as Error).message;
  }
}

async function stopSong() {
  try {
    showPlayer(await post("/api/stop"));
  } catch (e) {
    nowError.textContent = (e as Error).message;
  }
}

async function seekTo(seconds: number) {
  if (player.state === "idle") {
    return;
  }
  // rounds down to tenths and stays just short of the end
  seconds = Math.floor(Math.min(Math.max(seconds, 0), player.length - 0.1) * 10) / 10;
  try {
    showPlayer(await post("/api/seek?seconds=" + Math.max(seconds, 0)));
  } catch (e) {
    nowError.textContent = (e as Error).message;
  }
}

// rounds the speed so each click changes it by a clean step
async function changeSpeed(step: number) {
  const next = Math.round((player.speed + step) * 10) / 10;
  try {
    showPlayer(await post("/api/speed?value=" + next));
  } catch (e) {
    nowError.textContent = (e as Error).message;
  }
}

playButton.addEventListener("click", playOrPause);
miniPlay.addEventListener("click", playOrPause);
stopButton.addEventListener("click", stopSong);
miniStop.addEventListener("click", stopSong);
slower.addEventListener("click", () => changeSpeed(-0.1));
faster.addEventListener("click", () => changeSpeed(0.1));
// uses where you clicked to figure out the time in the song
groove.addEventListener("click", (event) => {
  const box = groove.getBoundingClientRect();
  seekTo(((event.clientX - box.left) / box.width) * player.length);
});

// updates the song card and its reflection
function showCard(title: string, composer: string | null) {
  const [given, surname] = splitName(composer);
  (card.querySelector(".card-given") as HTMLElement).textContent = given;
  (card.querySelector(".card-surname") as HTMLElement).textContent = surname;
  (card.querySelector(".card-title") as HTMLElement).textContent = title;
  const copy = card.cloneNode(true) as HTMLElement;
  copy.removeAttribute("id");
  mirror.replaceChildren(copy);
}

// highlights the current song wherever it shows up
function markPlayingRow() {
  const playingId = player.state !== "idle" && player.music_id !== null ? String(player.music_id) : "";
  for (const row of document.querySelectorAll<HTMLElement>(".song")) {
    row.classList.toggle("playing", row.dataset.id === playingId);
  }
}

// keeps both players in sync with the server
function showPlayer(status: PlayerStatus) {
  player = status;
  let title = status.title ?? "";
  if (currentSong && (status.state === "idle" || title === "")) {
    title = currentSong.title;
  }
  const composer = currentSong && currentSong.title === title ? currentSong.composer : null;

  // only redraws the card if the title or composer changed
  if (title + "|" + composer !== cardShows) {
    cardShows = title + "|" + composer;
    showCard(title, composer);
    nowTitle.textContent = title || "Nothing selected";
    nowComposer.textContent = composer ?? "";
    miniTitle.textContent = title;
  }
  openLibrary.hidden = title !== "";
  progress.hidden = title === "";
  progress.classList.toggle("seekable", status.state !== "idle");

  const fraction = status.length > 0 ? Math.min(status.position / status.length, 1) : 0;
  progressFill.style.width = fraction * 100 + "%";
  miniBar.style.width = fraction * 100 + "%";
  timePos.textContent = formatLength(status.position);
  timeLen.textContent = formatLength(status.length);
  speedText.textContent = status.speed.toFixed(1) + "×";
  slower.disabled = status.speed <= 0.5;
  faster.disabled = status.speed >= 2;

  const playing = status.state === "playing";
  if (iconShows !== status.state) {
    iconShows = status.state;
    // changes both play buttons at the same time
    for (const button of [playButton, miniPlay]) {
      button.innerHTML = playing ? PAUSE_ICON : PLAY_ICON;
      button.setAttribute("aria-label", playing ? "Pause" : "Play");
    }
  }
  playButton.disabled = status.state === "idle" && !currentSong;

  if (status.error) {
    nowError.textContent = status.error;
    miniComposer.textContent = status.error;
    miniComposer.classList.add("error");
  } else {
    miniComposer.textContent = composer ?? "";
    miniComposer.classList.remove("error");
  }

  markPlayingRow();
  showMini();
}

document.addEventListener("keydown", (event) => {
  // lets shift escape stop everything even while youre typing
  if (event.key === "Escape" && event.shiftKey) {
    event.preventDefault();
    panic();
    return;
  }
  if (panicked || event.metaKey || event.ctrlKey || event.altKey) {
    return;
  }
  const target = event.target as HTMLElement;
  if (target.tagName === "INPUT") {
    return;
  }
  if (event.key === " " && target.tagName !== "BUTTON") {
    event.preventDefault();
    playOrPause();
  } else if (event.key === ".") {
    stopSong();
  } else if (event.key === "/") {
    event.preventDefault();
    location.hash = "library";
    showScreens();
    searchBox.focus();
  } else if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
    const step = event.key === "ArrowLeft" ? -1 : 1;
    if (currentTab === "library" && libraryView === "composers") {
      moveFlow(flowIndex + step);
    } else if (currentTab === "now") {
      seekTo(player.position + step * 5);
    }
  }
});

let failures = 0;
let refreshing = false;

// skips this update if the last one is still running
async function refresh() {
  if (refreshing) {
    return;
  }
  refreshing = true;
  try {
    const info: BoardInfo = await (await fetch("/api/board", { signal: AbortSignal.timeout(2000) })).json();
    const status: PlayerStatus = await (await fetch("/api/player", { signal: AbortSignal.timeout(2000) })).json();
    failures = 0;
    app.classList.remove("offline");
    showBoard(info);
    showPlayer(status);
    setCalButtons();
  } catch {
    failures++;
    // waits for 3 failed updates before showing offline
    if (failures >= 3) {
      app.classList.add("offline");
      app.classList.remove("connected");
      statusText.textContent = "Offline";
      headerDot.className = "dot err";
    }
  }
  refreshing = false;
}

showScreens();
showView("songs");
buildKeyStrip(stripFirst, stripLast);
showPlayer(player);
search("");
refresh();
// checks the player and boards twice a second
setInterval(refresh, 500);

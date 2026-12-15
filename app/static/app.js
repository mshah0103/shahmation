"use strict";
(() => {
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __commonJS = (cb, mod) => function __require() {
    try {
      return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
    } catch (e) {
      throw mod = 0, e;
    }
  };

  var require_main = __commonJS({
    "src/main.ts"() {
      var PLAY_ICON = '<svg class="icon" viewBox="0 0 24 24"><path d="M8 5.5v13l10.5-6.5z" /></svg>';
      var PAUSE_ICON = '<svg class="icon" viewBox="0 0 24 24"><path d="M7 5.5h3.5v13H7zM13.5 5.5H17v13h-3.5z" /></svg>';
      var EDIT_ICON = '<svg class="icon" viewBox="0 0 24 24"><path d="M5 19l1-4.5L15.5 5l3.5 3.5L9.5 18z" /><path opacity=".45" d="M13.5 7l3.5 3.5" /></svg>';
      var NOTE_NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
      var TABS = ["now", "library", "keys", "voicing"];
      function el(id) {
        return document.getElementById(id);
      }
      var app = document.querySelector(".app");
      var navLinks = document.querySelectorAll(".nav a");
      var nowScreen = el("now");
      var libraryScreen = el("library");
      var keysScreen = el("keys");
      var voicingScreen = el("voicing");
      var panicScreen = el("panicScreen");
      var headerDot = el("headerDot");
      var statusText = el("statusText");
      var connectButton = el("connectButton");
      var panicButton = el("panicButton");
      var panicPill = el("panicPill");
      var reconnectButton = el("reconnectButton");
      var panicNote = el("panicNote");
      var card = el("card");
      var mirror = el("mirror");
      var nowTitle = el("nowTitle");
      var nowComposer = el("nowComposer");
      var openLibrary = el("openLibrary");
      var progress = el("progress");
      var groove = el("groove");
      var progressFill = el("progressFill");
      var timePos = el("timePos");
      var timeLen = el("timeLen");
      var playButton = el("playButton");
      var stopButton = el("stopButton");
      var slower = el("slower");
      var faster = el("faster");
      var speedText = el("speedText");
      var nowError = el("nowError");
      var mini = el("mini");
      var miniBar = el("miniBar");
      var miniTitle = el("miniTitle");
      var miniComposer = el("miniComposer");
      var miniPlay = el("miniPlay");
      var miniStop = el("miniStop");
      var searchBox = el("searchBox");
      var dropBox = el("dropBox");
      var fileInput = el("fileInput");
      var uploadStatus = el("uploadStatus");
      var viewButtons = document.querySelectorAll(".view");
      var songsView = el("songsView");
      var composersView = el("composersView");
      var mineView = el("mineView");
      var statusLine = el("statusLine");
      var songList = el("songList");
      var flow = el("flow");
      var flowLeft = el("flowLeft");
      var flowRight = el("flowRight");
      var flowSlider = el("flowSlider");
      var flowName = el("flowName");
      var flowCount = el("flowCount");
      var flowHeader = el("flowHeader");
      var composerSongs = el("composerSongs");
      var mineStatus = el("mineStatus");
      var mineList = el("mineList");
      var boardDot = el("boardDot");
      var boardState = el("boardState");
      var boardNumber = el("boardNumber");
      var boardNotes = el("boardNotes");
      var boardPedal = el("boardPedal");
      var boardConnect = el("boardConnect");
      var noteNumber = el("noteNumber");
      var noteNameText = el("noteName");
      var noteDown = el("noteDown");
      var noteUp = el("noteUp");
      var keyStrip = el("keyStrip");
      var testButton = el("testButton");
      var keyCheckStatus = el("keyCheckStatus");
      var calDown = el("calDown");
      var calUp = el("calUp");
      var calNumber = el("calNumber");
      var calName = el("calName");
      var calBoard = el("calBoard");
      var strikeSlider = el("strikeSlider");
      var strikeValue = el("strikeValue");
      var holdSlider = el("holdSlider");
      var holdValue = el("holdValue");
      var calTest = el("calTest");
      var calSave = el("calSave");
      var calStatus = el("calStatus");
      var pedalSlider = el("pedalSlider");
      var pedalValue = el("pedalValue");
      var pedalTest = el("pedalTest");
      var pedalSave = el("pedalSave");
      var pedalStatus = el("pedalStatus");
      var currentTab = "library";
      var libraryView = "songs";
      var panicked = false;
      var panicCount = 0;
      var keyTested = false;
      var pedalTested = false;
      var currentSong = null;
      var player = { state: "idle", music_id: null, title: null, position: 0, length: 0, speed: 1, error: null };
      var board = { connected: false, simulated: false, boards: [], first_note: null, last_note: null, pedal: false };
      var boardMessage = "";
      var cardShows = "";
      var iconShows = "";
      var stripFirst = 21;
      var stripLast = 36;
      var pickedNote = 21;
      var calNote = 21;
      var calBusy = false;
      var pedalBusy = false;
      var composers = [];
      var flowCards = [];
      var flowIndex = 0;
      var flowTimer;
      var swipeStart = null;
      var swiped = false;
      async function post(url, body) {
        const options = { method: "POST" };
        if (url === "/api/panic") {
          options.signal = AbortSignal.timeout(12e3);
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
      async function get(url) {
        const response = await fetch(url);
        const data = await response.json();
        if (!response.ok) {
          throw new Error(data.error ?? "Something went wrong");
        }
        return data;
      }
      function formatLength(seconds) {
        if (seconds === null) {
          return "\u2013";
        }
        const minutes = Math.floor(seconds / 60);
        const secs = Math.floor(seconds % 60);
        return minutes + ":" + String(secs).padStart(2, "0");
      }
      function noteName(note) {
        return NOTE_NAMES[note % 12] + (Math.floor(note / 12) - 1);
      }
      function works(count) {
        return count + (count === 1 ? " work" : " works");
      }
      function splitName(composer) {
        let name = composer ?? "";
        if (name.startsWith("[")) {
          name = "";
        }
        name = name.split(" \u2014 ")[0];
        const names = name === "" ? [] : name.split(" ");
        const surname = names.pop() ?? "";
        return [names.join(" "), surname];
      }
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
        for (const link of navLinks) {
          link.classList.toggle("active", link.dataset.tab === tab);
        }
        showMini();
        if (!panicked && changed && tab === "voicing") {
          loadVoicing();
        }
      }
      function showMini() {
        mini.hidden = currentTab === "now" || panicked || player.state === "idle" && !player.error;
      }
      window.addEventListener("hashchange", showScreens);
      for (const link of navLinks) {
        link.addEventListener("click", (event) => {
          if (panicked) {
            event.preventDefault();
            return;
          }
          showScreens();
        });
      }
      function makeSongRow(song) {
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
        row.addEventListener("click", () => playSong(song));
        return row;
      }
      function showSongs(list, songs) {
        list.replaceChildren();
        for (const song of songs) {
          list.appendChild(makeSongRow(song));
        }
        markPlayingRow();
      }
      async function search(query) {
        try {
          const response = await fetch("/api/songs?q=" + encodeURIComponent(query));
          if (!response.ok) {
            throw new Error("bad response");
          }
          const data = await response.json();
          if (query !== searchBox.value.trim()) {
            return;
          }
          showSongs(songList, data.songs);
          if (data.total === 0) {
            statusLine.textContent = "No songs match '" + query + "'";
          } else {
            statusLine.textContent = "Showing " + data.songs.length.toLocaleString() + " of " + data.total.toLocaleString() + " songs";
          }
        } catch {
          if (query !== searchBox.value.trim()) {
            return;
          }
          statusLine.textContent = "Couldn't load the library";
        }
      }
      var typingTimer;
      searchBox.addEventListener("input", () => {
        if (libraryView !== "songs") {
          showView("songs");
        }
        clearTimeout(typingTimer);
        typingTimer = setTimeout(() => search(searchBox.value.trim()), 250);
      });
      function showView(view) {
        libraryView = view;
        songsView.hidden = view !== "songs";
        composersView.hidden = view !== "composers";
        mineView.hidden = view !== "mine";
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
      for (const button of viewButtons) {
        button.addEventListener("click", () => showView(button.dataset.view ?? "songs"));
      }
      async function uploadFile(file) {
        if (file.size > 2 * 1024 * 1024) {
          uploadStatus.textContent = "The file is too big (2 MB max)";
          return;
        }
        uploadStatus.textContent = "Adding " + file.name + "\u2026";
        try {
          const response = await fetch("/api/songs/upload?name=" + encodeURIComponent(file.name), {
            method: "POST",
            body: file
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
      window.addEventListener("dragover", (event) => event.preventDefault());
      window.addEventListener("drop", (event) => event.preventDefault());
      async function loadMine(message = "") {
        try {
          const data = await get("/api/songs/personal");
          mineList.replaceChildren();
          for (const song of data.songs) {
            const row = makeSongRow(song);
            row.classList.add("mine");
            const edit = document.createElement("button");
            edit.className = "row-edit";
            edit.setAttribute("aria-label", "Edit " + song.title);
            edit.innerHTML = EDIT_ICON;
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
          mineStatus.textContent = e.message;
        }
      }
      function openEditor(row, song) {
        for (const old of mineList.querySelectorAll(".edit-row")) {
          old.remove();
        }
        const item = document.createElement("li");
        item.className = "edit-row";
        const form = document.createElement("form");
        form.className = "editor";
        form.innerHTML = '<label><span>Title</span><input name="title" maxlength="120" autocomplete="off" /></label><label><span>Composer</span><input name="composer" maxlength="120" autocomplete="off" /></label><div class="buttons"><button type="button" class="pill lacquer">Cancel</button><button type="submit" class="pill brass">Save</button></div><p class="error" role="alert"></p>';
        const titleBox = form.querySelector('[name="title"]');
        const composerBox = form.querySelector('[name="composer"]');
        const cancel = form.querySelector('[type="button"]');
        const problem = form.querySelector(".error");
        titleBox.value = song.title;
        composerBox.value = song.composer ?? "";
        cancel.addEventListener("click", () => item.remove());
        form.addEventListener("submit", async (event) => {
          event.preventDefault();
          try {
            const saved = await post("/api/songs/edit?music_id=" + song.music_id, {
              title: titleBox.value,
              composer: composerBox.value
            });
            if (currentSong && currentSong.music_id === saved.music_id) {
              currentSong = saved;
            }
            loadMine("Saved '" + saved.title + "'");
          } catch (e) {
            problem.textContent = e.message;
          }
        });
        item.appendChild(form);
        row.after(item);
        titleBox.focus();
      }
      function makeCard(given, surname, bottom) {
        const copy = card.cloneNode(true);
        copy.removeAttribute("id");
        copy.querySelector(".card-given").textContent = given;
        copy.querySelector(".card-surname").textContent = surname;
        copy.querySelector(".card-title").textContent = bottom;
        return copy;
      }
      async function loadComposers() {
        flowName.textContent = "Loading composers\u2026";
        try {
          const data = await get("/api/composers");
          composers = data.composers;
        } catch (e) {
          flowName.textContent = e.message;
          return;
        }
        flow.replaceChildren();
        flowCards = [];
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
      function moveFlow(index) {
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
        flowTimer = setTimeout(() => loadComposerSongs(composer), 150);
      }
      async function loadComposerSongs(composer) {
        const surname = splitName(composer.name)[1];
        try {
          const data = await get("/api/composer?name=" + encodeURIComponent(composer.name));
          if (composers[flowIndex] !== composer) {
            return;
          }
          flowHeader.textContent = surname + " \xB7 " + works(data.songs.length);
          showSongs(composerSongs, data.songs);
        } catch (e) {
          flowHeader.textContent = e.message;
        }
      }
      flowLeft.addEventListener("click", () => moveFlow(flowIndex - 1));
      flowRight.addEventListener("click", () => moveFlow(flowIndex + 1));
      flowSlider.addEventListener("input", () => moveFlow(Number(flowSlider.value)));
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
        if (Math.abs(moved) > 30) {
          swiped = true;
          moveFlow(flowIndex - Math.round(moved / 60));
        }
      });
      function showBoard(info) {
        const justConnected = info.connected && !board.connected;
        board = info;
        if (!info.connected) {
          keyTested = false;
          pedalTested = false;
        }
        app.classList.toggle("connected", info.connected);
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
            statusText.textContent = "Simulated piano \xB7 " + keys + " keys";
          } else if (keyBoards.length === 1) {
            statusText.textContent = "Board " + keyBoards[0].board_number + " \xB7 notes " + info.first_note + "\u2013" + info.last_note;
          } else {
            statusText.textContent = keyBoards.length + " boards \xB7 " + keys + " keys";
          }
          if (info.pedal) {
            statusText.textContent += " \xB7 pedal";
          }
          boardState.textContent = "Connected";
          boardNumber.textContent = info.simulated ? numbers + " \xB7 simulated" : numbers;
          boardPedal.textContent = info.pedal ? "Connected" : "Not found";
          boardConnect.textContent = "Reconnect";
          if (info.first_note !== null && info.last_note !== null) {
            boardNotes.textContent = info.first_note + " \u2013 " + info.last_note + "  \xB7  " + noteName(info.first_note) + " \u2013 " + noteName(info.last_note);
            if (info.first_note !== stripFirst || info.last_note !== stripLast) {
              buildKeyStrip(info.first_note, info.last_note);
            }
          } else {
            boardNotes.textContent = "\u2013";
          }
        } else {
          statusText.textContent = boardMessage || "Not connected";
          boardState.textContent = boardMessage || "Not connected";
          boardNumber.textContent = "\u2013";
          boardNotes.textContent = "\u2013";
          boardPedal.textContent = "\u2013";
          boardConnect.textContent = "Connect";
        }
        if (justConnected && currentTab === "voicing") {
          loadVoicing();
        }
      }
      async function connect() {
        const before = panicCount;
        keyTested = false;
        pedalTested = false;
        boardMessage = "";
        statusText.textContent = "Connecting\u2026";
        boardState.textContent = "Connecting\u2026";
        for (const button of [connectButton, boardConnect, reconnectButton]) {
          button.disabled = true;
        }
        try {
          const info = await post("/api/board/connect");
          if (before !== panicCount) {
            return;
          }
          showBoard(info);
          panicNote.textContent = "";
          panicked = false;
          document.querySelector("nav").inert = false;
          showScreens();
        } catch (e) {
          if (before !== panicCount) {
            return;
          }
          boardMessage = e.message;
          showBoard({ ...board, connected: false });
          panicNote.textContent = boardMessage;
        }
        for (const button of [connectButton, boardConnect, reconnectButton]) {
          button.disabled = false;
        }
      }
      async function panic() {
        if (panicButton.disabled) {
          return;
        }
        panicCount++;
        panicked = true;
        keyTested = false;
        pedalTested = false;
        document.querySelector("nav").inert = true;
        panicButton.disabled = true;
        connectButton.disabled = true;
        reconnectButton.disabled = true;
        const title = el("panicTitle");
        title.textContent = "Stopping\u2026";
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
      function buildKeyStrip(first, last) {
        stripFirst = first;
        stripLast = last;
        keyStrip.replaceChildren();
        keyStrip.classList.toggle("many", last - first > 30);
        for (let note = first; note <= last; note++) {
          const key = document.createElement("button");
          key.className = noteName(note).includes("#") ? "key sharp" : "key";
          key.dataset.note = String(note);
          key.setAttribute("aria-label", noteName(note));
          key.addEventListener("click", () => pickNote(note));
          keyStrip.appendChild(key);
        }
        pickNote(pickedNote);
      }
      function pickNote(note) {
        pickedNote = Math.min(Math.max(note, stripFirst), stripLast);
        noteNumber.textContent = String(pickedNote);
        noteNameText.textContent = noteName(pickedNote);
        for (const key of keyStrip.children) {
          const button = key;
          button.classList.toggle("picked", button.dataset.note === String(pickedNote));
        }
      }
      noteDown.addEventListener("click", () => pickNote(pickedNote - 1));
      noteUp.addEventListener("click", () => pickNote(pickedNote + 1));
      testButton.addEventListener("click", async () => {
        const name = pickedNote + " \xB7 " + noteName(pickedNote);
        keyCheckStatus.textContent = "Testing note " + name + "\u2026";
        try {
          await post("/api/board/test?note=" + pickedNote);
          keyCheckStatus.textContent = "Played note " + name;
        } catch (e) {
          keyCheckStatus.textContent = e.message;
        }
      });
      function showSliders() {
        strikeValue.textContent = strikeSlider.value;
        holdValue.textContent = holdSlider.value;
        pedalValue.textContent = pedalSlider.value;
      }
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
      function loadVoicing() {
        pickCalNote(calNote);
        loadPedal();
      }
      async function pickCalNote(note) {
        const first = board.first_note ?? 21;
        const last = board.last_note ?? 108;
        keyTested = false;
        calNote = Math.min(Math.max(note, first), last);
        calNumber.textContent = String(calNote);
        calName.textContent = noteName(calNote);
        setCalButtons();
        if (!board.connected || board.first_note === null) {
          calBoard.textContent = "\u2013";
          calStatus.textContent = "Connect the boards first";
          return;
        }
        const asked = calNote;
        calStatus.textContent = "";
        try {
          const data = await get("/api/key?note=" + asked);
          if (asked !== calNote) {
            return;
          }
          strikeSlider.value = String(data.strike);
          holdSlider.value = String(data.hold);
          calBoard.textContent = String(data.board);
          showSliders();
        } catch (e) {
          if (asked === calNote) {
            calBoard.textContent = "\u2013";
            calStatus.textContent = e.message;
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
          pedalStatus.textContent = e.message;
        }
      }
      calDown.addEventListener("click", () => pickCalNote(calNote - 1));
      calUp.addEventListener("click", () => pickCalNote(calNote + 1));
      calTest.addEventListener("click", async () => {
        const name = calNote + " \xB7 " + noteName(calNote);
        keyTested = false;
        calBusy = true;
        setCalButtons();
        calStatus.textContent = "Testing note " + name + "\u2026";
        try {
          await post("/api/key/test?note=" + calNote + "&strike=" + strikeSlider.value + "&hold=" + holdSlider.value);
          keyTested = !panicked;
          calStatus.textContent = "Tested note " + name + ", not saved yet";
        } catch (e) {
          calStatus.textContent = e.message;
          pickCalNote(calNote);
        }
        calBusy = false;
        setCalButtons();
      });
      calSave.addEventListener("click", async () => {
        keyTested = false;
        calBusy = true;
        setCalButtons();
        calStatus.textContent = "Saving\u2026";
        try {
          const data = await post("/api/key/save?note=" + calNote);
          calStatus.textContent = "Saved to board " + data.saved + " and read back";
        } catch (e) {
          calStatus.textContent = e.message;
        }
        calBusy = false;
        setCalButtons();
      });
      pedalTest.addEventListener("click", async () => {
        pedalTested = false;
        pedalBusy = true;
        setCalButtons();
        pedalStatus.textContent = "Testing the pedal\u2026";
        try {
          await post("/api/pedal/test?hold=" + pedalSlider.value);
          pedalTested = !panicked;
          pedalStatus.textContent = "Tested hold " + pedalSlider.value + ", not saved yet";
        } catch (e) {
          pedalStatus.textContent = e.message;
          loadPedal();
        }
        pedalBusy = false;
        setCalButtons();
      });
      pedalSave.addEventListener("click", async () => {
        pedalTested = false;
        pedalBusy = true;
        setCalButtons();
        pedalStatus.textContent = "Saving\u2026";
        try {
          await post("/api/pedal/save");
          pedalStatus.textContent = "Saved to the master and read back";
        } catch (e) {
          pedalStatus.textContent = e.message;
        }
        pedalBusy = false;
        setCalButtons();
      });
      async function playSong(song) {
        currentSong = song;
        nowError.textContent = "";
        location.hash = "now";
        try {
          showPlayer(await post("/api/play?music_id=" + song.music_id));
        } catch (e) {
          showPlayer(player);
          nowError.textContent = e.message;
        }
      }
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
          nowError.textContent = e.message;
        }
      }
      async function stopSong() {
        try {
          showPlayer(await post("/api/stop"));
        } catch (e) {
          nowError.textContent = e.message;
        }
      }
      async function seekTo(seconds) {
        if (player.state === "idle") {
          return;
        }
        seconds = Math.floor(Math.min(Math.max(seconds, 0), player.length - 0.1) * 10) / 10;
        try {
          showPlayer(await post("/api/seek?seconds=" + Math.max(seconds, 0)));
        } catch (e) {
          nowError.textContent = e.message;
        }
      }
      async function changeSpeed(step) {
        const next = Math.round((player.speed + step) * 10) / 10;
        try {
          showPlayer(await post("/api/speed?value=" + next));
        } catch (e) {
          nowError.textContent = e.message;
        }
      }
      playButton.addEventListener("click", playOrPause);
      miniPlay.addEventListener("click", playOrPause);
      stopButton.addEventListener("click", stopSong);
      miniStop.addEventListener("click", stopSong);
      slower.addEventListener("click", () => changeSpeed(-0.1));
      faster.addEventListener("click", () => changeSpeed(0.1));
      groove.addEventListener("click", (event) => {
        const box = groove.getBoundingClientRect();
        seekTo((event.clientX - box.left) / box.width * player.length);
      });
      function showCard(title, composer) {
        const [given, surname] = splitName(composer);
        card.querySelector(".card-given").textContent = given;
        card.querySelector(".card-surname").textContent = surname;
        card.querySelector(".card-title").textContent = title;
        const copy = card.cloneNode(true);
        copy.removeAttribute("id");
        mirror.replaceChildren(copy);
      }
      function markPlayingRow() {
        const playingId = player.state !== "idle" && player.music_id !== null ? String(player.music_id) : "";
        for (const row of document.querySelectorAll(".song")) {
          row.classList.toggle("playing", row.dataset.id === playingId);
        }
      }
      function showPlayer(status) {
        player = status;
        let title = status.title ?? "";
        if (currentSong && (status.state === "idle" || title === "")) {
          title = currentSong.title;
        }
        const composer = currentSong && currentSong.title === title ? currentSong.composer : null;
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
        speedText.textContent = status.speed.toFixed(1) + "\xD7";
        slower.disabled = status.speed <= 0.5;
        faster.disabled = status.speed >= 2;
        const playing = status.state === "playing";
        if (iconShows !== status.state) {
          iconShows = status.state;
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
        if (event.key === "Escape" && event.shiftKey) {
          event.preventDefault();
          panic();
          return;
        }
        if (panicked || event.metaKey || event.ctrlKey || event.altKey) {
          return;
        }
        const target = event.target;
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
      var failures = 0;
      var refreshing = false;
      async function refresh() {
        if (refreshing) {
          return;
        }
        refreshing = true;
        try {
          const info = await (await fetch("/api/board", { signal: AbortSignal.timeout(2e3) })).json();
          const status = await (await fetch("/api/player", { signal: AbortSignal.timeout(2e3) })).json();
          failures = 0;
          app.classList.remove("offline");
          showBoard(info);
          showPlayer(status);
          setCalButtons();
        } catch {
          failures++;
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
      setInterval(refresh, 500);
    }
  });
  require_main();
})();

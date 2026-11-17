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
      var NOTE_NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
      function el(id) {
        return document.getElementById(id);
      }
      var app = document.querySelector(".app");
      var navLinks = document.querySelectorAll(".nav a");
      var nowScreen = el("now");
      var libraryScreen = el("library");
      var keysScreen = el("keys");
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
      var progressFill = el("progressFill");
      var timePos = el("timePos");
      var timeLen = el("timeLen");
      var playButton = el("playButton");
      var stopButton = el("stopButton");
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
      var statusLine = el("statusLine");
      var songList = el("songList");
      var boardDot = el("boardDot");
      var boardState = el("boardState");
      var boardNumber = el("boardNumber");
      var boardNotes = el("boardNotes");
      var boardConnect = el("boardConnect");
      var noteNumber = el("noteNumber");
      var noteNameText = el("noteName");
      var noteDown = el("noteDown");
      var noteUp = el("noteUp");
      var keyStrip = el("keyStrip");
      var testButton = el("testButton");
      var keyCheckStatus = el("keyCheckStatus");
      var currentTab = "library";
      var panicked = false;
      var currentSong = null;
      var player = { state: "idle", title: null, position: 0, length: 0, error: null };
      var board = { connected: false, board_number: null, first_note: null, last_note: null, simulated: false };
      var boardMessage = "";
      var cardShows = "";
      var iconShows = "";
      var stripFirst = 21;
      var stripLast = 36;
      var pickedNote = 21;
      async function post(url) {
        const response = await fetch(url, { method: "POST" });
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
      function showScreens() {
        let tab = location.hash.slice(1);
        if (tab !== "now" && tab !== "library" && tab !== "keys") {
          tab = "library";
        }
        currentTab = tab;
        nowScreen.hidden = panicked || tab !== "now";
        libraryScreen.hidden = panicked || tab !== "library";
        keysScreen.hidden = panicked || tab !== "keys";
        panicScreen.hidden = !panicked;
        for (const link of navLinks) {
          link.classList.toggle("active", link.dataset.tab === tab);
        }
        showMini();
      }
      function showMini() {
        mini.hidden = currentTab === "now" || panicked || player.state === "idle" && !player.error;
      }
      window.addEventListener("hashchange", showScreens);
      for (const link of navLinks) {
        link.addEventListener("click", () => {
          panicked = false;
          showScreens();
        });
      }
      function showSongs(songs) {
        songList.replaceChildren();
        for (const song of songs) {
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
          songList.appendChild(row);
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
          showSongs(data.songs);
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
        clearTimeout(typingTimer);
        typingTimer = setTimeout(() => search(searchBox.value.trim()), 250);
      });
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
            searchBox.value = data.title;
            search(data.title);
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
      function showBoard(info) {
        board = info;
        app.classList.toggle("connected", info.connected);
        for (const dot of [headerDot, boardDot]) {
          dot.classList.toggle("ok", info.connected);
          dot.classList.toggle("err", !info.connected && boardMessage !== "");
        }
        if (info.connected && info.first_note !== null && info.last_note !== null) {
          const keys = info.last_note - info.first_note + 1;
          if (info.simulated) {
            statusText.textContent = "Simulated piano \xB7 " + keys + " keys";
            boardNumber.textContent = "Simulated";
          } else {
            statusText.textContent = "Board " + info.board_number + " \xB7 notes " + info.first_note + "\u2013" + info.last_note;
            boardNumber.textContent = String(info.board_number);
          }
          boardState.textContent = "Connected";
          boardNotes.textContent = info.first_note + " \u2013 " + info.last_note + "  \xB7  " + noteName(info.first_note) + " \u2013 " + noteName(info.last_note);
          boardConnect.textContent = "Reconnect";
          if (info.first_note !== stripFirst || info.last_note !== stripLast) {
            buildKeyStrip(info.first_note, info.last_note);
          }
        } else {
          statusText.textContent = boardMessage || "Not connected";
          boardState.textContent = boardMessage || "Not connected";
          boardNumber.textContent = "\u2013";
          boardNotes.textContent = "\u2013";
          boardConnect.textContent = "Connect";
        }
      }
      async function connect() {
        boardMessage = "";
        statusText.textContent = "Connecting\u2026";
        boardState.textContent = "Connecting\u2026";
        for (const button of [connectButton, boardConnect, reconnectButton]) {
          button.disabled = true;
        }
        try {
          showBoard(await post("/api/board/connect"));
          panicNote.textContent = "";
          panicked = false;
          showScreens();
        } catch (e) {
          boardMessage = e.message;
          showBoard({ ...board, connected: false });
          panicNote.textContent = boardMessage;
        }
        for (const button of [connectButton, boardConnect, reconnectButton]) {
          button.disabled = false;
        }
      }
      async function panic() {
        panicked = true;
        showScreens();
        panicPill.classList.add("pending");
        boardMessage = "Panic: all outputs off";
        try {
          showBoard(await post("/api/panic"));
        } catch {
          statusText.textContent = "Couldn't reach the server";
        }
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
      playButton.addEventListener("click", playOrPause);
      miniPlay.addEventListener("click", playOrPause);
      stopButton.addEventListener("click", stopSong);
      miniStop.addEventListener("click", stopSong);
      function showCard(title, composer) {
        let name = composer ?? "";
        if (name.startsWith("[")) {
          name = "";
        }
        name = name.split(" \u2014 ")[0];
        const names = name === "" ? [] : name.split(" ");
        const surname = names.pop() ?? "";
        card.querySelector(".card-given").textContent = names.join(" ");
        card.querySelector(".card-surname").textContent = surname;
        card.querySelector(".card-title").textContent = title;
        const copy = card.cloneNode(true);
        copy.removeAttribute("id");
        mirror.replaceChildren(copy);
      }
      function markPlayingRow() {
        const playingId = player.state !== "idle" && currentSong ? String(currentSong.music_id) : "";
        for (const row of songList.children) {
          const item = row;
          item.classList.toggle("playing", item.dataset.id === playingId);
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
        const fraction = status.length > 0 ? Math.min(status.position / status.length, 1) : 0;
        progressFill.style.width = fraction * 100 + "%";
        miniBar.style.width = fraction * 100 + "%";
        timePos.textContent = formatLength(status.position);
        timeLen.textContent = formatLength(status.length);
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
        if (event.metaKey || event.ctrlKey || event.altKey) {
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
          panicked = false;
          showScreens();
          searchBox.focus();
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
      buildKeyStrip(stripFirst, stripLast);
      showPlayer(player);
      search("");
      refresh();
      setInterval(refresh, 500);
    }
  });
  require_main();
})();

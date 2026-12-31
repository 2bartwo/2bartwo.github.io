// A little music box, played by the browser itself: no audio files.
// "Auld Lang Syne" and "We Wish You a Merry Christmas", both public domain.
(function musicBox() {
  const AudioCtx = window.AudioContext || window.webkitAudioContext;

  // [note, beats]; null is a rest
  const AULD_VERSE = [
    ["F4", 1.5], ["F4", 0.5], ["F4", 1], ["A4", 1], ["G4", 1.5], ["F4", 0.5], ["G4", 1], ["A4", 1],
    ["F4", 1.5], ["F4", 0.5], ["A4", 1], ["C5", 1], ["D5", 3], ["D5", 1],
    ["C5", 1.5], ["A4", 0.5], ["A4", 1], ["F4", 1], ["G4", 1.5], ["F4", 0.5], ["G4", 1], ["A4", 1],
    ["F4", 1.5], ["D4", 0.5], ["D4", 1], ["C4", 1], ["F4", 3], ["D5", 1],
  ];
  const AULD_CHORUS = [
    ["C5", 1.5], ["A4", 0.5], ["A4", 1], ["F4", 1], ["G4", 1.5], ["F4", 0.5], ["G4", 1], ["D5", 1],
    ["C5", 1.5], ["A4", 0.5], ["A4", 1], ["C5", 1], ["D5", 3], ["D5", 1],
    ["C5", 1.5], ["A4", 0.5], ["A4", 1], ["F4", 1], ["G4", 1.5], ["F4", 0.5], ["G4", 1], ["A4", 1],
    ["F4", 1.5], ["D4", 0.5], ["D4", 1], ["C4", 1], ["F4", 3], [null, 1],
  ];
  const WISH = [
    ["F4", 1], ["F4", 0.5], ["G4", 0.5], ["F4", 0.5], ["E4", 0.5], ["D4", 1], ["D4", 1], ["D4", 1],
    ["G4", 1], ["G4", 0.5], ["A4", 0.5], ["G4", 0.5], ["F4", 0.5], ["E4", 1], ["C4", 1], ["C4", 1],
    ["A4", 1], ["A4", 0.5], ["A#4", 0.5], ["A4", 0.5], ["G4", 0.5], ["F4", 1], ["D4", 1], ["C4", 0.5], ["C4", 0.5],
    ["D4", 1], ["G4", 1], ["E4", 1], ["F4", 2], [null, 1],
  ];

  const CHORDS = {
    F: ["F3", "C4", "A3"],
    C: ["C3", "G3", "E4"],
    Bb: ["A#2", "F3", "D4"],
    G: ["G2", "D3", "B3"],
    A: ["A2", "E3", "C#4"],
    Dm: ["D3", "A3", "F4"],
  };

  // pickup = beats before the first full bar
  const SONGS = {
    verse: { notes: AULD_VERSE, pickup: ["C4", 1], bar: 4, beat: 0.62, chords: "F C F Bb F C Bb F".split(" ") },
    chorus: { notes: AULD_CHORUS, pickup: null, bar: 4, beat: 0.62, chords: "F C F Bb F C Bb F".split(" ") },
    wish: { notes: WISH, pickup: ["C4", 1], bar: 3, beat: 0.46, chords: "F Bb G C A Dm C F".split(" ") },
  };
  const ORDER = ["verse", "chorus", "wish"];

  const STEPS = { C: 0, "C#": 1, D: 2, E: 4, F: 5, G: 7, A: 9, "A#": 10, B: 11 };
  const hertz = (name) => {
    const [, step, octave] = name.match(/^([A-G]#?)(\d)$/);
    return 440 * Math.pow(2, (STEPS[step] - 9) / 12 + (Number(octave) - 4));
  };

  // every event of one song, in seconds from its start
  function score(song) {
    const events = [];
    let time = 0;
    if (song.pickup) {
      events.push({ at: 0, freq: hertz(song.pickup[0]) * 2, level: 0.22 });
      time = song.pickup[1] * song.beat;
    }
    const firstBar = time;
    for (const [note, beats] of song.notes) {
      if (note) events.push({ at: time, freq: hertz(note) * 2, level: 0.24 });
      time += beats * song.beat;
    }
    song.chords.forEach((chord, bar) => {
      const start = firstBar + bar * song.bar * song.beat;
      // a slow broken chord under the tune
      for (let i = 0; i < song.bar; i++) {
        const tone = CHORDS[chord][[0, 1, 2, 1][i]];
        events.push({ at: start + i * song.beat, freq: hertz(tone), level: i ? 0.07 : 0.11 });
      }
    });
    events.sort((a, b) => a.at - b.at);
    return { events, length: time + song.beat * 1.5 };
  }

  function room(context) {
    const length = Math.floor(context.sampleRate * 2.4);
    const impulse = context.createBuffer(2, length, context.sampleRate);
    for (let channel = 0; channel < 2; channel++) {
      const data = impulse.getChannelData(channel);
      for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, 3);
    }
    const reverb = context.createConvolver();
    reverb.buffer = impulse;
    return reverb;
  }

  // one struck metal tine: a few partials, the high ones dying first
  function tine(context, out, freq, when, level) {
    [[1, 1, 2.2], [2, 0.22, 1.1], [3.01, 0.09, 0.6], [5.4, 0.04, 0.18]].forEach(([ratio, share, ring]) => {
      const tone = context.createOscillator();
      const envelope = context.createGain();
      tone.frequency.value = freq * ratio;
      envelope.gain.setValueAtTime(0, when);
      envelope.gain.linearRampToValueAtTime(level * share, when + 0.006);
      envelope.gain.exponentialRampToValueAtTime(0.0001, when + ring);
      tone.connect(envelope).connect(out);
      tone.start(when);
      tone.stop(when + ring + 0.05);
    });
  }

  let context;
  let master;
  let input;
  let button;
  let playing = false;
  let muted = false;
  let song = 0;
  let current;
  let startedAt = 0;
  let cursor = 0;
  const VOLUME = 0.55;

  function unlock() {
    if (!AudioCtx) return;
    if (!context) {
      context = new AudioCtx();
      master = context.createGain();
      master.gain.value = 0;
      const squash = context.createDynamicsCompressor();
      master.connect(squash).connect(context.destination);
      input = context.createGain();
      const reverb = room(context);
      const wet = context.createGain();
      wet.gain.value = 0.32;
      input.connect(master);
      input.connect(reverb).connect(wet).connect(master);
    }
    if (context.state !== "running") context.resume();
  }

  function cue(name, when) {
    current = score(SONGS[name]);
    startedAt = when;
    cursor = 0;
  }

  // schedule a second and a half ahead
  function pump() {
    if (context.state !== "running") return;
    const horizon = context.currentTime + 1.5;
    for (;;) {
      if (cursor >= current.events.length) {
        if (startedAt + current.length > horizon) return;
        song = (song + 1) % ORDER.length;
        cue(ORDER[song], Math.max(startedAt + current.length, context.currentTime));
      }
      const event = current.events[cursor];
      const when = startedAt + event.at;
      if (when > horizon) return;
      if (when >= context.currentTime - 0.1) tine(context, input, event.freq, Math.max(when, context.currentTime), event.level);
      cursor += 1;
    }
  }

  function volume(level, seconds) {
    master.gain.cancelScheduledValues(context.currentTime);
    master.gain.setTargetAtTime(level, context.currentTime, seconds / 3);
  }

  function showButton() {
    button = document.createElement("button");
    button.type = "button";
    button.className = "sound";
    button.textContent = "[ ♪ açık ]";
    button.addEventListener("click", () => {
      muted = !muted;
      unlock();
      volume(muted ? 0 : VOLUME, 0.4);
      button.textContent = muted ? "[ ♪ kapalı ]" : "[ ♪ açık ]";
    });
    document.body.appendChild(button);
  }

  function play() {
    unlock();
    if (!context || playing) return;
    playing = true;
    cue(ORDER[song], context.currentTime + 0.3);
    volume(VOLUME, 2.5);
    pump();
    setInterval(pump, 250);
    showButton();
  }

  document.addEventListener("visibilitychange", () => {
    if (!context) return;
    if (document.hidden) context.suspend();
    else context.resume();
  });

  window.Music = {
    unlock,
    play,
    // after a refresh there is no password to type, so the first touch starts it
    playOnTouch() {
      document.addEventListener("pointerdown", play, { once: true });
    },
    // the closing: the chorus again, a bit louder
    celebrate() {
      if (!playing) return;
      volume(0, 0.3);
      setTimeout(() => {
        song = ORDER.indexOf("chorus");
        cue("chorus", context.currentTime + 0.1);
        if (!muted) volume(VOLUME * 1.35, 1.5);
        pump();
      }, 450);
    },
  };
})();

(function gate() {
  // SHA-256 of the two passwords, so they are not readable in the source.
  const ONCE = "441ab883cd8646d5b8c401d40c883f02eaf7d674cc8b2e13cd11024c1bede0f5"; // works a single time
  const ALWAYS = "72adb27f34f6be67326fb4c9d24b86ef2ac4f65350924fcdbbd24268c12aa236"; // Bartu's, unlimited

  // A shared counter: whoever gets 1 back is the first and only user.
  const COUNTER = "https://abacus.jasoncameron.dev/hit/miram-yilbasi/";
  const SESSION = "miram-yilbasi-giris"; // survives a refresh, not a closed tab

  // crypto.subtle only exists on https (and localhost)
  if (location.protocol === "http:" && !/^(localhost|127\.)/.test(location.hostname)) {
    location.replace(location.href.replace(/^http:/, "https:"));
    return;
  }

  // capitals, spaces and Turkish letters don't matter: "Eşşek" and "essek" are the same
  const normalize = (value) =>
    value
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/ı/g, "i")
      .toLowerCase()
      .replace(/\s+/g, "");

  async function sha(text) {
    const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
    return Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, "0")).join("");
  }

  async function check(value) {
    const password = normalize(value);
    const hash = await sha(password);
    if (hash === ALWAYS) return "ok";
    if (hash !== ONCE) return "wrong";
    // the counter's name needs the password itself, so the source alone can't use it up
    const id = (await sha(`sayac:${password}`)).slice(0, 40);
    try {
      const response = await fetch(COUNTER + id, { cache: "no-store" });
      if (!response.ok) return "offline";
      return (await response.json()).value === 1 ? "ok" : "used";
    } catch {
      return "offline";
    }
  }

  const MESSAGES = {
    wrong: "olmadı, bir daha dene",
    used: "bu şifre daha önce kullanılmış",
    offline: "bağlanamadım, tekrar dene",
  };

  window.Gate = {
    open(onUnlock) {
      const root = document.getElementById("gate");
      if (sessionStorage.getItem(SESSION)) {
        window.Music?.playOnTouch();
        onUnlock();
        return;
      }
      const form = document.getElementById("gate-form");
      const input = document.getElementById("gate-input");
      const note = document.getElementById("gate-note");
      let busy = false;

      root.hidden = false;
      gsap.from(root, { autoAlpha: 0, y: 14, duration: 0.8, ease: "power2.out" });

      form.addEventListener("submit", async (event) => {
        event.preventDefault();
        if (busy || !input.value.trim()) return;
        busy = true;
        window.Music?.unlock(); // browsers only allow sound from inside a tap
        note.textContent = "...";
        const result = await check(input.value);
        if (result !== "ok") {
          busy = false;
          note.textContent = MESSAGES[result];
          gsap.fromTo(form, { x: -9 }, { x: 0, duration: 0.5, ease: "elastic.out(1, 0.25)" });
          return;
        }
        sessionStorage.setItem(SESSION, "1");
        window.Music?.play();
        note.textContent = "";
        input.blur();
        gsap.to(root, {
          autoAlpha: 0,
          scale: 0.92,
          duration: 0.6,
          ease: "power2.in",
          onComplete: () => {
            root.hidden = true;
            onUnlock();
          },
        });
      });
    },
  };
})();

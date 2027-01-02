(function gate() {
  // SHA-256 of the password, so it is not readable in the source.
  const PASSWORD = "b0612835cedb09d75d55d7c5c4a0540dec5c52926b389914305f5edcbe8bf236";
  const SESSION = "miram-yilbasi-giris"; // survives a refresh, not a closed tab

  // crypto.subtle only exists on https (and localhost)
  if (location.protocol === "http:" && !/^(localhost|127\.)/.test(location.hostname)) {
    location.replace(location.href.replace(/^http:/, "https:"));
    return;
  }

  // capitals, spaces and Turkish letters don't matter: "Miramaözel" and "miramaozel" are the same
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
    return (await sha(normalize(value))) === PASSWORD;
  }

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
        if (!(await check(input.value))) {
          busy = false;
          note.textContent = "girmek için izin almalısın bebeğim";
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

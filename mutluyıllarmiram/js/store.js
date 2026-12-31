(function addressStore() {
  // The address is mailed to Bartu through FormSubmit (no server of our own).
  const ENDPOINT = "https://formsubmit.co/ajax/bartwosama@gmail.com";
  const KEY = "miram-yilbasi-adres";
  const SENT = "miram-yilbasi-adres-gonderildi";

  function remember(key, value) {
    try {
      localStorage.setItem(key, value);
    } catch {
      /* private mode: nothing to keep */
    }
  }

  async function send(address) {
    try {
      const response = await fetch(ENDPOINT, {
        method: "POST",
        keepalive: true,
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          _subject: "Miram adresini yazdı <3",
          _captcha: "false",
          _template: "box",
          adres: address,
          tarih: new Date().toLocaleString("tr-TR"),
        }),
      });
      // a 200 can still say success: "false" (for example before activation)
      const delivered = response.ok && String((await response.json()).success) === "true";
      if (delivered) remember(SENT, address);
      return delivered;
    } catch {
      return false;
    }
  }

  window.AddressStore = {
    save(address) {
      remember(KEY, address);
      return send(address);
    },
  };

  // Retry anything that was typed but never got through.
  try {
    const waiting = localStorage.getItem(KEY);
    if (waiting && waiting !== localStorage.getItem(SENT)) send(waiting);
  } catch {
    /* storage unavailable */
  }
})();

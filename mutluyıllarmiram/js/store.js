(function addressStore() {
  // The address is mailed to Bartu through Web3Forms (no server of our own).
  // The access key can only send mail to its owner, so it is safe to publish.
  const ACCESS_KEY = "372ecd85-eb32-40be-be97-fb444d747ce3";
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
    if (!ACCESS_KEY) return false; // kept in localStorage and retried later
    try {
      const response = await fetch("https://api.web3forms.com/submit", {
        method: "POST",
        keepalive: true,
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          access_key: ACCESS_KEY,
          subject: "Miram adresini yazdı <3",
          adres: address,
          tarih: new Date().toLocaleString("tr-TR"),
        }),
      });
      const delivered = response.ok && (await response.json()).success === true;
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

const $ = (id) => document.getElementById(id);
const moonCopy = $("moon-copy");
const heart = $("heart");
const gift = $("gift");
const address = $("address");
const form = $("address-form");
const input = $("address-input");
const desk = $("desk");
const envelope = $("envelope");
const flap = $("flap");
const sheet = $("sheet");
const letter = $("letter");
const paper = $("paper");
const letterText = $("letter-text");
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const scene = window.NightScene;
const t = (seconds) => (reduceMotion ? 0.01 : seconds);

const MESSAGE = [
  "miram",
  "",
  "nice mutlu seneleri birlikte geçirelim",
  "seni çok seviyorum",
  "",
  "seni düşünerek bir şeyler yapmaya çalıştım",
  "umarım mutlu olmuşsundur",
  "",
  "şuan birbirimizden uzakta olsakta",
  "kalplerimiz hep yan yana olsun",
  "",
  "benim için çok değerlisin",
  "ve seni çok seviyorum",
  "",
  "mutlu yıllar <3",
].join("\n");

let started = false;
let giftReady = false;
let opened = false;
let typingTimer = 0;

gsap.set(heart, { autoAlpha: 0, y: 8, scale: 0.86 });
gsap.set(address, { autoAlpha: 0, y: 24 });
$("letter-full").textContent = MESSAGE;

scene.onLayout(({ heartTop, gift: box }) => {
  moonCopy.style.top = `${heartTop}px`;
  Object.assign(gift.style, {
    left: `${box.left}px`,
    top: `${box.top}px`,
    width: `${box.width}px`,
    height: `${box.height}px`,
  });
});

function beat(element) {
  if (reduceMotion) return;
  gsap.timeline({ repeat: -1, repeatDelay: 0.65 })
    .to(element, { scale: 1.16, duration: 0.14, ease: "power2.out" })
    .to(element, { scale: 1, duration: 0.18, ease: "power2.in" })
    .to(element, { scale: 1.1, duration: 0.12, ease: "power2.out" })
    .to(element, { scale: 1, duration: 0.3, ease: "power2.in" });
}

function showMoonIntro() {
  const tl = gsap.timeline();
  tl.to(scene.state, { reveal: 1, duration: t(1.8), ease: "power1.inOut" });
  tl.to(scene.state, { write: 1, duration: t(2.8), ease: "sine.inOut" }, "-=0.6");
  tl.add(() => {
    heart.hidden = false;
    scene.shootingStar();
  });
  tl.to(heart, { autoAlpha: 1, y: 0, scale: 1, duration: t(0.6), ease: "back.out(2)" });
  tl.add(() => beat(heart.firstElementChild));
}

function startScene() {
  if (started) return;
  started = true;
  document.body.dataset.scene = "pullback";
  heart.disabled = true;

  const tl = gsap.timeline();
  tl.to(moonCopy, { autoAlpha: 0, duration: t(0.4), ease: "power1.out" }, 0);
  tl.to(scene.state, { textAlpha: 0, duration: t(0.7), ease: "power1.out" }, 0);
  tl.to(scene.state, { pull: 1, duration: t(3.6), ease: "power3.inOut" }, t(0.2));
  tl.to(scene.state, { city: 1, duration: t(2.4), ease: "power2.out" }, t(1.3));
  tl.add(() => {
    document.body.dataset.scene = "tree";
  });
  tl.to(scene.state, { tree: 1, duration: t(4.2), ease: "sine.inOut" }, "-=0.2");
  // from here on a shooting star comes by now and then and writes "mira"
  tl.add(() => {
    scene.state.writer = 1;
  }, "-=1.6");
  tl.add(showGift, "+=0.4");
}

function showGift() {
  if (giftReady) return;
  giftReady = true;
  document.body.dataset.scene = "gift";
  gift.hidden = false;
  gsap.to(scene.state, { gift: 1, duration: t(1), ease: "bounce.out" });
}

function openGift() {
  if (document.body.dataset.scene !== "gift") return;
  document.body.dataset.scene = "address";
  address.hidden = false;
  gsap.to(scene.state, { hint: 0, duration: t(0.3) });
  gsap.to(address, {
    autoAlpha: 1,
    y: 0,
    duration: t(0.6),
    ease: "power3.out",
    onComplete: () => input.focus({ preventScroll: true }),
  });
}

function sendAddress(value) {
  window.AddressStore.save(value);
  document.body.dataset.scene = "desk";
  input.blur();
  gift.hidden = true;

  const flying = $("send").firstElementChild;
  const tl = gsap.timeline();
  tl.to(flying, { y: -140, scale: 2.2, autoAlpha: 0, duration: t(0.9), ease: "power2.in" });
  tl.to(address, { autoAlpha: 0, y: 30, duration: t(0.4), ease: "power2.in" }, "-=0.45");
  tl.add(() => {
    address.hidden = true;
    desk.hidden = false;
    scene.shootingStar();
  });
  tl.to(scene.state, { focus: 1, duration: t(1.8), ease: "power3.inOut" });
  tl.from(".table-art", { autoAlpha: 0, y: 60, duration: t(0.7), ease: "power3.out" }, "-=1");
  tl.from(envelope, { autoAlpha: 0, y: -220, rotation: -14, duration: t(1.1), ease: "bounce.out" }, "-=0.3");
  tl.from(".tap", { autoAlpha: 0, duration: t(0.4) });
  tl.add(() => {
    envelope.disabled = false;
    envelope.focus({ preventScroll: true });
    if (reduceMotion) return;
    gsap.to(envelope, { y: -7, duration: 1.1, ease: "sine.inOut", yoyo: true, repeat: -1 });
    gsap.to(".tap", { y: 6, duration: 0.55, ease: "sine.inOut", yoyo: true, repeat: -1 });
  });
}

function typeLetter() {
  let index = 0;
  const write = () => {
    index += 1;
    letterText.textContent = MESSAGE.slice(0, index);
    paper.scrollTop = paper.scrollHeight;
    if (index >= MESSAGE.length) {
      finishLetter();
      return;
    }
    const last = MESSAGE[index - 1];
    // uneven timing, the way a person types
    const wait = last === "\n" ? 260 : last === " " ? 75 : 32 + Math.random() * 58;
    typingTimer = setTimeout(write, wait);
  };
  if (reduceMotion) {
    finishLetter();
    return;
  }
  typingTimer = setTimeout(write, 350);
}

function finishLetter() {
  clearTimeout(typingTimer);
  letterText.textContent = MESSAGE;
  letter.classList.add("done");
  const seal = $("seal");
  gsap.to(seal, {
    autoAlpha: 1,
    duration: t(0.6),
    onStart: () => {
      paper.scrollTop = paper.scrollHeight;
    },
    onComplete: () => beat(seal.firstElementChild),
  });
  scene.shootingStar();
}

// every letter on the paper, with where it is on screen
function letterCharacters() {
  const node = letterText.firstChild;
  if (!node) return [];
  const range = document.createRange();
  const size = parseFloat(getComputedStyle(letterText).fontSize);
  const found = [];
  for (let i = 0; i < node.length; i++) {
    const glyph = node.textContent[i];
    if (!glyph.trim()) continue;
    range.setStart(node, i);
    range.setEnd(node, i + 1);
    const box = range.getBoundingClientRect();
    found.push({ glyph, x: box.left + box.width / 2, y: box.top + box.height / 2, size });
  }
  return found;
}

// The closing: the letter turns into stars, everything else leaves,
// and only the moon and the sky stay behind one last line.
function closeStory() {
  if (document.body.dataset.scene !== "letter") return;
  document.body.dataset.scene = "finale";
  const seal = $("seal");
  seal.disabled = true;

  const box = seal.firstElementChild.getBoundingClientRect();
  scene.heartBurst(box.left + box.width / 2, box.top + box.height / 2);
  scene.scatter(letterCharacters());
  scene.state.writer = 0;
  gsap.set(letterText, { autoAlpha: 0 });
  window.Music?.celebrate();

  const tl = gsap.timeline();
  const at = (seconds) => t(seconds);
  tl.to(letter, { autoAlpha: 0, scale: 1.08, duration: t(0.8), ease: "power2.in" }, at(0.15));
  tl.add(() => scene.shower(7), at(0.5));
  tl.to(scene.state, { focus: 0, duration: t(1.4), ease: "power2.inOut" }, at(0.8));
  tl.to(scene.state, { gift: 0, duration: t(0.8), ease: "power2.in" }, at(2.2));
  tl.to(scene.state, { tree: 0, duration: t(2.4), ease: "sine.inOut" }, at(2.4));
  tl.to(scene.state, { city: 0, duration: t(2.2), ease: "power2.in" }, at(3.4));
  tl.to(scene.state, { pull: 0, duration: t(3.8), ease: "power3.inOut" }, at(4.2));
  tl.to(scene.state, { dim: 1, duration: t(2.6), ease: "sine.inOut" }, at(5.2));
  tl.add(() => scene.fireworks(), at(6.2));
  tl.to(scene.state, { end: 1, duration: t(4.4), ease: "sine.inOut" }, at(7.2));
  tl.add(() => {
    letter.hidden = true;
  }, at(1.2));
}

function openEnvelope() {
  if (opened || envelope.disabled) return;
  opened = true;
  document.body.dataset.scene = "letter";
  gsap.killTweensOf([envelope, ".tap"]);

  const tl = gsap.timeline();
  tl.to(".tap", { autoAlpha: 0, duration: t(0.2) });
  tl.to(envelope, { y: 0, scale: 1.08, duration: t(0.45), ease: "back.out(2)" }, 0);
  tl.add(() => envelope.classList.add("open"));
  tl.fromTo(flap, { scaleY: 0, autoAlpha: 0 }, { scaleY: 1, autoAlpha: 1, duration: t(0.55), ease: "power2.out" });
  tl.fromTo(sheet, { y: 0, autoAlpha: 0 }, { y: () => -sheet.offsetHeight * 0.95, autoAlpha: 1, duration: t(1.1), ease: "power2.inOut" });
  tl.add(unfoldLetter, "+=0.2");
}

// the sheet that left the envelope grows into the letter, from where it is
function unfoldLetter() {
  letter.hidden = false;
  const from = sheet.getBoundingClientRect();
  const to = paper.getBoundingClientRect();
  gsap.set(sheet, { autoAlpha: 0 });
  gsap.fromTo(
    paper,
    {
      x: from.left + from.width / 2 - (to.left + to.width / 2),
      y: from.top + from.height / 2 - (to.top + to.height / 2),
      scale: from.width / to.width,
    },
    { x: 0, y: 0, scale: 1, duration: t(1.1), ease: "power3.inOut", onComplete: typeLetter }
  );
  gsap.to(desk, { autoAlpha: 0, duration: t(0.8), ease: "power1.in" });
}

heart.addEventListener("click", startScene);
gift.addEventListener("click", openGift);
envelope.addEventListener("click", openEnvelope);
$("seal").addEventListener("click", closeStory);

// Tapping the paper shows the whole letter at once.
paper.addEventListener("click", () => {
  if (!letter.classList.contains("done")) finishLetter();
});

form.addEventListener("submit", (event) => {
  event.preventDefault();
  if (document.body.dataset.scene !== "address") return;
  const value = input.value.trim();
  if (!value) {
    input.focus();
    return;
  }
  sendAddress(value);
});

scene.ready.then(() => window.Gate.open(() => gsap.delayedCall(reduceMotion ? 0 : 0.4, showMoonIntro)));

// Nurkan karhukainen: vaihtaa silloin tällöin asentoa ja kysyy, mitä mieltä sivusta ollaan.
(() => {
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const bug = document.createElement("button");
  bug.id = "mascot"; bug.type = "button"; bug.setAttribute("aria-label", "Tell us what you think");
  const img = Object.assign(document.createElement("img"), { src: "assets/tardigrada-merkki.svg", alt: "", width: 52, height: 35 });
  bug.appendChild(img);

  const card = document.createElement("div");
  card.id = "mascot-card"; card.hidden = true; card.setAttribute("role", "dialog");
  const text = Object.assign(document.createElement("p"), { textContent: "Hi, I am the tardigrade. What do you think of this site? Tell us." });
  const link = Object.assign(document.createElement("a"), { textContent: "Tell us what you think →", href: "mailto:hello@atman.fit?subject=What%20I%20think%20of%20your%20site" });
  card.append(text, link);
  document.body.append(bug, card);

  // desktop: vasen alakulma. Puhelin: oikea yläkulma otsikon alla.
  const header = document.querySelector("header.site");
  function place() {
    const phone = innerWidth <= 900;
    bug.classList.toggle("top", phone);
    bug.style.top = phone ? `${Math.max(6, (header ? header.getBoundingClientRect().bottom : 0) + 6)}px` : "";
    card.classList.toggle("top", phone);
    card.style.top = phone ? `${Math.max(6, (header ? header.getBoundingClientRect().bottom : 0) + 6) + 44}px` : "";
  }
  place(); addEventListener("scroll", place, { passive: true }); addEventListener("resize", place);

  bug.onclick = e => { e.stopPropagation(); card.hidden = !card.hidden; };
  addEventListener("click", e => { if (!card.contains(e.target)) card.hidden = true; });
  addEventListener("keydown", e => { if (e.key === "Escape") card.hidden = true; });

  // satunnainen asento: hyppy, kallistus, käännös tai venytys
  if (calm) return;
  const poses = ["hop", "tilt", "turn", "stretch"];
  let turned = false;
  (function next() {
    setTimeout(() => {
      const pose = poses[Math.floor(Math.random() * poses.length)];
      if (pose === "turn") { turned = !turned; bug.classList.toggle("flip", turned); }
      else { bug.classList.add(pose); setTimeout(() => bug.classList.remove(pose), 1300); }
      next();
    }, 4000 + Math.random() * 4000);
  })();
})();

// Esittely on kiinni, kunnes sitä pyydetään: summarysta tai linkistä #tardigrade.
(() => {
  const fellow = document.querySelector("details.fellow");
  if (!fellow) return;
  const open = () => { fellow.open = true; };
  if (location.hash === "#tardigrade") open();
  addEventListener("hashchange", () => { if (location.hash === "#tardigrade") open(); });
  addEventListener("click", e => { if (e.target.closest('a[href$="#tardigrade"]')) open(); }, true);
})();

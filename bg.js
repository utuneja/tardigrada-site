// Koristetausta: kuvitteellinen 3D-kartta, jossa karhukainen kulkee säiettä pitkin paikasta toiseen.
// Jokainen pysähdys on piste avaruudessa, johon jokin tieto kuuluu.
(() => {
  const cv = document.createElement("canvas");
  cv.id = "hexbg"; cv.setAttribute("aria-hidden", "true");
  document.body.prepend(cv);
  const c = cv.getContext("2d");
  const fx = document.createElement("canvas");             // tietokortin kerros: sisällön päällä, ei himmennystä
  fx.setAttribute("aria-hidden", "true");
  fx.style.cssText = "position:fixed;inset:0;width:100vw;height:100vh;z-index:5;pointer-events:none";
  document.body.appendChild(fx);
  const top = fx.getContext("2d");
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const SQ = 0.55, BLOCK = 120, STREET = 22;
  const sport = document.body.dataset.theme === "sport";      // Atman-sivu: treeniteema
  const obj = document.body.dataset.theme === "objopen";      // Objopen-sivu: mukana puhekupla
  const KINDS = sport ? ["shoe", "dumbbell", "bottle", "heart", "chat", "medal"]
    : ["document", "sensor", "inspection", "equipment", "incident", "photo", "tree", "drone"];
  if (obj) KINDS.splice(3, 0, "note", "note");
  const front = !sport && !obj;
  const ATMAN_KINDS = ["shoe", "dumbbell", "bottle", "heart", "chat", "medal"];
  if (front) KINDS.push("note", ...ATMAN_KINDS);
  // mitä mistäkin paikasta voi löytyä: puusta ei löydy pumppua
  const FOUND_AT = {
    objopen: {
      tree: ["tree"], air: ["drone"], street: ["incident", "photo", "equipment"],
      roof: ["equipment", "sensor", "inspection", "photo", "note"],
      inside: ["equipment", "document", "inspection", "incident", "sensor", "note", "photo"],
    },
    atman: {
      tree: ["heart", "medal"], air: ["medal"], street: ["shoe", "bottle", "medal"],
      roof: ["chat", "heart", "medal"], inside: ["dumbbell", "chat", "bottle", "heart"],
    },
  };
  function kindFor(place, r, half) {
    const list = FOUND_AT[sport || (front && half < .5 && place !== "tree" && place !== "air") ? "atman" : "objopen"][place];
    return list[Math.floor(r * list.length)];
  }
  let W, H, Z, plates, things, spots, walker, co = 1, si = 0, found = [], route = [], clicked = false;

  const rnd = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
  const ease = v => { v = Math.max(0, Math.min(1, v)); return v * v * (3 - 2 * v); };
  const riverX = y => 130 * Math.sin(y / 330) - y * 0.35 - 60;   // joen keskilinja
  // maailman (x, y, korkeus) → näyttö; depth kertoo piirtojärjestyksen
  const view = (x, y, z = 0) => [W / 2 + x * co - y * si, H / 2 + (x * si + y * co) * SQ - z];
  const depth = (x, y) => x * si + y * co;
  const turn = () => { const a = 0.55 + (still ? 0 : 0.06 * Math.sin(Date.now() / 9000)); co = Math.cos(a); si = Math.sin(a); };

  function build() {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    Z = innerWidth > 900 ? 1 : .75;
    cv.width = innerWidth * dpr; cv.height = innerHeight * dpr; c.setTransform(dpr * Z, 0, 0, dpr * Z, 0, 0);
    fx.width = cv.width; fx.height = cv.height; top.setTransform(dpr * Z, 0, 0, dpr * Z, 0, 0);
    W = innerWidth / Z; H = innerHeight / Z;
    plates = []; things = []; spots = []; found = []; route = [];
    const reach = Math.hypot(W / 2, H / 2 / SQ) + 2 * BLOCK, n = Math.ceil(reach / BLOCK);
    for (let i = -n; i < n; i++)
      for (let j = -n; j < n; j++) {
        const x = i * BLOCK, y = j * BLOCK, size = BLOCK - STREET, mx = x + size / 2, my = y + size / 2;
        if (Math.hypot(mx, my) > reach || Math.abs(mx - riverX(my)) < BLOCK * .9) continue;
        const park = rnd(i, j) < .26;
        plates.push({ x, y, size, park });
        if (park) {
          for (let k = 0; k < 7; k++) {
            const t = { tree: true, x: x + 12 + rnd(i + k, j) * (size - 24), y: y + 12 + rnd(i, j + k) * (size - 24), h: 16 + rnd(k, i + j) * 16 };
            things.push(t);
            if (k < 2) spots.push({ x: t.x, y: t.y, z: t.h + 4, place: "tree", off: 14 });
          }
        } else {
          const split = rnd(j, i) < .5;                    // yksi iso tai kaksi kapeaa taloa
          for (let k = 0; k < (split ? 2 : 1); k++) {
            const w = split ? size / 2 - 12 : size - 18, d = size - 18;
            const bx = x + 9 + k * (w + 6), by = y + 9;
            const h = 14 + Math.pow(rnd(i * 3 + k, j * 5), 2) * 105;
            const house = { x: bx + w / 2, y: by + d / 2, w, d, h, name: "ABCDEFGHJK"[Math.floor(rnd(i + k, j + 9) * 10)] };
            things.push(house);
            spots.push({ x: house.x, y: house.y, z: h, place: "roof", house, off: 14 });
            if (h > 34) spots.push(insideOf(house, Math.floor(rnd(i + 9, j + k) * (h / 14 - 1))));
          }
          spots.push({ x: mx, y: y - STREET / 2, z: 0, place: "street" });
          if (rnd(i + 5, j + 2) < .2) spots.push({ x: mx, y: my, z: 170 + rnd(i, j + 7) * 60, place: "air" });
        }
      }
    spots.forEach((s, i) => s.kind = kindFor(s.place, rnd(i, 3), rnd(i, 5)));
    turn();
    const home = spots.filter(visible);
    let at = home[Math.floor(home.length / 2)] || spots[0];
    try {
      const old = JSON.parse(sessionStorage.getItem("tardigrade-at"));
      if (old && visible(old)) at = spots.find(q => Math.hypot(q.x - old.x, q.y - old.y) < 1 && Math.abs(q.z - old.z) < 1)
        || { x: old.x, y: old.y, z: old.z, place: "street", kind: KINDS.includes(old.kind) ? old.kind : at.kind };
    } catch { /* yksityinen selaus */ }
    walker = { from: at, to: at, trail: [], t0: performance.now(), delay: 0, dur: 1, rest: 600, done: true, yaw: 2.6, pitch: 0, last: 0 };
  }

  // kerros k rakennuksen sisällä
  const insideOf = (house, k) => ({ x: house.x, y: house.y, z: Math.max(0, k) * 14 + 2, place: "inside", floor: Math.max(0, k) + 1, house, off: 14 });
  const side = s => s.off || 24;                         // kuinka kauas pisteestä löytö piirretään

  // mikä rakennus on osoittimen kohdalla: katto vai seinä (ja mikä kerros)
  function houseAt(sx, sy) {
    let best = null;
    for (const h of things) {
      if (h.tree || (best && depth(h.x, h.y) <= depth(best.house.x, best.house.y))) continue;
      for (let z = h.h; z >= 0; z -= 3) {
        const u = sx - W / 2, v = (sy + z - H / 2) / SQ, x = u * co + v * si, y = v * co - u * si;
        if (Math.abs(x - h.x) <= h.w / 2 && Math.abs(y - h.y) <= h.d / 2) { best = { house: h, z }; break; }
      }
    }
    return best;
  }

  // karhukainen pysyy sivussa tekstistä: leveällä näytöllä oikealla, puhelimessa alareunassa
  function visible(s) {
    const [px, py] = view(s.x, s.y, s.z), x = px * Z, y = py * Z;
    return innerWidth > 900
      ? x > innerWidth * .74 && x < innerWidth - 80 && y > 190 && y < innerHeight - 60
      : x > 70 && x < innerWidth - 70 && y > innerHeight * .74 && y < innerHeight - 30;
  }

  function next(now) {
    const w = walker, here = w.to, [hx, hy] = view(here.x, here.y, here.z);
    const recent = [here, ...w.trail.map(t => t[0])];
    let pool = spots.filter(s => {
      if (recent.includes(s) || !visible(s)) return false;
      const [x, y] = view(s.x, s.y, s.z), d = Math.hypot(x - hx, y - hy);
      return d > 80 && d < 290;
    });
    if (!pool.length) pool = spots.filter(s => s !== here && visible(s));
    const to = pool[Math.floor(Math.random() * pool.length)] || here;
    w.trail = [[w.from, w.to], ...w.trail].filter(([a, b]) => a !== b).slice(0, 3);
    w.from = here; w.to = to; w.t0 = now; w.delay = 800; w.dur = 5200; w.rest = 3800; w.joke = null; w.done = false;
  }

  // säikeen kohta avaruudessa: kaari nousee talojen yli
  function along(a, b, v) {
    const lift = Math.sin(Math.PI * v) * (30 + Math.hypot(b.x - a.x, b.y - a.y) * .12);
    return [a.x + (b.x - a.x) * v, a.y + (b.y - a.y) * v, a.z + (b.z - a.z) * v + lift];
  }

  const path = pts => { c.beginPath(); pts.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); };
  const fill = (pts, color, line) => {
    path(pts); c.closePath(); c.fillStyle = color; c.fill();
    if (line) { c.strokeStyle = line; c.lineWidth = 1; c.stroke(); }
  };

  function ground() {
    c.fillStyle = "#e9ece7"; c.fillRect(0, 0, W, H);
    const river = [], n = 60, reach = Math.hypot(W / 2, H / 2 / SQ) + 200;
    for (let i = 0; i <= n; i++) { const y = -reach + 2 * reach * i / n; river.push(view(riverX(y) - 62, y)); }
    for (let i = n; i >= 0; i--) { const y = -reach + 2 * reach * i / n; river.push(view(riverX(y) + 62, y)); }
    fill(river, "#cfdfe3", "rgba(19,78,74,.18)");
    for (const p of plates)
      fill([view(p.x, p.y), view(p.x + p.size, p.y), view(p.x + p.size, p.y + p.size), view(p.x, p.y + p.size)],
        p.park ? "#d9e6d3" : "#f7f8f5", "rgba(19,78,74,.12)");
    if (route.length > 1) {                              // lenkkireitti
      c.setLineDash([7, 6]); c.lineCap = "round";
      line(route.map(([x, y]) => view(x, y)), "rgba(226,85,45,.75)", 3.5);
      c.setLineDash([]); c.lineCap = "butt";
    }
  }

  function box(b) {
    const hw = b.w / 2, hd = b.d / 2;
    const base = [[b.x - hw, b.y - hd], [b.x + hw, b.y - hd], [b.x + hw, b.y + hd], [b.x - hw, b.y + hd]];
    const normals = [[0, -1], [1, 0], [0, 1], [-1, 0]];
    if (b.open !== undefined) return seeThrough(b, base, normals);
    for (let i = 0; i < 4; i++) {
      const [nx, ny] = normals[i];
      if (depth(nx, ny) <= 0) continue;                // vain katsojaan päin olevat seinät
      const [ax, ay] = base[i], [bx, by] = base[(i + 1) % 4];
      fill([view(ax, ay), view(bx, by), view(bx, by, b.h), view(ax, ay, b.h)],
        nx * co - ny * si > 0 ? "#c3d0ca" : "#d8e0dc", "rgba(19,78,74,.22)");
      c.strokeStyle = "rgba(19,78,74,.13)";
      for (let z = 14; z < b.h - 5; z += 14) { path([view(ax, ay, z), view(bx, by, z)]); c.stroke(); }
    }
    fill(base.map(([x, y]) => view(x, y, b.h)), "#fbfbf9", "rgba(19,78,74,.3)");
  }

  function seeThrough(b, base, normals) {
    const slab = (z, color, stroke) => fill(base.map(([x, y]) => view(x, y, z)), color, stroke);
    slab(0, "#eef1ec", "rgba(19,78,74,.35)");
    for (let z = 14; z < b.h - 5; z += 14) slab(z, "rgba(255,255,255,.22)", "rgba(19,78,74,.22)");
    slab(b.open, "rgba(201,114,43,.22)", "rgba(201,114,43,.8)");            // kerros, jossa ollaan
    for (let i = 0; i < 4; i++) {
      const [ax, ay] = base[i], [bx, by] = base[(i + 1) % 4], [nx, ny] = normals[i];
      path([view(ax, ay), view(ax, ay, b.h)]); c.strokeStyle = "rgba(19,78,74,.4)"; c.lineWidth = 1; c.stroke();
      if (depth(nx, ny) > 0) fill([view(ax, ay), view(bx, by), view(bx, by, b.h), view(ax, ay, b.h)], "rgba(195,208,202,.16)");
    }
    slab(b.h, "rgba(251,251,249,.14)", "rgba(19,78,74,.45)");
  }

  function tree(t) {
    const [x, y] = view(t.x, t.y);
    fill([[x - 8, y - 4], [x, y - t.h - 6], [x + 8, y - 4], [x, y]], "#b9cfb4", "rgba(19,78,74,.25)");
  }

  function pin(s, color, size) {
    const [x, y] = view(s.x, s.y, s.z), [gx, gy] = view(s.x, s.y);
    c.setLineDash([3, 4]); path([[x, y], [gx, gy]]); c.strokeStyle = "rgba(19,78,74,.4)"; c.lineWidth = 1; c.stroke(); c.setLineDash([]);
    c.beginPath(); c.arc(x, y, size, 0, 7); c.fillStyle = color; c.fill();
  }

  function thread(a, b, grown, color, width) {
    path(Array.from({ length: 31 }, (_, i) => view(...along(a, b, i / 30 * grown))));
    c.strokeStyle = color; c.lineWidth = width; c.stroke();
  }

  // ——— 3D-karhukainen: pallomaiset jaokkeet ja kahdeksan jalkaa, jotka tarttuvat säikeeseen ———
  const S = .72;                                       // koko
  const BODY = [[-25, 0, 15, 10], [-18, 0, 17, 13.5], [-8, 0, 19, 15.5], [3, 0, 19, 16], [13, 0, 18, 14.5], [22, 0, 17, 12], [29, 0, 16, 9]];  // pitkulainen, kuten oikea

  function creature(foot, yaw, pitch, phase, moving, dip = 0, tun = 0) {
    const f = [Math.cos(pitch) * Math.cos(yaw), Math.cos(pitch) * Math.sin(yaw), Math.sin(pitch)];
    const r = [-Math.sin(yaw), Math.cos(yaw), 0];
    const u = [-Math.sin(pitch) * Math.cos(yaw), -Math.sin(pitch) * Math.sin(yaw), Math.cos(pitch)];
    const roll = moving * Math.sin(phase) * .16, cr = Math.cos(roll), sr = Math.sin(roll);
    // paikallinen (eteen, sivulle, ylös) → näyttö ja piirtojärjestys
    const at = (a, b, h) => {
      const hh = h > 4 ? Math.max(3, h + dip) : h;
      const side = b * cr - hh * sr, up = b * sr + hh * cr;
      const p = [0, 1, 2].map(i => foot[i] + S * (f[i] * a + r[i] * side + u[i] * up));
      return { xy: view(p[0], p[1], p[2]), key: depth(p[0], p[1]) + p[2] * .7 };
    };
    const parts = [];

    const dry = tun > .5;                               // kuivunut tynnyri on ruskehtava
    const tone = dry ? ["#efe0bf", "#b89766", "#765937"] : ["#fbf1e6", "#e6c7b2", "#ad8070"];   // vaalea, hieman rusehtava
    const edge = dry ? "#6e5232" : "#7d5347";

    const balls = BODY.map(([a, b, h, radius], i) => {   // ruumis möyrii aaltona
      const wave = moving * Math.sin(phase - i * .9);
      const p = at(a * (1 - .62 * tun), b + wave * 1.4, h + wave * 1.6 + tun * (12 - h) * .8);
      return { xy: p.xy, key: p.key, R: (radius + tun * (14 - radius) * .6) * S };
    });
    const middle = balls[3].key;
    parts.push({ key: middle, paint() {                  // yksi pehmeä hahmo: ensin yhteinen ääriviiva, sitten täyttö
      for (const { xy: [x, y], R } of balls) { c.beginPath(); c.arc(x, y, R + 1.4, 0, 7); c.fillStyle = edge; c.fill(); }
      [...balls].sort((p, q) => p.key - q.key).forEach(({ xy: [x, y], R }) => {
        const g = c.createRadialGradient(x - R * .3, y - R * .45, R * .1, x, y, R);
        g.addColorStop(0, tone[0]); g.addColorStop(.6, tone[1]); g.addColorStop(1, tone[2]);
        c.beginPath(); c.arc(x, y, R, 0, 7); c.fillStyle = g; c.fill();
      });
      for (const [a, h, r] of [[-17, 17, 13.5], [-6, 19, 15.8], [6, 19, 15.6], [17, 17.5, 13]]) {   // ihopoimut
        const fold = [];
        for (let k = 1; k < 10; k++) {
          const th = Math.PI * k / 10, ax = a * (1 - .62 * tun);
          fold.push(at(ax, Math.cos(th) * r * .95, h + Math.sin(th) * r * .95).xy);
        }
        line(fold, "rgba(125,83,71,.32)", 1.4);
      }
    } });

    if (tun < .6) [-22, -7, 6, 18].forEach((a, pair) => [-1, 1].forEach(side => {   // töppöjalat, takapari taaksepäin
      const t = phase - pair * 1.6 + (side > 0 ? Math.PI : 0);
      const swing = moving * Math.sin(t) * 4, lift = moving * Math.max(0, Math.cos(t)) * 4;
      const back = pair === 0 ? -9 : 0;
      const hip = at(a, side * 11, 9), mid = at(a + back * .5 + swing * .6, side * 17, 5 + lift * .6), toe = at(a + back + swing, side * 9, lift - 3);   // jalat kiertyvät säikeen ympärille
      const near = at(3, side * 14, 10).key > at(3, 0, 10).key + 3;   // reunimmaiset eteen, muut vatsan alle
      parts.push({ key: middle + (near ? 1 : -1) + toe.key * .001, paint() {
        c.lineCap = "round";
        const limb = (pts, color, width) => { path(pts); c.strokeStyle = color; c.lineWidth = width * S; c.stroke(); };
        limb([hip.xy, mid.xy], edge, 11.5); limb([mid.xy, toe.xy], edge, 8.5);
        limb([hip.xy, mid.xy], tone[1], 9.4); limb([mid.xy, toe.xy], tone[1], 6.4);
        for (const k of [-2, 0, 2]) {                     // pienet kynnet
          const root = at(a + back + swing + k, side * 7, lift - 4), tip = at(a + back + swing + k * 1.7 + 1, side * 3, lift - 5);
          path([root.xy, tip.xy]); c.strokeStyle = "#4d322b"; c.lineWidth = 1.2 * S; c.stroke();
        }
      } });
    }));

    const snout = at(34, 0, 15);                          // pyöreä suu renkaineen
    if (tun < .5) parts.push({ key: snout.key > middle ? middle + 2 : middle - .5, paint() {
      const [x, y] = snout.xy;
      for (const [r, color] of [[6.4, edge], [5.4, tone[1]], [3.4, edge], [2.2, tone[0]], [1.1, "#4d322b"]]) {
        c.beginPath(); c.arc(x, y, r * S, 0, 7); c.fillStyle = color; c.fill();
      }
    } });
    [-1, 1].forEach(side => {
      const eye = at(28, side * 7, 22), head = at(23, 0, 17);
      if (tun >= .5 || eye.key < head.key - 2) return;    // takapuolen silmä jää piiloon
      parts.push({ key: middle + 3, paint() {
        c.beginPath(); c.arc(...eye.xy, 1.6 * S, 0, 7); c.fillStyle = "#2a1a16"; c.fill();
      } });
    });

    parts.sort((p, q) => p.key - q.key).forEach(p => p.paint());
    c.lineCap = "butt"; c.lineJoin = "miter";
    return at(4, 0, 46).xy;                              // kohta, johon nimilappu tulee
  }

  // Säikeen suunta kohdassa v; käännytään sulavasti lyhintä reittiä
  function steer(w, v, step) {
    if (w.from === w.to) return;
    const a = along(w.from, w.to, Math.min(v, .98)), b = along(w.from, w.to, Math.min(v, .98) + .02);
    const yaw = Math.atan2(b[1] - a[1], b[0] - a[0]);
    const pitch = Math.max(-1, Math.min(1, Math.atan2(b[2] - a[2], Math.hypot(b[0] - a[0], b[1] - a[1]))));
    w.yaw += Math.atan2(Math.sin(yaw - w.yaw), Math.cos(yaw - w.yaw)) * step;
    w.pitch += (pitch - w.pitch) * step;
  }

  // ——— löydetyt esineet: ponnahtavat esiin ja jäävät kartalle ———
  const sheet = (pts, color) => fill(pts, color, "rgba(10,45,41,.7)");
  const line = (pts, color, width) => { path(pts); c.strokeStyle = color; c.lineWidth = width; c.stroke(); };
  const dot = (x, y, r, color) => { c.beginPath(); c.arc(x, y, r, 0, 7); c.fillStyle = color; c.fill(); };
  // lieriö: runko ja kansi
  function can(x, y, rx, h, side, top) {
    c.beginPath(); c.ellipse(x, y, rx, rx * .45, 0, 0, Math.PI); c.ellipse(x, y - h, rx, rx * .45, 0, Math.PI, 2 * Math.PI); c.closePath();
    c.fillStyle = side; c.fill(); c.strokeStyle = "rgba(10,45,41,.7)"; c.lineWidth = 1; c.stroke();
    c.beginPath(); c.ellipse(x, y - h, rx, rx * .45, 0, 0, 7); c.fillStyle = top; c.fill(); c.stroke();
  }

  const atmanLogo = new Image(), objopenLogo = new Image();
  atmanLogo.src = "assets/atman-icon.png"; objopenLogo.src = "assets/objopen-mark.svg";
  const logo = sport ? atmanLogo : objopenLogo;

  const bubble = () => sheet([[-16, -36], [16, -36], [16, -9], [-2, -9], [-10, 0], [-9, -9], [-16, -9]], "#fff");

  const ICONS = {
    document() {
      sheet([[-8, -28], [6, -28], [13, -21], [13, 1], [-8, 1]], "#b9c6c0");
      sheet([[-11, -30], [3, -30], [10, -23], [10, -1], [-11, -1]], "#fff");
      sheet([[3, -30], [10, -23], [3, -23]], "#dbe4e0");
      for (let y = -19; y < -4; y += 5) line([[-7, y], [6, y]], "#4f8f84", 1.6);
    },
    sensor(now) {
      can(0, 0, 9, 13, "#6c8b85", "#a9d3c8");
      const beat = (now % 1000) / 1000;
      dot(0, -15, 3.2, beat < .5 ? "#e2552d" : "#f6b79f");
      for (let i = 0; i < 2; i++) {
        const r = 7 + ((beat + i / 2) % 1) * 14;
        c.beginPath(); c.arc(0, -15, r, -2.4, -.75); c.strokeStyle = `rgba(226,85,45,${1 - r / 22})`; c.lineWidth = 1.5; c.stroke();
      }
    },
    inspection() {
      sheet([[-9, -28], [13, -28], [13, 1], [-9, 1]], "#8a6a45");
      sheet([[-12, -30], [10, -30], [10, -1], [-12, -1]], "#c99a64");
      sheet([[-9, -26], [7, -26], [7, -4], [-9, -4]], "#fff");
      sheet([[-5, -33], [3, -33], [3, -28], [-5, -28]], "#7d8f8a");
      line([[-6, -15], [-2, -10], [5, -21]], "#2f8f4e", 3);
    },
    equipment() {                                        // vaahtosammutin
      can(0, 0, 8, 22, "#c43d32", "#e46a5c");
      can(0, -23, 3, 4, "#333f3d", "#59696a");
      line([[0, -29], [9, -30], [11, -22]], "#1d2624", 2.5);
      sheet([[-5, -16], [5, -16], [5, -8], [-5, -8]], "#fff");
    },
    incident() {
      sheet([[3, -29], [19, 0], [-11, 0]], "#b8860b");
      sheet([[0, -30], [15, -1], [-15, -1]], "#f4c430");
      line([[0, -21], [0, -11]], "#1d2624", 3.5); dot(0, -6, 2, "#1d2624");
    },
    photo() {
      sheet([[-12, -25], [17, -25], [17, -1], [-12, -1]], "#8fa59e");
      sheet([[-15, -27], [14, -27], [14, -3], [-15, -3]], "#fff");
      sheet([[-12, -24], [11, -24], [11, -7], [-12, -7]], "#bfe0ee");
      fill([[-12, -7], [-4, -18], [1, -12], [5, -16], [11, -7]], "#4f8f84");
      dot(5, -20, 2.6, "#f4c430");
    },
    tree() {
      can(0, 0, 3, 10, "#8a6a45", "#a98459");
      [[-7, -15, 8], [7, -15, 8], [0, -22, 11]].forEach(([x, y, r]) => {
        const g = c.createRadialGradient(x - r * .4, y - r * .4, 1, x, y, r);
        g.addColorStop(0, "#c5e0ad"); g.addColorStop(1, "#4d7d46");
        dot(x, y, r, g);
      });
    },
    shoe() {
      sheet([[-15, -4], [16, -4], [15, 1], [-14, 1]], "#fff");
      sheet([[-14, -4], [-14, -18], [-6, -19], [0, -12], [12, -10], [16, -4]], "#e2552d");
      line([[-7, -15], [-2, -10]], "#fff", 1.6); line([[-3, -17], [2, -12]], "#fff", 1.6); line([[-11, -8], [5, -8]], "#fff", 2);
    },
    dumbbell() {
      line([[-9, -14], [9, -14]], "#59696a", 4);
      [[-14, -24, 6], [8, -24, 6]].forEach(([x, y, w]) => sheet([[x, y], [x + w, y], [x + w, y + 20], [x, y + 20]], "#333f3d"));
      [-18, 14].forEach(x => sheet([[x, -20], [x + 4, -20], [x + 4, -8], [x, -8]], "#59696a"));
    },
    bottle() {
      can(0, 0, 8, 22, "#4a9fd0", "#9fd0ec");
      can(0, -23, 4, 5, "#1f564f", "#4f8f84");
      sheet([[-6, -15], [6, -15], [6, -8], [-6, -8]], "#fff");
    },
    heart(now) {
      const k = 1 + .12 * Math.max(0, Math.sin(now / 160));
      c.save(); c.translate(0, -15); c.scale(k, k);
      c.beginPath(); c.moveTo(0, 12); c.bezierCurveTo(-22, -3, -11, -20, 0, -8); c.bezierCurveTo(11, -20, 22, -3, 0, 12);
      c.fillStyle = "#e2455a"; c.fill(); c.strokeStyle = "rgba(10,45,41,.7)"; c.lineWidth = 1; c.stroke();
      line([[-10, -1], [-5, -1], [-2, -6], [2, 4], [5, -1], [10, -1]], "#fff", 1.6);
      c.restore();
    },
    note() { bubble(); c.drawImage(objopenLogo, -12, -33, 24, 21.3); },
    chat() { bubble(); c.drawImage(atmanLogo, -11, -33.5, 22, 22); },
    medal() {
      sheet([[-10, -32], [-3, -32], [3, -17], [-4, -17]], "#4a9fd0");
      sheet([[10, -32], [3, -32], [-3, -17], [4, -17]], "#e2552d");
      dot(0, -10, 11, "#b8860b"); dot(-1, -11, 9.5, "#f4c430");
      line([[-5, -11], [-2, -7], [4, -15]], "#8a6a05", 2);
    },
    drone(now) {
      const y = -18 + Math.sin(now / 300) * 3, spin = 9 * Math.abs(Math.cos(now / 35)) + 3;
      [[-15, -6], [15, -6], [-11, 5], [11, 5]].forEach(([dx, dy]) => {
        line([[0, y], [dx, y + dy]], "#333f3d", 2.5);
        c.beginPath(); c.ellipse(dx, y + dy - 3, spin, 2, 0, 0, 7); c.fillStyle = "rgba(19,78,74,.45)"; c.fill();
      });
      can(0, y + 3, 7, 6, "#4f8f84", "#a9d3c8"); dot(0, y + 2, 2, "#06211e");
    },
  };

  function findings(now) {
    for (const f of found) {
      const s = f.spot;                                   // esine pisteen viereen, ettei karhukainen peitä sitä
      const d = side(s), [x, y] = view(s.x + co * d, s.y - si * d, s.z), [px, py] = view(s.x, s.y, s.z);
      const t = still ? 1 : Math.min(1, (now - f.born) / 600);
      const size = 1.15 * (t < 1 ? ease(t) * (1 + .35 * Math.sin(Math.PI * t)) : 1);   // ponnahdus
      line([[px, py], [x, y]], "rgba(201,114,43,.7)", 1.5);
      c.beginPath(); c.ellipse(x, y + 1, 13 * size, 5 * size, 0, 0, 7); c.fillStyle = "rgba(19,78,74,.18)"; c.fill();
      c.save(); c.translate(x, y); c.scale(size, size); c.lineJoin = "round"; ICONS[f.spot.kind](now); c.restore();
    }
  }

  // ——— tietokortti: mitä tähän paikkaan kuuluu (kuvitteellisia esimerkkejä) ———
  const CARDS = {
    document: ["Document", ["Maintenance manual", "As-built drawing", "Work permit"]],
    sensor: ["Sensor", ["Temperature 21.4 °C", "Vibration normal", "Door closed"]],
    inspection: ["Inspection", ["Passed", "Due in 12 days", "2 notes to fix"]],
    equipment: ["Equipment", ["Fire extinguisher 6 kg", "Pump P-102", "Ventilation unit"]],
    incident: ["Incident", ["Slip on wet floor", "Near miss: forklift", "Water leak"]],
    photo: ["Photo", ["Roof after the storm", "Valve before repair", "Site overview"]],
    tree: ["Tree", ["Protected oak", "Storm damage", "Trim before June"]],
    drone: ["Drone", ["Survey flight", "Roof inspection", "Battery 64 %"]],
    note: ["Objopen", ["New comment on pump P-102", "Permit approved", "Contractor signed off"]],
    shoe: ["Run", ["5.2 km · 31 min", "Easy pace, felt good", "New best: 10 km"]],
    dumbbell: ["Strength", ["Squat 3 × 8", "Deadlift 3 × 5", "Push day done"]],
    bottle: ["Recovery", ["Drink some water", "Slept 7 h 40 min", "Rest day tomorrow"]],
    heart: ["Check-in", ["Feeling good", "Legs a bit heavy", "Energy 4 / 5"]],
    chat: ["Coach", ["“Easy day tomorrow.”", "“Great work today!”", "“How did that feel?”"]],
    medal: ["Challenge", ["Week streak: 4", "Club challenge done", "100 km this month"]],
  };
  const pick = list => list[Math.floor(Math.random() * list.length)];

  const TEXT_AT = {
    equipment: { roof: ["Ventilation unit", "Cooling unit", "Roof hatch"], inside: ["Pump P-102", "Fire extinguisher 6 kg", "Electrical cabinet"], street: ["Fire hydrant", "Gate motor"] },
    note: { roof: ["Permit approved", "Contractor signed off"], inside: ["New comment on pump P-102", "Permit approved"] },
    sensor: { roof: ["Wind 6 m/s", "Temperature −3.1 °C"], inside: ["Temperature 21.4 °C", "Vibration normal", "Door closed"] },
    incident: { street: ["Near miss: forklift", "Water leak"], inside: ["Slip on wet floor", "Water leak"] },
    photo: { roof: ["Roof after the storm"], inside: ["Valve before repair"], street: ["Site overview"] },
  };

  function describe(s) {
    const [title, all] = CARDS[s.kind], texts = TEXT_AT[s.kind]?.[s.place] || all;
    const building = s.house && `Building ${s.house.name} · ${s.place === "inside" ? `floor ${s.floor}` : "roof"}`;
    const street = `${pick(["Harbour", "Mill", "River", "Station"])} Street ${1 + Math.floor(Math.random() * 30)}`;
    const where = s.place === "air" ? `In the air · ${Math.round(s.z / 3)} m` : s.place === "tree" ? "Park" : building || street;
    const place = pick({ inside: ["Home gym", "Club hall"], tree: ["City park"], roof: ["Rooftop gym", "Stadium"] }[s.place] || ["Riverside trail", "Hill loop"]);
    return { title, text: pick(texts), where: sport ? place : where };
  }

  function card(now, x, y) {
    const c = top;
    const w = walker, info = w.joke || w.to.info;
    const age = now - w.t0 - w.delay - w.dur, shown = still ? 1 : ease(age / 300);
    if (!info || shown <= 0) return;
    const rows = [info.text, info.where];
    c.font = "13px system-ui,sans-serif";
    const width = Math.max(150, ...rows.map(t => c.measureText(t).width + 26)) + 30, height = 66;
    const left = Math.max(8, Math.min(W - width - 8, x - width / 2));
    const up = Math.max(70 / Z, y - height - 6) + (1 - shown) * 8;
    c.globalAlpha = shown;
    c.shadowColor = "rgba(10,45,41,.25)"; c.shadowBlur = 14; c.shadowOffsetY = 4;
    c.beginPath(); c.roundRect(left, up, width, height, 9); c.fillStyle = "#fff"; c.fill();
    c.shadowColor = "transparent";
    c.fillStyle = "#c9722b"; c.fillRect(left, up + 10, 3, height - 20);
    c.textAlign = "left";
    const mine = sport || (!obj && ATMAN_KINDS.includes(w.to.kind));   // kumman tuotteen löytö
    c.drawImage(mine ? atmanLogo : objopenLogo, left + width - 29, up + 8, 21, mine ? 21 : 18.7);
    c.font = "bold 11px system-ui,sans-serif"; c.fillStyle = "#c9722b"; c.fillText(info.title.toUpperCase(), left + 13, up + 19);
    c.font = "13px system-ui,sans-serif"; c.fillStyle = "#1d2624"; c.fillText(info.text, left + 13, up + 37);
    c.fillStyle = "#63706d"; c.fillText(info.where, left + 13, up + 55);
    c.globalAlpha = 1;
  }

  function arrived(now) {
    const s = walker.to;
    if (walker.done) return;
    walker.done = true;
    s.info = s.info || describe(s);                       // sama paikka, sama tieto
    found = [...found.filter(f => f.spot !== s), { spot: s, born: now }].slice(-14);
  }

  // Atman: kun karhukaisen juoksuttaa ruudun toiselle puolelle, se kommentoi
  const JOKES = ["You made me run!", "Phew… all the way here?", "Was that interval training?", "I have eight legs. All tired.", "Coach said easy day!"];
  let joke = 0;

  // ——— punnerrukset (Atman): karhukaisen naputtaminen ———
  let gym = null;
  const TUN = ["Too much! I curl into a tun.", "My metabolism almost stops.", "Real ones do this in drought and frost.", "A dry tun can wait for years.", "Just add water…"];
  const record = () => { try { return +localStorage.getItem("tardigrade-pushups") || 0; } catch { return 0; } };
  const save = n => { try { localStorage.setItem("tardigrade-pushups", n); } catch { /* yksityinen selaus */ } };
  const onBug = e => sport && !still && walker.hit && !e.target.closest("a, button, input, select, textarea, label")
    && Math.hypot(e.clientX / Z - walker.hit[0], e.clientY / Z - walker.hit[1]) < 50;

  // muilla kuin Atman-sivulla karhukaisen koskettaminen esittelee sen oikeasti
  const onFellow = e => !sport && !still && walker.hit && !e.target.closest("a, button, input, select, textarea, label, #findcard")
    && Math.hypot(e.clientX / Z - walker.hit[0], e.clientY / Z - walker.hit[1]) < 40;
  function tellFellow(x, y) {
    tell("note", x, y, card => {
      card.querySelector("img").src = "assets/tardigrade-photo.jpg";
      card.querySelector("img").className = "photo";
      card.querySelector("strong").textContent = "This is me, for real";
      card.querySelector("p").textContent = "A tardigrade, usually 0.1–1 mm long. I live in moss, fresh water and the sea. Image: Schokraie et al. 2012, CC BY 2.5.";
      Object.assign(card.querySelector("a"), { textContent: "Meet the little fellow →", href: "index.html#tardigrade" });
    });
  }

  function pushup(now) {
    const w = walker;
    if (gym && gym.over) { gym.done = 0; return; }        // lepää: näytä paljonko on jäljellä
    if (!gym) {
      const p = Math.max(0, Math.min(1, (now - w.t0 - w.delay) / w.dur));
      const [x, y, z] = along(w.from, w.to, p * .7 + ease(p) * .3);
      const here = { x, y, z, kind: "medal", house: p >= 1 ? w.to.house : undefined, place: p >= 1 ? w.to.place : "air", off: 14 };
      Object.assign(w, { from: here, to: here, t0: now, delay: 0, dur: 1, rest: 1e9, done: true, pitch: 0 });
      gym = { n: 0, last: now, limit: 20 + Math.floor(Math.random() * 11), over: false };
    }
    gym.n++; gym.last = now;
    const n = gym.n, say = n >= 15 ? "My arms… all eight." : n >= 10 ? "Is that the coach?" : "Keep tapping!";
    w.joke = { title: "Push-ups", text: `${n} · ${say}`, where: `Best: ${Math.max(n, record())}` };
    if (n >= gym.limit) finish(now, true);
    clicked = true;
  }

  function finish(now, flat) {
    const w = walker, n = gym.n, best = record(), fresh = n > best;
    if (fresh) save(n);
    gym.over = true; gym.flat = flat; gym.done = now;
    gym.until = n >= 5 ? now + 9000 + n * 400 : now;       // kryptobioosi: mitä enemmän kiusattu, sitä pidempään
    w.joke = { title: fresh ? "New record!" : "Well done", text: flat ? `${n} · Rest day. Now.` : `${n} push-ups`, where: `Best: ${Math.max(n, best)}` };
    if (n >= 5) found = [...found, { spot: w.to, born: now }].slice(-14);   // mitali kartalle
    w.rest = Math.max(now + 5000, gym.until + 1000) - w.t0;
  }

  addEventListener("mousedown", e => { if (onBug(e)) e.preventDefault(); });   // nopea naputtelu ei maalaa tekstiä

  // ——— löydön klikkaus: pieni jyvä tuotteesta ja linkki oikealle sivulle ———
  const ATMAN = {
    shoe: "A training log, a diary and your daily feeling show how you progress and recover.",
    dumbbell: "Create a training programme in the app, or import your own from a file.",
    bottle: "Recovery matters too. Your daily feeling shows how you are doing.",
    heart: "Tell your coach your goals and how you feel today.",
    chat: "Atman is a coach you can write to. Ask about training and plan your workouts.",
    medal: "Circles and challenges bring in your friends and your club.",
  };
  const OBJOPEN = {
    document: "Bring in your material: CAD drawings to the map, equipment data from Excel lists.",
    inspection: "Define your own forms. Every entry is recorded on the asset it belongs to.",
    equipment: "Asset and equipment management that lives on the map and in a 3D model.",
    incident: "Scattered spreadsheets and memories hide the whole picture. Objopen brings it together.",
    note: "It resembles other tools, but it is built differently.",
    other: "Assets, equipment and spaces, placed on the map and in a 3D model.",
  };
  const story = document.createElement("div");
  story.id = "findcard"; story.hidden = true; story.setAttribute("role", "dialog");
  document.body.appendChild(story);
  story.addEventListener("click", e => { if (e.target.closest("a")) story.hidden = true; });

  function tell(kind, x, y, change) {
    const atman = sport || (!obj && ATMAN_KINDS.includes(kind));
    const href = sport ? "https://atman.fit" : obj ? "yhteys.html" : atman ? "atman.html" : "objopen.html";
    const el = (tag, text) => Object.assign(document.createElement(tag), { textContent: text });
    const close = Object.assign(el("button", "×"), { type: "button", onclick: () => story.hidden = true });
    close.setAttribute("aria-label", "Close");
    const img = Object.assign(el("img", ""), { src: (atman ? atmanLogo : objopenLogo).src, alt: "" });
    const title = el("strong", atman ? "Atman" : "Objopen");
    const link = Object.assign(el("a", obj ? "Want to know more? Get in touch →" : "Want to know more? →"), { href });
    story.replaceChildren(close, img, title, el("p", atman ? ATMAN[kind] || ATMAN.chat : OBJOPEN[kind] || OBJOPEN.other), link);
    if (change) change(story);
    story.hidden = false;
    const w = story.offsetWidth, h = story.offsetHeight;
    // kortti ei saa peittää karhukaista eikä klikattua kohtaa: yläpuolelle, alle, vasemmalle tai oikealle
    const keep = [[x, y], walker.hit || [x, y]].map(([px, py]) => [px * Z, py * Z]), r = 50 * Z;
    const clampX = v => Math.max(8, Math.min(innerWidth - w - 8, v)), clampY = v => Math.max(74, Math.min(innerHeight - h - 8, v));
    const xs = keep.map(p => p[0]), ys = keep.map(p => p[1]);
    const spots4 = [
      [x * Z - w / 2, Math.min(...ys) - r - h], [x * Z - w / 2, Math.max(...ys) + r],
      [Math.min(...xs) - r - w, y * Z - h / 2], [Math.max(...xs) + r, y * Z - h / 2],
    ].map(([l, t]) => [clampX(l), clampY(t)]);
    const free = ([l, t]) => keep.every(([px, py]) => px + r * .7 < l || px - r * .7 > l + w || py + r * .7 < t || py - r * .7 > t + h);
    const [left, up] = spots4.find(free) || spots4[0];
    story.style.left = `${left}px`;
    story.style.top = `${up}px`;
  }

  function tellTun(x, y) {                                // käpertynyt kaveri: mistä on kyse
    tell("chat", x, y);
    story.querySelector("img").src = "assets/tardigrada-merkki.svg";
    story.querySelector("strong").textContent = "Cryptobiosis";
    story.querySelector("p").textContent = "In drought or frost a tardigrade curls into a tun and almost stops living. When water returns, it carries on.";
    Object.assign(story.querySelector("a"), { textContent: "Meet the little fellow →", href: "index.html#tardigrade" });
  }

  // löytö osoittimen kohdalla (näyttökoordinaatit ennen zoomausta)
  function findAt(sx, sy) {
    let hit = null, best = 24;
    for (const f of found) {
      const s = f.spot, [x, y] = view(s.x + co * side(s), s.y - si * side(s), s.z), d = Math.hypot(x - sx, y - 17 - sy);
      if (d < best) { best = d; hit = { kind: s.kind, x, y: y - 17, d }; }
    }
    return hit;
  }
  const control = e => e.target.closest("a, button, input, select, textarea, label, #findcard");
  addEventListener("mousemove", e => {
    document.documentElement.style.cursor = !still && !control(e) && (onFellow(e) || findAt(e.clientX / Z, e.clientY / Z)) ? "pointer" : "";
  });
  addEventListener("keydown", e => { if (e.key === "Escape") story.hidden = true; });
  addEventListener("resize", () => story.hidden = true);

  // Klikkaus: karhukainen lähtee sinne. Linkit ja napit toimivat tavalliseen tapaan.
  addEventListener("click", e => {
    if (still || e.target.closest("a, button, input, select, textarea, label") || String(getSelection())) return;
    if (control(e)) return;
    const hit = findAt(e.clientX / Z, e.clientY / Z);
    const bugAway = walker.hit ? Math.hypot(e.clientX / Z - walker.hit[0], e.clientY / Z - walker.hit[1]) : Infinity;
    if (hit && !(onBug(e) && bugAway < hit.d)) { tell(hit.kind, hit.x, hit.y); return; }
    if (!story.hidden) { story.hidden = true; return; }   // klikkaus muualle vain sulkee
    if (onFellow(e)) { tellFellow(...walker.hit); return; }
    if (onBug(e)) {
      if (gym && gym.over && performance.now() < gym.until) tellTun(...walker.hit);
      else pushup(performance.now());
      return;
    }
    if (gym) {
      const t = performance.now();
      if (!gym.over) finish(t, false);
      if (t < gym.until) { gym.done = 0; return; }        // ei lähde minnekään ennen kuin on levännyt
      gym = null;
    }
    const sx = e.clientX / Z, sy = e.clientY / Z;
    let to = null, best = 26;                            // aivan vieressä oleva puu tai piste vetää puoleensa
    for (const s of spots) {
      if (s.place === "inside") continue;
      const [x, y] = view(s.x, s.y, s.z), d = Math.hypot(x - sx, y - sy);
      if (d < best) { best = d; to = s; }
    }
    const hit2 = !to && houseAt(sx, sy);
    if (hit2) {                                          // katolle tai seinän läpi sisään
      const { house, z } = hit2;
      to = z > house.h - 4 ? spots.find(q => q.house === house && q.place === "roof")
        : { ...insideOf(house, Math.floor(z / 14)), kind: kindFor("inside", Math.random(), Math.random()) };
    }
    if (!to) {                                           // muuten uusi piste maassa
      const u = sx - W / 2, v = (sy - H / 2) / SQ;
      to = { x: u * co + v * si, y: v * co - u * si, z: 0, place: "street", kind: kindFor("street", Math.random(), Math.random()) };
    }
    const now = performance.now(), w = walker;
    const p = Math.max(0, Math.min(1, (now - w.t0 - w.delay) / w.dur));
    const [x, y, z] = along(w.from, w.to, p * .7 + ease(p) * .3);   // lähtö siitä, missä ollaan
    const from = { x, y, z, kind: w.to.kind, house: p >= 1 ? w.to.house : undefined, place: p >= 1 ? w.to.place : "air" };
    const length = Math.hypot(to.x - x, to.y - y, to.z - z);
    w.trail = [[w.from, from], ...w.trail].filter(([a, b]) => a !== b).slice(0, 3);
    Object.assign(w, { from, to, t0: now, delay: 500, dur: Math.max(2200, Math.min(9000, length * 16)), rest: 4500, done: false });
    const [ax] = view(from.x, from.y, from.z), [bx] = view(to.x, to.y, to.z);
    w.joke = null;
    if (sport && Math.abs(bx - ax) > W * .4) {           // pitkä veto: juoksee ja hikoilee
      w.dur = Math.min(w.dur, 4200);
      w.joke = { title: "Phew!", text: JOKES[joke++ % JOKES.length], where: `Sprint · ${(length / 400).toFixed(1)} km` };
    }
    clicked = true;
  });

  function draw(now) {
    top.clearRect(0, 0, W, H);
    turn();
    const w = walker;
    if (gym && !gym.over && now - gym.last > 3000) finish(now, false);
    if (gym && gym.over && now < gym.until && now - gym.done > 3500) w.joke = {
      title: "Cryptobiosis",
      text: gym.until - now < 1600 ? "Water! I am coming back." : TUN[Math.floor((now - gym.done - 3500) / 3000) % TUN.length],
      where: `Back in ${Math.ceil((gym.until - now) / 1000)} s · tap me`,
    };
    if (!still && story.hidden && now - w.t0 > w.delay + w.dur + w.rest) { gym = null; next(now); }   // odottaa, kun korttia luetaan
    const p = still ? 1 : Math.max(0, Math.min(1, (now - w.t0 - w.delay) / w.dur));

    for (const t of things) t.open = undefined;           // avataan talot, joiden sisällä on jotain
    for (const spot of [...found.map(f => f.spot), w.from, w.to]) if (spot.house && spot.place === "inside") spot.house.open = spot.z - 2;
    ground();
    things.map(t => [depth(t.x, t.y), t]).sort((a, b) => a[0] - b[0]).forEach(([, t]) => (t.tree ? tree : box)(t));

    w.trail.forEach(([a, b], i) => { thread(a, b, 1, `rgba(201,114,43,${.4 - i * .11})`, 1.5); pin(a, `rgba(201,114,43,${.7 - i * .18})`, 4); });
    const grown = still ? 1 : ease((now - w.t0) / (w.delay || 1));
    if (w.from !== w.to) thread(w.from, w.to, grown, "#c9722b", 2.5);
    pin(w.from, "#c9722b", 4);
    if (grown >= 1) {
      pin(w.to, "#c9722b", 6);
      const [x, y] = view(w.to.x, w.to.y, w.to.z), beat = (now % 1200) / 1200;
      c.beginPath(); c.arc(x, y, 6 + beat * 18, 0, 7); c.strokeStyle = `rgba(201,114,43,${.7 * (1 - beat)})`; c.lineWidth = 2; c.stroke();
    }

    if (p >= 1) arrived(now);
    findings(now);

    // hidas mönkiminen: pehmeä liikkeelle lähtö ja pysähdys
    const v = p * .7 + ease(p) * .3, at = along(w.from, w.to, v);
    const step = still ? 1 : Math.min(1, (now - w.last) / 220); w.last = now;
    steer(w, v, step);
    const length = Math.hypot(w.to.x - w.from.x, w.to.y - w.from.y, w.to.z - w.from.z) + 40;
    const moving = p > 0 && p < 1 ? Math.min(1, p * 8, (1 - p) * 8) : 0;
    const [sx, sy] = view(at[0], at[1]);
    const last = route[route.length - 1];
    if (sport && (!last || Math.hypot(at[0] - last[0], at[1] - last[1]) > 8)) route = [...route, [at[0], at[1]]].slice(-260);
    if (sport) {                                          // kuljettu matka (400 yksikköä = 1 km)
      if (w.prev) w.odo = (w.odo || 0) + Math.hypot(at[0] - w.prev[0], at[1] - w.prev[1]) / 400;
      w.prev = [at[0], at[1]];
      const text = `Distance ${(w.odo || 0).toFixed(2)} km`;
      top.font = "bold 14px system-ui,sans-serif";
      const tw = top.measureText(text).width + 24, bottom = H - (clicked ? 14 : 36);
      top.beginPath(); top.rect(W - tw - 16, bottom - 30, tw, 30); top.fillStyle = "rgba(255,255,255,.95)"; top.fill();
      top.fillStyle = "#c9722b"; top.fillRect(W - tw - 16, bottom - 30, 3, 30);
      top.textAlign = "left"; top.fillStyle = "#1d2624"; top.fillText(text, W - tw - 4, bottom - 10);
    }
    c.beginPath(); c.ellipse(sx, sy, 24, 10, 0, 0, 7); c.fillStyle = "rgba(19,78,74,.18)"; c.fill();   // varjo
    let dip = 0, pumping = false, tun = 0;
    if (gym) {
      const t = (now - gym.last) / (300 + gym.n * 15);    // väsyessä hidastuu
      dip = gym.over && gym.flat && now - gym.done < 2500 ? -12 : t < 1 ? -10 * Math.sin(Math.PI * t) : 0;
      pumping = !gym.over && gym.n >= 5 && now - gym.last < 900;
      if (!gym.over && gym.n >= 10) at[0] += Math.sin(now / 25) * 1.2;   // tärisee
    }
    if (gym && gym.over && gym.until > gym.done) {        // käpertyy, ja herää lopussa
      const age = now - gym.done, left = gym.until - now;
      tun = Math.max(0, Math.min(1, (age - 2000) / 1200, (left - 300) / 900));
      if (tun > 0) dip = 0;
    }
    w.hit = view(at[0], at[1], at[2] + 15);
    const [lx, ly] = creature(at, w.yaw, w.pitch, v * length / (5 * S), moving, dip, tun);
    if (w.joke && moving || pumping) for (let i = 0; i < 4; i++) {   // hikipisarat, himmentämättömällä kerroksella
      const t = (now / 600 + i / 4) % 1, side = i % 2 ? 1 : -1, x = lx + side * (14 + 30 * t), y = ly + 14 - 26 * Math.sin(Math.PI * t * .85);
      top.beginPath(); top.moveTo(x, y - 9); top.arc(x, y, 4.5, -.5, Math.PI + .5); top.closePath();
      top.globalAlpha = 1 - t * .7; top.fillStyle = "#4a9fd0"; top.fill(); top.globalAlpha = 1;
    }
    if (gym && gym.over && gym.until > gym.done) {        // vesipisara herättää
      const left = gym.until - now;
      if (left > 700 && left < 1700) {
        const [dx, dy] = w.hit, y = dy - 90 * ((left - 700) / 1000) ** 2;
        top.beginPath(); top.moveTo(dx, y - 16); top.arc(dx, y, 8, -.5, Math.PI + .5); top.closePath(); top.fillStyle = "#4a9fd0"; top.fill();
      }
    }
    if (p >= 1) card(now, lx, ly);
    if (!clicked && !still) {
      c.font = "13px system-ui,sans-serif"; c.textAlign = "right"; c.fillStyle = "rgba(19,78,74,.75)";
      c.fillText("Click the map to send the tardigrade · click a find to learn more", W - 16, H - 14);
    }
    if (!still) requestAnimationFrame(draw);
  }

  build();
  addEventListener("pagehide", () => {
    const { x, y, z, kind } = walker.to;
    try { sessionStorage.setItem("tardigrade-at", JSON.stringify({ x, y, z, kind })); } catch { /* yksityinen selaus */ }
  });
  addEventListener("resize", () => { gym = null; build(); if (still) draw(performance.now()); });
  requestAnimationFrame(draw);
})();

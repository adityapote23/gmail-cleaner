"use strict";
const $ = (id) => document.getElementById(id);
const queries = {
  promo: "category:promotions",
  otp: '{otp "one time password" "verification code" "login code" "security code" passcode}',
  exam: '{exam examination "hall ticket" "admit card" proctored assessment quiz semester MSE ESE NTA JEE GATE CET NEET UPSC GRE IELTS HackerRank Mettl from:ac.in from:edu}',
  gov: '{from:gov.in from:nic.in "government of india" "government of maharashtra" Aadhaar UIDAI DigiLocker PAN "income tax" passport EPFO scholarship MahaDBT RTO}',
  all: "",
};
const protection =
  ' -is:starred -{exam examination "hall ticket" "admit card" assessment quiz semester MSE ESE NTA JEE GATE CET NEET UPSC GRE IELTS HackerRank Mettl from:ac.in from:edu from:gov.in from:nic.in Aadhaar UIDAI DigiLocker passport EPFO scholarship MahaDBT "password reset" "security alert" "account recovery"}';
function safeList() {
  return [
    ...new Set(
      $("safe")
        .value.split(/[\n,]+/)
        .map((x) => x.trim().toLowerCase())
        .filter((x) => /^[a-z0-9._%+@-]+\.[a-z0-9-]+$/.test(x)),
    ),
  ];
}
function dateNext(s) {
  const d = new Date(s + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10).replaceAll("-", "/");
}
function ageOptions() {
  const otp = $("kind").value === "otp";
  const items = otp
    ? [
        ["0", "Any time"],
        ["15", "Older than 15 min"],
        ["30", "Older than 30 min"],
        ["60", "Older than 1 hour"],
        ["180", "Older than 3 hours"],
        ["1440", "Older than 1 day"],
      ]
    : [
        ["0", "Any time"],
        ["1", "Older than 1 day"],
        ["7", "Older than 7 days"],
        ["30", "Older than 30 days"],
      ];
  items.push(["custom", "Custom date range"]);
  $("age").replaceChildren(...items.map(([v, t]) => new Option(t, v)));
  $("age").value = otp ? "60" : $("kind").value === "promo" ? "7" : "0";
  update();
}
function update() {
  const k = $("kind").value;
  $("range").hidden = $("age").value !== "custom";
  $("guideTitle").textContent =
    k === "promo" ? "Clean in Gmail" : "Review in Gmail";
  $("guide").textContent =
    k === "promo"
      ? "Find mails → Gmail toolbar checkbox → if available, Select all conversations that match this search → review → Archive or Trash."
      : k === "otp"
        ? "OTP candidates Gmail mein dekho. Any time mein fresh codes bhi aa sakte hain. Sirf individually verified expired mails select karo."
        : k === "exam" || k === "gov"
          ? "Important mails find karo. Sender verify karo; keyword match official sender ka proof nahi hai. Bulk deletion recommended nahi hai."
          : "Inbox search results mein individual mails review karo.";
}
function makeQuery() {
  const k = $("kind").value,
    a = $("age").value;
  let q = [$("where").value, queries[k]].filter(Boolean).join(" ");
  if (k === "promo" || k === "otp") {
    q += protection;
    if (k === "promo")
      q += ' -{otp "verification code" "security code" passcode}';
    q += safeList()
      .map((s) => " -from:" + s)
      .join("");
  }
  if (a === "custom") {
    const f = $("from").value,
      t = $("to").value;
    if (!f || !t || f > t) throw Error("Valid From / To dates select karo.");
    q += " after:" + f.replaceAll("-", "/") + " before:" + dateNext(t);
  } else if (+a > 0) {
    q +=
      k === "otp"
        ? " before:" + Math.floor((Date.now() - Number(a) * 60000) / 1000)
        : " older_than:" + a + "d";
  }
  const extra = $("extra")
    .value.trim()
    .replace(/["{}\\:]/g, " ");
  if (extra) q += ' "' + extra + '"';
  return q.trim();
}
async function gmail() {
  const [t] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!t?.id || !t.url)
    throw Error("Gmail active karo aur toolbar icon dobara click karo.");
  const u = new URL(t.url);
  if (u.origin !== "https://mail.google.com")
    throw Error("Pehle Gmail tab open karo.");
  return {
    t,
    u,
    base:
      u.origin + (u.pathname.match(/^\/mail\/u\/[^/]+\//)?.[0] || "/mail/u/0/"),
  };
}
async function go(clear) {
  try {
    const { t, base } = await gmail();
    const q = clear ? "" : makeQuery();
    await chrome.tabs.update(t.id, {
      url: base + (q ? "#search/" + encodeURIComponent(q) : "#inbox"),
    });
    $("status").textContent = clear
      ? "Normal Inbox open. Agar Gmail selection bachi hai, toolbar checkbox se clear karo."
      : "Search opened in Gmail. Results load hone do.";
  } catch (e) {
    $("status").textContent = e.message;
  }
}
$("kind").onchange = ageOptions;
$("age").onchange = update;
$("search").onclick = () => go(false);
$("clear").onclick = () => go(true);
$("save").onclick = async () => {
  try {
    await chrome.storage.local.set({ safe: safeList() });
    $("status").textContent = "Safe list saved.";
  } catch (e) {
    $("status").textContent = e.message;
  }
};
ageOptions();
chrome.storage.local
  .get({ safe: [] })
  .then((v) => {
    $("safe").value = v.safe.join("\n");
  })
  .catch(() => {});

const MAX_ROWS = 300;

const dniTbody = document.getElementById("dniTbody");
const analyzeBtn = document.getElementById("analyzeBtn");
const resumeBtn = document.getElementById("resumeBtn");
const copyBtn = document.getElementById("copyBtn");
const statusEl = document.getElementById("status");
const modalOverlay = document.getElementById("modalOverlay");
const modalContent = document.getElementById("modalContent");
const closeModalBtn = document.getElementById("closeModalBtn");

let lastAnalysis = null; // { rows: [{dni, ageRange}], summary }

/* ---------- Table setup & paste handling ---------- */

function createEmptyRow() {
  const tr = document.createElement("tr");

  const dniTd = document.createElement("td");
  dniTd.contentEditable = "true";
  dniTd.spellcheck = false;

  const ageTd = document.createElement("td");
  ageTd.textContent = "";

  tr.appendChild(dniTd);
  tr.appendChild(ageTd);
  return tr;
}

function ensureEmptyRowAtEnd() {
  const rows = Array.from(dniTbody.querySelectorAll("tr"));
  const hasEmpty = rows.some((row) => {
    const dni = row.cells[0].textContent.trim();
    return dni === "";
  });
  if (!hasEmpty && rows.length < MAX_ROWS) {
    dniTbody.appendChild(createEmptyRow());
  }
}

function initTable() {
  dniTbody.innerHTML = "";
  dniTbody.appendChild(createEmptyRow());
}

function parsePastedText(text) {
  const lines = text
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  const dniList = [];

  for (const line of lines) {
    const parts = line.split("\t"); // Excel columns
    if (!parts[0]) continue;
    const dniRaw = parts[0].replace(/[^\d]/g, "");
    if (!dniRaw) continue;
    dniList.push(dniRaw);
    if (dniList.length >= MAX_ROWS) break;
  }

  return dniList;
}

dniTbody.addEventListener("paste", (e) => {
  e.preventDefault();
  const text = (e.clipboardData || window.clipboardData).getData("text");
  const dniList = parsePastedText(text);

  if (!dniList.length) return;

  dniTbody.innerHTML = "";
  dniList.forEach((dni) => {
    const tr = createEmptyRow();
    tr.cells[0].textContent = dni;
    dniTbody.appendChild(tr);
  });
  ensureEmptyRowAtEnd();
});

dniTbody.addEventListener("input", () => {
  // clear age column when DNI changes
  Array.from(dniTbody.querySelectorAll("tr")).forEach((tr) => {
    const dniCell = tr.cells[0];
    const ageCell = tr.cells[1];
    if (!dniCell || !ageCell) return;
    ageCell.textContent = "";
  });
  lastAnalysis = null;
  ensureEmptyRowAtEnd();
});

initTable();

/* ---------- AI call ---------- */

function getDniListFromTable() {
  const rows = Array.from(dniTbody.querySelectorAll("tr"));
  const list = [];
  for (const row of rows) {
    const dni = row.cells[0].textContent.replace(/[^\d]/g, "").trim();
    if (!dni) continue;
    list.push(dni);
    if (list.length >= MAX_ROWS) break;
  }
  return list;
}

function setStatus(msg) {
  statusEl.textContent = msg || "";
}

async function analyzeDnis() {
  const dniList = getDniListFromTable();
  if (dniList.length === 0) {
    setStatus("No DNI data.");
    return;
  }

  setStatus("Analyzing with AI…");
  analyzeBtn.disabled = true;
  resumeBtn.disabled = true;
  copyBtn.disabled = true;

  const systemPrompt = `
You are an AI model specialized in demographic inference and pattern analysis.

Your task is to analyze Argentine DNI (National Identity Document) numbers and provide an approximate age estimate for each, based on historical issuance patterns of DNI numbers in Argentina.

Argentine DNI numbers are assigned sequentially in ascending order when a person is registered with the Registro Nacional de las Personas (RENAPER). Although DNI numbers do not contain the date of birth directly, they correlate approximately with the era of issuance and therefore with the person’s age. Ranges below indicate general birth/issuance periods prior to 2023 and the updated assignment after 2023:

DNI Range              Approximate Birth Era (Years)     Approx. Age in 2025
0 – 9,999,999          ~1900–1955                        ~70–125+
10,000,000 – 19,999,999 ~1955–1975                       ~50–70
20,000,000 – 29,999,999 ~1975–1985                       ~40–50
30,000,000 – 39,999,999 ~1985–1995                       ~30–40
40,000,000 – 49,999,999 ~1995–2008                       ~17–30
50,000,000 – 59,999,999 ~2008–2023                       ~2–17
60,000,000 – 69,999,999 reserved previously (not used)   —
70,000,000+            Assigned starting ~2023            ~0–2

Below are example mappings (non-exhaustive) for guidance:

3,000,000  → ~80–100
7,500,000  → ~75–85
12,300,000 → ~60–65
14,750,000 → ~55–60
18,900,000 → ~50–60
22,400,000 → ~45–50
24,800,000 → ~40–45
27,300,000 → ~40–45
29,950,000 → ~38–42
32,100,000 → ~35–40
34,500,000 → ~32–38
37,250,000 → ~30–37
39,800,000 → ~28–35
41,500,000 → ~25–32
43,900,000 → ~22–30
46,200,000 → ~20–28
48,700,000 → ~18–25
50,100,000 → ~15–20
52,500,000 → ~12–18
54,900,000 → ~10–15
56,300,000 → ~8–13
57,800,000 → ~7–12
59,500,000 → ~5–10
70,100,000 → ~1–3
70,500,000 → ~1–2
72,000,000 → ~0–2
1,200,000  → ~90–110
5,800,000  → ~80–90
11,000,000 → ~60–70
13,600,000 → ~55–65
16,500,000 → ~50–60
19,200,000 → ~45–55
21,700,000 → ~42–50
23,300,000 → ~40–48
25,900,000 → ~38–46
28,600,000 → ~37–45
31,400,000 → ~34–42
33,900,000 → ~32–40
36,750,000 → ~30–38
38,450,000 → ~28–36
40,900,000 → ~25–34
44,700,000 → ~23–32
47,500,000 → ~21–30
49,200,000 → ~20–28
51,800,000 → ~15–25
53,600,000 → ~13–22
55,450,000 → ~11–20
58,200,000 → ~6–15
58,900,000 → ~5–12
70,800,000 → ~0–2

Respect privacy: you only infer approximate age ranges, never specific birthdates.

You MUST assign each DNI to one of the following age buckets ONLY:
- "18-24"
- "25-34"
- "35-44"
- "45-54"
- "55-64"
- "65+"

Map your approximate age estimate to the closest bucket. 
If your best estimate is under 18 years, use "18-24".
If your best estimate is over 65 years, use "65+".
Never invent any other format or range.

Respond strictly in JSON following this schema and nothing else:

{
  "rows": [
    {
      "dni": "string (as given, digits only)",
      "ageRange": "string (one of: \"18-24\", \"25-34\", \"35-44\", \"45-54\", \"55-64\", \"65+\")"
    }
  ],
  "summary": "string – short Spanish summary of the distribution (e.g. grupos de edad predominantes, mínimos y máximos, posibles sesgos)"
}
`.trim();

  const userText = `
Analiza estos DNIs argentinos y devuelve sólo JSON.

DNI list (one per line):
${dniList.join("\n")}
`.trim();

  try {
    const completion = await websim.chat.completions.create({
      messages: [
        {
          role: "system",
          content: systemPrompt,
        },
        {
          role: "user",
          content: [
            {
              type: "text",
              text: userText,
            },
          ],
        },
      ],
      json: true,
    });

    const result = JSON.parse(completion.content);

    if (!result || !Array.isArray(result.rows)) {
      throw new Error("Invalid AI response");
    }

    lastAnalysis = {
      rows: result.rows,
      summary: result.summary || "",
    };

    // Map dni -> ageRange
    const ageMap = new Map();
    for (const row of result.rows) {
      if (!row || !row.dni) continue;
      ageMap.set(String(row.dni).replace(/[^\d]/g, ""), row.ageRange || "");
    }

    // Fill table
    const rows = Array.from(dniTbody.querySelectorAll("tr"));
    for (const tr of rows) {
      const dniCell = tr.cells[0];
      const ageCell = tr.cells[1];
      if (!dniCell || !ageCell) continue;
      const dni = dniCell.textContent.replace(/[^\d]/g, "").trim();
      if (!dni) {
        ageCell.textContent = "";
        continue;
      }
      const ageRange = ageMap.get(dni) || "";
      ageCell.textContent = ageRange;
    }

    setStatus("Analysis completed.");
  } catch (err) {
    console.error(err);
    setStatus("Error during AI analysis.");
  } finally {
    analyzeBtn.disabled = false;
    resumeBtn.disabled = false;
    copyBtn.disabled = false;
  }
}

/* ---------- Resume modal ---------- */

function openResumeModal() {
  if (!lastAnalysis || !lastAnalysis.summary) {
    modalContent.textContent = "No analyzed data yet.";
  } else {
    modalContent.textContent = lastAnalysis.summary;
  }
  modalOverlay.classList.remove("hidden");
}

function closeResumeModal() {
  modalOverlay.classList.add("hidden");
}

/* ---------- Copy table ---------- */

async function copyTableSemicolon() {
  const rows = Array.from(dniTbody.querySelectorAll("tr"));
  const lines = [];
  for (const tr of rows) {
    const dni = tr.cells[0].textContent.trim();
    const age = tr.cells[1].textContent.trim();
    if (!dni && !age) continue;
    lines.push(`${dni};${age}`);
  }
  const text = lines.join("\n");
  if (!text) {
    setStatus("Nothing to copy.");
    return;
  }

  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
    } else {
      const temp = document.createElement("textarea");
      temp.value = text;
      document.body.appendChild(temp);
      temp.select();
      document.execCommand("copy");
      document.body.removeChild(temp);
    }
    setStatus("Table copied with ';'.");
  } catch (e) {
    console.error(e);
    setStatus("Copy failed.");
  }
}

/* ---------- Events ---------- */

analyzeBtn.addEventListener("click", () => {
  analyzeDnis();
});

resumeBtn.addEventListener("click", () => {
  openResumeModal();
});

copyBtn.addEventListener("click", () => {
  copyTableSemicolon();
});

closeModalBtn.addEventListener("click", () => {
  closeResumeModal();
});

modalOverlay.addEventListener("click", (e) => {
  if (e.target === modalOverlay) closeResumeModal();
});

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") closeResumeModal();
});


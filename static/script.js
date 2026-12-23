const $ = (id) => document.getElementById(id);
const form = $("form");
const panel = document.querySelector("aside");
const textFields = ["person_home_ownership", "loan_intent", "loan_grade", "cb_person_default_on_file"];

const samples = {
  steady: { person_age: 34, person_income: 85000, person_home_ownership: "MORTGAGE", person_emp_length: 8,
    loan_amnt: 8000, loan_int_rate: 7.5, loan_intent: "HOMEIMPROVEMENT", loan_grade: "A",
    cb_person_default_on_file: "N", cb_person_cred_hist_length: 10 },
  stretched: { person_age: 23, person_income: 28000, person_home_ownership: "RENT", person_emp_length: 1,
    loan_amnt: 14000, loan_int_rate: 16.5, loan_intent: "MEDICAL", loan_grade: "E",
    cb_person_default_on_file: "Y", cb_person_cred_hist_length: 2 },
};

// Same definition as the training data: a fraction, to 2 decimals
function ratio() {
  const income = Number(form.person_income.value);
  const amount = Number(form.loan_amnt.value);
  return income > 0 && amount > 0 ? Math.round((amount / income) * 100) / 100 : null;
}

function refresh() {
  const r = ratio();
  $("ratio").textContent = r === null ? "–" : `${Math.round(r * 100)}%`;
  if (panel.matches(".low, .high")) {
    panel.classList.add("stale");
    $("note").textContent = "The form has changed. Check risk again to update.";
  }
}
form.addEventListener("input", refresh);

document.querySelectorAll("[data-sample]").forEach((button) =>
  button.addEventListener("click", () => {
    for (const [name, value] of Object.entries(samples[button.dataset.sample])) form[name].value = value;
    refresh();
  })
);

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const data = {};
  for (const [name, value] of new FormData(form)) {
    data[name] = textFields.includes(name) ? value : Number(value);
  }
  data.loan_percent_income = ratio();

  const button = $("submit");
  button.disabled = true;
  button.textContent = "Checking…";
  try {
    const response = await fetch("/predict", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    if (!response.ok) throw new Error(`Server returned ${response.status}`);
    show(await response.json());
  } catch (error) {
    panel.className = "";
    $("verdict").textContent = "Check failed";
    $("percent").textContent = "–";
    $("fill").style.width = "0";
    $("mark").hidden = true;
    $("note").textContent = `${error.message}. Try again, or check the server logs.`;
  } finally {
    button.disabled = false;
    button.textContent = "Check risk";
  }
});

function show(result) {
  const p = result["Default probability"] * 100;
  const t = result["Threshold"] * 100;
  const high = result["Default prediction"] === 1;
  panel.className = high ? "high" : "low";
  $("verdict").textContent = result["Result"];
  $("percent").textContent = `${p.toFixed(1)}%`;
  $("fill").style.width = `${p}%`;
  $("mark").hidden = false;
  $("mark").style.left = `${t}%`;
  $("note").textContent = `Chance of default. The white line marks the ${t.toFixed(1)}% cut-off for high risk.`;
  if (window.innerWidth <= 800) panel.scrollIntoView({ behavior: "smooth" });
}

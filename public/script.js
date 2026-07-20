let questions = [];

async function loadQuestions() {
  try {
    const data = await apiRequest('/api/quiz/questions', { method: 'GET' });
    // adapt server shape to frontend expectations
    questions = data.questions.map((q) => ({
      question: q.question_text,
      options: q.options.map((o) => o.text),
      answer: typeof q.answer === 'number' ? q.answer : -1,
      explanation: q.explanation
    }));
  } catch (err) {
    console.error('Não foi possível carregar perguntas:', err);
    questions = [];
  }
}

const state = {
  currentQuestion: 0,
  score: 0,
  answered: false,
  user: null,
  completed: false
};

const elements = {
  themeButton: document.getElementById("tema"),
  question: document.getElementById("pergunta"),
  options: document.getElementById("opcoes"),
  feedback: document.getElementById("resultado"),
  nextButton: document.getElementById("proxima"),
  progressText: document.getElementById("quiz-progresso"),
  scoreText: document.getElementById("quiz-pontuacao"),
  progressBar: document.getElementById("barra-progresso"),
  authArea: document.getElementById("auth-area"),
  dashboard: document.getElementById("dashboard"),
  accountStatus: document.getElementById("estado-conta"),
  userName: document.getElementById("user-name"),
  userEmail: document.getElementById("user-email"),
  history: document.getElementById("historico"),
  loginForm: document.getElementById("form-login"),
  registerForm: document.getElementById("form-register"),
  loginMessage: document.getElementById("login-message"),
  registerMessage: document.getElementById("register-message"),
  logoutButton: document.getElementById("logout")
};

function applySavedTheme() {
  const savedTheme = localStorage.getItem("food-safety-theme");
  const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
  const useDark = savedTheme ? savedTheme === "dark" : prefersDark;
  document.body.classList.toggle("dark", useDark);
  elements.themeButton.textContent = useDark ? "☀" : "☾";
}

function toggleTheme() {
  const darkMode = document.body.classList.toggle("dark");
  localStorage.setItem("food-safety-theme", darkMode ? "dark" : "light");
  elements.themeButton.textContent = darkMode ? "☀" : "☾";
}

function renderQuestion() {
  const item = questions[state.currentQuestion];
  state.answered = false;
  state.completed = false;
  elements.question.textContent = item.question;
  elements.options.innerHTML = "";
  elements.feedback.textContent = "";
  elements.feedback.className = "feedback";
  elements.nextButton.classList.add("hidden");

  elements.progressText.textContent = `Pergunta ${state.currentQuestion + 1} de ${questions.length}`;
  elements.scoreText.textContent = `${state.score} ${state.score === 1 ? "ponto" : "pontos"}`;
  elements.progressBar.style.width = `${((state.currentQuestion + 1) / questions.length) * 100}%`;

  item.options.forEach((option, index) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "quiz-option";
    button.textContent = option;
    button.addEventListener("click", () => answerQuestion(index));
    elements.options.appendChild(button);
  });
}

function answerQuestion(selectedIndex) {
  if (state.answered) return;
  state.answered = true;

  const item = questions[state.currentQuestion];
  const buttons = [...elements.options.querySelectorAll("button")];
  const isCorrect = selectedIndex === item.answer;

  buttons.forEach((button, index) => {
    button.disabled = true;
    if (index === item.answer) button.classList.add("correct");
    if (index === selectedIndex && !isCorrect) button.classList.add("incorrect");
  });

  if (isCorrect) {
    state.score += 1;
    elements.feedback.textContent = item.explanation;
    elements.feedback.classList.add("success");
  } else {
    elements.feedback.textContent = `Resposta incorreta. A resposta certa é: ${item.options[item.answer]}.`;
    elements.feedback.classList.add("error");
  }

  elements.scoreText.textContent = `${state.score} ${state.score === 1 ? "ponto" : "pontos"}`;
  elements.nextButton.textContent = state.currentQuestion === questions.length - 1 ? "Ver resultado" : "Próxima pergunta";
  elements.nextButton.classList.remove("hidden");
}

async function nextQuestion() {
  if (state.completed) {
    restartQuiz();
    return;
  }

  if (!state.answered) return;

  if (state.currentQuestion < questions.length - 1) {
    state.currentQuestion += 1;
    renderQuestion();
    return;
  }

  await finishQuiz();
}

async function finishQuiz() {
  const total = questions.length;
  const percentage = Math.round((state.score / total) * 100);

  elements.question.textContent = `Resultado final: ${state.score}/${total} (${percentage}%)`;
  elements.options.innerHTML = "";
  elements.feedback.textContent = state.user
    ? "Resultado concluído. A guardar no teu histórico..."
    : "Resultado concluído. Inicia sessão para guardares os próximos resultados.";
  elements.feedback.className = "feedback success";
  elements.progressText.textContent = "Quiz concluído";
  elements.progressBar.style.width = "100%";
  state.completed = true;
  elements.nextButton.textContent = "Repetir quiz";
  elements.nextButton.classList.remove("hidden");

  if (state.user) {
    try {
      await apiRequest("/api/quiz/results", {
        method: "POST",
        body: JSON.stringify({ score: state.score, total })
      });
      elements.feedback.textContent = "Resultado concluído e guardado no teu histórico.";
      await loadHistory();
    } catch (error) {
      elements.feedback.textContent = `Quiz concluído, mas não foi possível guardar o resultado: ${error.message}`;
      elements.feedback.className = "feedback error";
    }
  }
}

function restartQuiz() {
  state.currentQuestion = 0;
  state.score = 0;
  state.answered = false;
  state.completed = false;
  renderQuestion();
}

async function apiRequest(url, options = {}) {
  const response = await fetch(url, {
    credentials: "same-origin",
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {})
    },
    ...options
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.message || "Ocorreu um erro inesperado.");
  }
  return data;
}

function setFormMessage(element, message, type = "") {
  element.textContent = message;
  element.className = `form-message ${type}`.trim();
}

async function handleLogin(event) {
  event.preventDefault();
  setFormMessage(elements.loginMessage, "A iniciar sessão...");

  const formData = new FormData(elements.loginForm);
  try {
    const data = await apiRequest("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({
        email: formData.get("email"),
        password: formData.get("password")
      })
    });
    elements.loginForm.reset();
    setFormMessage(elements.loginMessage, "Sessão iniciada com sucesso.", "success");
    setAuthenticatedUser(data.user);
    await loadHistory();
  } catch (error) {
    setFormMessage(elements.loginMessage, error.message, "error");
  }
}

async function handleRegister(event) {
  event.preventDefault();
  setFormMessage(elements.registerMessage, "A criar conta...");

  const formData = new FormData(elements.registerForm);
  try {
    const data = await apiRequest("/api/auth/register", {
      method: "POST",
      body: JSON.stringify({
        name: formData.get("name"),
        email: formData.get("email"),
        password: formData.get("password")
      })
    });
    elements.registerForm.reset();
    setFormMessage(elements.registerMessage, "Conta criada e sessão iniciada.", "success");
    setAuthenticatedUser(data.user);
    await loadHistory();
  } catch (error) {
    setFormMessage(elements.registerMessage, error.message, "error");
  }
}

function setAuthenticatedUser(user) {
  state.user = user;
  elements.authArea.classList.add("hidden");
  elements.dashboard.classList.remove("hidden");
  elements.userName.textContent = user.name;
  elements.userEmail.textContent = user.email;
  elements.accountStatus.textContent = "Sessão iniciada. Os resultados do quiz podem agora ser guardados na tua conta.";
}

function setLoggedOutState() {
  state.user = null;
  elements.authArea.classList.remove("hidden");
  elements.dashboard.classList.add("hidden");
  elements.accountStatus.textContent = "Cria uma conta ou inicia sessão para guardar o histórico dos teus resultados.";
}

async function checkSession() {
  try {
    const data = await apiRequest("/api/auth/me", { method: "GET" });
    setAuthenticatedUser(data.user);
    await loadHistory();
  } catch {
    setLoggedOutState();
  }
}

async function handleLogout() {
  try {
    await apiRequest("/api/auth/logout", { method: "POST", body: "{}" });
  } finally {
    setLoggedOutState();
  }
}

async function loadHistory() {
  if (!state.user) return;

  try {
    const data = await apiRequest("/api/quiz/results", { method: "GET" });
    if (!data.results.length) {
      elements.history.innerHTML = '<p class="empty-state">Ainda não existem resultados guardados.</p>';
      return;
    }

    elements.history.innerHTML = data.results.map((result) => {
      const date = new Date(result.created_at).toLocaleString("pt-PT", {
        dateStyle: "medium",
        timeStyle: "short"
      });
      const percentage = Math.round((result.score / result.total) * 100);
      return `
        <div class="history-item">
          <span>${date}</span>
          <strong>${result.score}/${result.total} · ${percentage}%</strong>
        </div>
      `;
    }).join("");
  } catch (error) {
    elements.history.innerHTML = `<p class="empty-state">${error.message}</p>`;
  }
}

async function init() {
  applySavedTheme();
  elements.themeButton.addEventListener("click", toggleTheme);
  elements.nextButton.addEventListener("click", nextQuestion);
  elements.loginForm.addEventListener("submit", handleLogin);
  elements.registerForm.addEventListener("submit", handleRegister);
  elements.logoutButton.addEventListener("click", handleLogout);

  await loadQuestions();
  if (!questions.length) {
    elements.question.textContent = "Não foi possível carregar o quiz. Tenta novamente mais tarde.";
    elements.options.innerHTML = "";
  } else {
    renderQuestion();
  }

  checkSession();
}

init();

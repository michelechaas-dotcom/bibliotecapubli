// Se publicar a API (ex.: Render), troque pela URL pública (sem barra final).
const API_BASE_URL = "https://bibliotecapubli-1.onrender.com";

const userForm = document.querySelector("#user-form");
const bookForm = document.querySelector("#book-form");
const loanForm = document.querySelector("#loan-form");
const userList = document.querySelector("#user-list");
const bookList = document.querySelector("#book-list");
const loanList = document.querySelector("#loan-list");
const userSelect = document.querySelector("#user-select");
const bookSelect = document.querySelector("#book-select");
const userCounter = document.querySelector("#user-counter");
const bookCounter = document.querySelector("#book-counter");
const loanCounter = document.querySelector("#loan-counter");
const feedback = document.querySelector("#feedback");
const connection = document.querySelector("#connection");

/* ============ FUNÇÕES AUXILIARES ============ */
async function api(path, options = {}) {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers: { "Content-Type": "application/json", ...(options.headers || {}) }
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data?.error || `Erro HTTP ${response.status}`);
  return data;
}

function message(text, error = false) {
  feedback.textContent = text;
  feedback.style.color = error ? "#a32c2c" : "#168451";
}

async function check() {
  try {
    await api("/health");
    connection.textContent = "API conectada";
    connection.classList.remove("error");
  } catch {
    connection.textContent = "API desconectada";
    connection.classList.add("error");
  }
}

function formatDate(iso) {
  return iso ? new Date(iso).toLocaleDateString("pt-BR") : "-";
}

function button(label, cls, fn) {
  const b = document.createElement("button");
  b.textContent = label;
  b.className = cls;
  b.addEventListener("click", fn);
  return b;
}

// Monta um card genérico: título, descrição e botões de ação
function card(title, description, buttons, done = false) {
  const article = document.createElement("article");
  article.className = `card${done ? " done" : ""}`;

  const main = document.createElement("div");
  const h = document.createElement("h3");
  h.textContent = title;
  const p = document.createElement("p");
  p.textContent = description;
  main.append(h, p);

  const actions = document.createElement("div");
  actions.className = "card-actions";
  actions.append(...buttons);

  article.append(main, actions);
  return article;
}

function emptyMessage(text) {
  const p = document.createElement("p");
  p.className = "empty";
  p.textContent = text;
  return p;
}

/* ============ USUÁRIOS ============ */
function userCard(user) {
  return card(user.name, user.email, [
    button("Editar", "secondary", async () => {
      const name = prompt("Novo nome:", user.name);
      if (name === null) return;
      const email = prompt("Novo e-mail:", user.email);
      if (email === null) return;
      await updateUser(user.id, { name, email });
    }),
    button("Excluir", "danger", () => {
      if (confirm(`Excluir "${user.name}"?`)) removeUser(user.id);
    })
  ]);
}

async function loadUsers() {
  try {
    const users = await api("/api/users");
    userList.replaceChildren();
    userCounter.textContent = `(${users.length})`;

    if (!users.length) userList.append(emptyMessage("Nenhum usuário cadastrado."));
    users.forEach((u) => userList.append(userCard(u)));

    // Select do formulário de empréstimo
    userSelect.replaceChildren(new Option("Selecione o usuário", ""));
    users.forEach((u) => userSelect.append(new Option(u.name, u.id)));
  } catch (e) {
    userList.replaceChildren(emptyMessage("Não foi possível carregar. Verifique a API e sua URL."));
    message(e.message, true);
  }
}

async function updateUser(id, changes) {
  try {
    await api(`/api/users/${id}`, { method: "PUT", body: JSON.stringify(changes) });
    message("Usuário atualizado.");
    await loadAll();
  } catch (e) {
    message(e.message, true);
  }
}

async function removeUser(id) {
  try {
    await api(`/api/users/${id}`, { method: "DELETE" });
    message("Usuário excluído.");
    await loadAll();
  } catch (e) {
    message(e.message, true);
  }
}

/* ============ LIVROS ============ */
function bookCard(book) {
  return card(
    book.title,
    `${book.author} • ${book.available ? "Disponível" : "Emprestado"}`,
    [
      button("Editar", "secondary", async () => {
        const title = prompt("Novo título:", book.title);
        if (title === null) return;
        const author = prompt("Novo autor:", book.author);
        if (author === null) return;
        await updateBook(book.id, { title, author });
      }),
      button("Excluir", "danger", () => {
        if (confirm(`Excluir "${book.title}"?`)) removeBook(book.id);
      })
    ]
  );
}

async function loadBooks() {
  try {
    const books = await api("/api/books");
    bookList.replaceChildren();
    bookCounter.textContent = `(${books.length})`;

    if (!books.length) bookList.append(emptyMessage("Nenhum livro cadastrado."));
    books.forEach((b) => bookList.append(bookCard(b)));

    // No select de empréstimo, só livros disponíveis
    bookSelect.replaceChildren(new Option("Selecione o livro", ""));
    books.filter((b) => b.available).forEach((b) => bookSelect.append(new Option(b.title, b.id)));
  } catch (e) {
    bookList.replaceChildren(emptyMessage("Não foi possível carregar. Verifique a API e sua URL."));
    message(e.message, true);
  }
}

async function updateBook(id, changes) {
  try {
    await api(`/api/books/${id}`, { method: "PUT", body: JSON.stringify(changes) });
    message("Livro atualizado.");
    await loadAll();
  } catch (e) {
    message(e.message, true);
  }
}

async function removeBook(id) {
  try {
    await api(`/api/books/${id}`, { method: "DELETE" });
    message("Livro excluído.");
    await loadAll();
  } catch (e) {
    message(e.message, true);
  }
}

/* ============ EMPRÉSTIMOS ============ */
function loanCard(loan) {
  const returned = Boolean(loan.returnDate);
  const description =
    `${loan.userName} • Retirada: ${formatDate(loan.loanDate)} • ` +
    (returned ? `Devolvido em: ${formatDate(loan.returnDate)}` : "Em aberto");

  const buttons = returned ? [] : [button("Devolver", "success", () => returnLoan(loan.id))];
  return card(loan.bookTitle, description, buttons, returned);
}

async function loadLoans() {
  try {
    const loans = await api("/api/loans");
    loanList.replaceChildren();
    loanCounter.textContent = `(${loans.length})`;

    if (!loans.length) loanList.append(emptyMessage("Nenhum empréstimo registrado."));
    loans.forEach((l) => loanList.append(loanCard(l)));
  } catch (e) {
    loanList.replaceChildren(emptyMessage("Não foi possível carregar. Verifique a API e sua URL."));
    message(e.message, true);
  }
}

async function returnLoan(id) {
  try {
    await api(`/api/loans/${id}/return`, { method: "PUT" });
    message("Livro devolvido!");
    await loadAll();
  } catch (e) {
    message(e.message, true);
  }
}

/* ============ FORMULÁRIOS ============ */
userForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const d = new FormData(userForm);
  try {
    await api("/api/users", {
      method: "POST",
      body: JSON.stringify({ name: d.get("name"), email: d.get("email") })
    });
    userForm.reset();
    message("Usuário cadastrado!");
    await loadAll();
  } catch (err) {
    message(err.message, true);
  }
});

bookForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const d = new FormData(bookForm);
  try {
    await api("/api/books", {
      method: "POST",
      body: JSON.stringify({ title: d.get("title"), author: d.get("author") })
    });
    bookForm.reset();
    message("Livro cadastrado!");
    await loadAll();
  } catch (err) {
    message(err.message, true);
  }
});

loanForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const d = new FormData(loanForm);
  try {
    await api("/api/loans", {
      method: "POST",
      body: JSON.stringify({ userId: d.get("userId"), bookId: d.get("bookId") })
    });
    message("Empréstimo registrado!");
    await loadAll();
  } catch (err) {
    message(err.message, true);
  }
});

/* ============ INICIALIZAÇÃO ============ */
async function loadAll() {
  await Promise.all([loadUsers(), loadBooks(), loadLoans()]);
}

check();
loadAll();
setInterval(check, 5000); // confere a conexão a cada 5 segundos

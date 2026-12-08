const express = require("express");
const path = require("path");
const { randomUUID } = require("crypto");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
// Serve o frontend (pasta public) na mesma origem da API, por isso não precisa de cors
app.use(express.static(path.join(__dirname, "public")));

// Armazenamento em memória: didático e temporário.
let users = [
  { id: randomUUID(), name: "Ana Souza", email: "ana@email.com" },
  { id: randomUUID(), name: "Carlos Lima", email: "carlos@email.com" }
];

let books = [
  { id: randomUUID(), title: "Dom Casmurro", author: "Machado de Assis", available: true },
  { id: randomUUID(), title: "O Cortiço", author: "Aluísio Azevedo", available: true }
];

let loans = [];

// Verifica se um usuário/livro tem empréstimo ainda em aberto
const hasActiveLoan = (field, id) =>
  loans.some((l) => l[field] === id && !l.returnDate);

app.get("/health", (req, res) =>
  res.json({ status: "ok", service: "biblioteca-api", timestamp: new Date().toISOString() })
);

/* ===================== USUÁRIOS ===================== */
app.get("/api/users", (req, res) => res.json(users));

app.post("/api/users", (req, res) => {
  const name = String(req.body.name || "").trim();
  const email = String(req.body.email || "").trim().toLowerCase();
  if (!name) return res.status(400).json({ error: "Informe o nome do usuário." });
  if (!email) return res.status(400).json({ error: "Informe o e-mail do usuário." });
  if (users.some((u) => u.email === email))
    return res.status(409).json({ error: "Já existe um usuário com esse e-mail." });

  const user = { id: randomUUID(), name, email };
  users.unshift(user);
  res.status(201).json(user);
});

app.put("/api/users/:id", (req, res) => {
  const user = users.find((u) => u.id === req.params.id);
  if (!user) return res.status(404).json({ error: "Usuário não encontrado." });

  if (typeof req.body.name === "string") {
    const name = req.body.name.trim();
    if (!name) return res.status(400).json({ error: "O nome não pode ficar vazio." });
    user.name = name;
  }
  if (typeof req.body.email === "string") {
    const email = req.body.email.trim().toLowerCase();
    if (!email) return res.status(400).json({ error: "O e-mail não pode ficar vazio." });
    if (users.some((u) => u.email === email && u.id !== user.id))
      return res.status(409).json({ error: "Já existe um usuário com esse e-mail." });
    user.email = email;
  }
  res.json(user);
});

app.delete("/api/users/:id", (req, res) => {
  const i = users.findIndex((u) => u.id === req.params.id);
  if (i < 0) return res.status(404).json({ error: "Usuário não encontrado." });
  if (hasActiveLoan("userId", req.params.id))
    return res.status(409).json({ error: "Usuário possui empréstimo em aberto." });

  const [removed] = users.splice(i, 1);
  res.json({ message: "Usuário removido.", user: removed });
});

/* ===================== LIVROS ===================== */
app.get("/api/books", (req, res) => res.json(books));

app.post("/api/books", (req, res) => {
  const title = String(req.body.title || "").trim();
  const author = String(req.body.author || "").trim();
  if (!title) return res.status(400).json({ error: "Informe o título do livro." });
  if (!author) return res.status(400).json({ error: "Informe o autor do livro." });

  const book = { id: randomUUID(), title, author, available: true };
  books.unshift(book);
  res.status(201).json(book);
});

app.put("/api/books/:id", (req, res) => {
  const book = books.find((b) => b.id === req.params.id);
  if (!book) return res.status(404).json({ error: "Livro não encontrado." });

  if (typeof req.body.title === "string") {
    const title = req.body.title.trim();
    if (!title) return res.status(400).json({ error: "O título não pode ficar vazio." });
    book.title = title;
  }
  if (typeof req.body.author === "string") {
    const author = req.body.author.trim();
    if (!author) return res.status(400).json({ error: "O autor não pode ficar vazio." });
    book.author = author;
  }
  res.json(book);
});

app.delete("/api/books/:id", (req, res) => {
  const i = books.findIndex((b) => b.id === req.params.id);
  if (i < 0) return res.status(404).json({ error: "Livro não encontrado." });
  if (hasActiveLoan("bookId", req.params.id))
    return res.status(409).json({ error: "Livro está emprestado no momento." });

  const [removed] = books.splice(i, 1);
  res.json({ message: "Livro removido.", book: removed });
});

/* ===================== EMPRÉSTIMOS ===================== */
app.get("/api/loans", (req, res) => {
  // Junta os nomes para o frontend exibir sem precisar de várias consultas
  const result = loans.map((l) => ({
    ...l,
    userName: users.find((u) => u.id === l.userId)?.name || "(removido)",
    bookTitle: books.find((b) => b.id === l.bookId)?.title || "(removido)"
  }));
  res.json(result);
});

app.post("/api/loans", (req, res) => {
  const { userId, bookId } = req.body;
  const user = users.find((u) => u.id === userId);
  const book = books.find((b) => b.id === bookId);

  if (!user) return res.status(404).json({ error: "Usuário não encontrado." });
  if (!book) return res.status(404).json({ error: "Livro não encontrado." });
  if (!book.available) return res.status(409).json({ error: "Livro indisponível no momento." });

  const loan = {
    id: randomUUID(),
    userId,
    bookId,
    loanDate: new Date().toISOString(),
    returnDate: null
  };
  loans.unshift(loan);
  book.available = false;
  res.status(201).json(loan);
});

app.put("/api/loans/:id/return", (req, res) => {
  const loan = loans.find((l) => l.id === req.params.id);
  if (!loan) return res.status(404).json({ error: "Empréstimo não encontrado." });
  if (loan.returnDate) return res.status(400).json({ error: "Este livro já foi devolvido." });

  loan.returnDate = new Date().toISOString();
  const book = books.find((b) => b.id === loan.bookId);
  if (book) book.available = true;
  res.json(loan);
});

app.use((req, res) => res.status(404).json({ error: "Rota não encontrada." }));

app.listen(PORT, "0.0.0.0", () => console.log(`API ouvindo na porta ${PORT}`));
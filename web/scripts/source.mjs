// Copies the code behind each request out of every API and into data/source.json, for the Source tab.
// The web app's image is built from web/ alone, so it cannot read the APIs' folders itself.
//
//   node scripts/source.mjs          writes the file
//   node scripts/source.mjs --check  fails if the file is out of date
import { readFileSync, writeFileSync } from "node:fs";
import { endpoints } from "../lib/endpoints.ts";
import { languages } from "../lib/languages.ts";

const root = new URL("../../", import.meta.url);
const output = new URL("../data/source.json", import.meta.url);

/**
 * For each API and request: the file, then text from the first line of each piece of code to show,
 * with the handler first and then what it relies on. The text must be on one line only.
 */
const pieces = {
  "go-gin": {
    "List books": [["books.go", "bookHandler) index("]],
    "Read a book": [["books.go", "bookHandler) show(", "bookHandler) find("]],
    "Add a book": [["books.go", "bookHandler) store(", "func fill("]],
    "Change a book": [["books.go", "bookHandler) update(", "bookHandler) find(", "func fill("]],
    "Delete a book": [["books.go", "bookHandler) destroy(", "bookHandler) find("]],
    "Ask a slow service": [["wait.go", "func wait(", "func ask("]],
    "Count primes": [["primes.go", "func primes(", "func countPrimes("]],
    "Stream books": [["stream.go", "func stream("]],
    "Who is signed in": [["auth.go", "func me("]],
    "About this API": [["router.go", 'router.Match(read, "/"']],
  },
  "go-laravel": {
    "List books": [["handlers/books/books.go", "func Index("]],
    "Read a book": [["handlers/books/books.go", "func Show(", "func found(", "func (Find) Handle("]],
    "Add a book": [
      ["handlers/books/books.go", "func Store(", "type StoreBook", "func (f *StoreBook) Rules(", "func validate["],
    ],
    "Change a book": [
      [
        "handlers/books/books.go",
        "func Update(",
        "type UpdateBook",
        "func (f *UpdateBook) Rules(",
        "func validate[",
        "func found(",
        "func (Find) Handle(",
      ],
    ],
    "Delete a book": [["handlers/books/books.go", "func Destroy(", "func found(", "func (Find) Handle("]],
    "Ask a slow service": [["handlers/wait/wait.go", "func Show(", "func unanswered("]],
    "Count primes": [["handlers/primes/primes.go", "func Show(", "func countPrimes("]],
    "Stream books": [["handlers/stream/stream.go", "func Show("]],
    "Who is signed in": [["handlers/sessions/sessions.go", "func Show("]],
    "About this API": [["routes/api.go", "func about("]],
  },
  "javascript-express": {
    "List books": [["routes/books.js", ".get(async"]],
    "Read a book": [["routes/books.js", ".get(findBook", "function findBook("]],
    "Add a book": [["routes/books.js", ".post(readJson", "const text =", "const Book =", "function validate("]],
    "Change a book": [
      ["routes/books.js", ".put(findBook", "const text =", "const Book =", "function validate(", "function findBook("],
    ],
    "Delete a book": [["routes/books.js", ".delete(findBook", "function findBook("]],
    "Ask a slow service": [["routes/work.js", "router.route('/wait')", "function askSlowService("]],
    "Count primes": [["routes/work.js", "router.route('/primes')", "function countPrimes("]],
    "Stream books": [["routes/work.js", "router.route('/stream')"]],
    "Who is signed in": [["app.js", "app.route('/me')"]],
    "About this API": [["app.js", "app.route('/')"]],
  },
  "javascript-hono": {
    "List books": [["src/books.js", "app.get('/books',"]],
    "Read a book": [["src/books.js", "app.get('/books/:id'", "function findBook("]],
    "Add a book": [["src/books.js", "app.post('/books'", "const text =", "const Book =", "function validate("]],
    "Change a book": [
      ["src/books.js", "app.put('/books/:id'", "const text =", "const Book =", "function validate(", "function findBook("],
    ],
    "Delete a book": [["src/books.js", "app.delete('/books/:id'", "function findBook("]],
    "Ask a slow service": [["src/work.js", "app.get('/wait'", "function askSlowService("]],
    "Count primes": [["src/work.js", "app.get('/primes'", "function countPrimes("]],
    "Stream books": [["src/work.js", "app.get('/stream'"]],
    "Who is signed in": [["src/index.js", "app.get('/me'"]],
    "About this API": [["src/index.js", "app.get('/',"]],
  },
  "python-flask": {
    "List books": [["app.py", "def get_books("]],
    "Read a book": [["app.py", "def get_book_by_id(", "def find_book("]],
    "Add a book": [["app.py", "def create_book(", "class BookSchema(", "def validated(", "def read_json("]],
    "Change a book": [
      ["app.py", "def update_book(", "class BookSchema(", "def validated(", "def read_json(", "def find_book("],
    ],
    "Delete a book": [["app.py", "def delete_book(", "def find_book("]],
    "Ask a slow service": [["app.py", "def wait("]],
    "Count primes": [["app.py", "def count_primes("]],
    "Stream books": [["app.py", "def stream_books(", "def book_lines("]],
    "Who is signed in": [["app.py", "def me("]],
    "About this API": [["app.py", "def index("]],
  },
  "python-fastapi": {
    "List books": [["app.py", "def get_books("]],
    "Read a book": [["app.py", "def get_book(", "def find_book("]],
    "Add a book": [["app.py", "def create_book(", "Text = Annotated", "class NewBook(", "def validated("]],
    "Change a book": [["app.py", "def update_book(", "Text = Annotated", "class BookChanges(", "def validated(", "def find_book("]],
    "Delete a book": [["app.py", "def delete_book(", "def find_book("]],
    "Ask a slow service": [["app.py", "def wait(", "def lifespan("]],
    "Count primes": [["app.py", "def count_primes("]],
    "Stream books": [["app.py", "def stream_books(", "class NdjsonResponse("]],
    "Who is signed in": [["app.py", "def me("]],
    "About this API": [["app.py", "def index("]],
  },
  "php-laravel": {
    "List books": [["app/Http/Controllers/BookController.php", "function index("]],
    "Read a book": [["app/Http/Controllers/BookController.php", "function show("]],
    "Add a book": [
      ["app/Http/Controllers/BookController.php", "function store("],
      ["app/Http/Requests/BookRequest.php", "class BookRequest"],
    ],
    "Change a book": [
      ["app/Http/Controllers/BookController.php", "function update("],
      ["app/Http/Requests/BookRequest.php", "class BookRequest"],
    ],
    "Delete a book": [["app/Http/Controllers/BookController.php", "function destroy("]],
    "Ask a slow service": [["app/Http/Controllers/WaitController.php", "function __invoke(", "function ask("]],
    "Count primes": [["app/Http/Controllers/PrimeController.php", "function __invoke(", "function count("]],
    "Stream books": [["app/Http/Controllers/StreamController.php", "function __invoke("]],
    "Who is signed in": [["app/Http/Controllers/AuthController.php", "function show("]],
    "About this API": [["routes/api.php", "Route::get('/',"]],
  },
  "php-symfony": {
    "List books": [["src/Controller/BookController.php", "function index("]],
    "Read a book": [["src/Controller/BookController.php", "function show(", "function find("]],
    "Add a book": [["src/Controller/BookController.php", "function create("], ["src/BookInput.php", "function read("]],
    "Change a book": [["src/Controller/BookController.php", "function update(", "function find("], ["src/BookInput.php", "function read("]],
    "Delete a book": [["src/Controller/BookController.php", "function delete(", "function find("]],
    "Ask a slow service": [["src/Controller/WorkController.php", "function wait(", "function ask("]],
    "Count primes": [["src/Controller/WorkController.php", "function primes(", "function count("]],
    "Stream books": [["src/Controller/WorkController.php", "function stream(", "function books("]],
    "Who is signed in": [["src/Controller/SessionController.php", "function me("]],
    "About this API": [["src/Controller/SessionController.php", "function about("]],
  },
  "rust-laravel": {
    "List books": [["src/http/handlers/books.rs", "fn index("]],
    "Read a book": [["src/http/handlers/books.rs", "fn show("]],
    "Add a book": [["src/http/handlers/books.rs", "fn store(", "struct StoreBook"]],
    "Change a book": [["src/http/handlers/books.rs", "fn update(", "struct UpdateBook"]],
    "Delete a book": [["src/http/handlers/books.rs", "fn destroy("]],
    "Ask a slow service": [["src/http/handlers/wait.rs", "fn show(", "fn ask("]],
    "Count primes": [["src/http/handlers/primes.rs", "fn show(", "fn count("]],
    "Stream books": [["src/http/handlers/stream.rs", "fn show("]],
    "Who is signed in": [["src/http/handlers/sessions.rs", "fn show("]],
    "About this API": [["src/routes/api.rs", "fn about("]],
  },
  "java-spring": {
    "List books": [["src/main/java/playground/BookController.java", "Envelope index("]],
    "Read a book": [["src/main/java/playground/BookController.java", "Envelope show(", "Book find("]],
    "Add a book": [
      [
        "src/main/java/playground/BookController.java",
        "Envelope store(",
        "JsonNode read(",
        "void fill(Book",
        "String name, Consumer<String> set",
      ],
    ],
    "Change a book": [
      [
        "src/main/java/playground/BookController.java",
        "Envelope update(",
        "Book find(",
        "JsonNode read(",
        "void fill(Book",
        "String name, Consumer<String> set",
      ],
    ],
    "Delete a book": [["src/main/java/playground/BookController.java", "void destroy(", "Book find("]],
    "Ask a slow service": [["src/main/java/playground/WorkController.java", "Envelope ask("]],
    "Count primes": [["src/main/java/playground/WorkController.java", "Envelope primes("]],
    "Stream books": [["src/main/java/playground/WorkController.java", "> stream("]],
    "Who is signed in": [["src/main/java/playground/SessionController.java", "Envelope me("]],
    "About this API": [["src/main/java/playground/SessionController.java", "Envelope about("]],
  },
  "csharp-aspnet": {
    "List books": [["Books.cs", "Task<IResult> Index("]],
    "Read a book": [["Books.cs", "Task<IResult> Show(", "Task<Book?> Find("]],
    "Add a book": [["Books.cs", "Task<IResult> Store(", "Task<IResult?> Fill("]],
    "Change a book": [["Books.cs", "Task<IResult> Update(", "Task<Book?> Find(", "Task<IResult?> Fill("]],
    "Delete a book": [["Books.cs", "Task<IResult> Destroy(", "Task<Book?> Find("]],
    "Ask a slow service": [["Work.cs", "Task<IResult> Wait("]],
    "Count primes": [["Work.cs", "IResult Primes("]],
    "Stream books": [["Work.cs", "IResult Stream("]],
    "Who is signed in": [["Sessions.cs", 'app.MapRead("/me"']],
    "About this API": [["Program.cs", 'app.MapRead("/",']],
  },
  "ruby-rails": {
    "List books": [["app/controllers/books_controller.rb", "def index"]],
    "Read a book": [["app/controllers/books_controller.rb", "def show", "def find_book"]],
    "Add a book": [
      ["app/controllers/books_controller.rb", "def create", "def book_params"],
      ["app/models/book.rb", "class Book"],
    ],
    "Change a book": [
      ["app/controllers/books_controller.rb", "def update", "def find_book", "def book_params"],
      ["app/models/book.rb", "class Book"],
    ],
    "Delete a book": [["app/controllers/books_controller.rb", "def destroy", "def find_book"]],
    "Ask a slow service": [["app/controllers/waits_controller.rb", "def show", "def ask_slow_service"]],
    "Count primes": [["app/controllers/primes_controller.rb", "def show", "def count_primes("]],
    "Stream books": [["app/controllers/streams_controller.rb", "def show"]],
    "Who is signed in": [["app/controllers/sessions_controller.rb", "def show"]],
    "About this API": [["app/controllers/sessions_controller.rb", "def about"]],
  },
  "elixir-phoenix": {
    "List books": [["lib/playground_web/controllers/book_controller.ex", "def index("], ["lib/playground/books.ex", "def list,"]],
    "Read a book": [["lib/playground_web/controllers/book_controller.ex", "def show("], ["lib/playground/books.ex", "def find("]],
    "Add a book": [
      ["lib/playground_web/controllers/book_controller.ex", "def create(", "defp parse("],
      ["lib/playground/books.ex", "def create("],
      ["lib/playground/book.ex", "def changeset("],
    ],
    "Change a book": [
      ["lib/playground_web/controllers/book_controller.ex", "def update(", "defp parse("],
      ["lib/playground/books.ex", "def find(", "def update("],
      ["lib/playground/book.ex", "def changeset("],
    ],
    "Delete a book": [
      ["lib/playground_web/controllers/book_controller.ex", "def delete("],
      ["lib/playground/books.ex", "def find(", "def delete("],
    ],
    "Ask a slow service": [
      ["lib/playground_web/controllers/wait_controller.ex", "def show("],
      ["lib/playground/slow_service.ex", "def ask"],
    ],
    "Count primes": [
      ["lib/playground_web/controllers/prime_controller.ex", "def show("],
      ["lib/playground/primes.ex", "def count(", "defp mark(marked, i, below) when", "defp mark(marked, i, below) do"],
    ],
    "Stream books": [["lib/playground_web/controllers/stream_controller.ex", "def show("]],
    "Who is signed in": [["lib/playground_web/controllers/session_controller.ex", "def show("]],
    "About this API": [["lib/playground_web/controllers/session_controller.ex", "def about("]],
  },
};

const indentOf = (line) => line.match(/^\s*/)[0].length;
const isNote = (line) => /^\s*(@|#|\/\/|\/\*|\*)/.test(line);

/** Finds a piece of code by its first line. Indentation says where it ends, in every language here. */
function cut(file, text) {
  const lines = readFileSync(new URL(file, root), "utf8").split("\n");
  const matches = lines.flatMap((line, index) => (line.includes(text) ? [index] : []));
  if (matches.length !== 1) throw new Error(`${file} has ${matches.length} lines with "${text}", and it needs one`);

  let start = matches[0];
  // The text can be on the second line of a long signature.
  while (/\($/.test(lines[start - 1] ?? "") && indentOf(lines[start - 1]) < indentOf(lines[start])) start--;
  const indent = indentOf(lines[start]);

  let end = start + 1;
  while (end < lines.length) {
    const line = lines[end];
    if (line.trim() !== "" && indentOf(line) <= indent && !(indentOf(line) === indent && /^\s*\{/.test(line))) {
      if (indentOf(line) === indent && /^\s*([})\]]|end\b)/.test(line)) end++;
      break;
    }
    end++;
  }
  while (lines[end - 1].trim() === "") end--;
  while (start > 0 && isNote(lines[start - 1]) && indentOf(lines[start - 1]) >= indent) start--;

  const code = lines.slice(start, end).map((line) => line.slice(Math.min(indent, indentOf(line))).replaceAll("\t", "    "));
  return { file, line: start + 1, code: code.join("\n") };
}

const source = {};
for (const { id } of languages) {
  if (!pieces[id]) throw new Error(`Say which code to show for ${id} in web/scripts/source.mjs`);
  const folder = id.replace("-", "/");
  source[id] = {};
  for (const { label } of endpoints) {
    if (!pieces[id][label]) throw new Error(`Say which code to show for ${id}, "${label}", in web/scripts/source.mjs`);
    source[id][label] = pieces[id][label].flatMap(([file, ...texts]) => texts.map((text) => cut(`${folder}/${file}`, text)));
  }
}

const json = `${JSON.stringify(source, null, 2)}\n`;
if (process.argv.includes("--check")) {
  let current = "";
  try {
    current = readFileSync(output, "utf8");
  } catch {
    // A missing file is out of date too.
  }
  if (current !== json) {
    console.error("The Source tab is out of date. Run: npm run source");
    process.exit(1);
  }
} else {
  writeFileSync(output, json);
}

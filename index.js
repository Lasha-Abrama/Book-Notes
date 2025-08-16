import express from "express";
import bodyParser from "body-parser";
import pg from "pg";
import axios from "axios";

const app = express();
const port = 3000;

const db = new pg.Client({
  user: "postgres",
  host: "localhost",
  database: "world",
  password: "abrama_2005",
  port: 5432
});

db.connect();

const API_KEY = 'FNs87mBNlhujWfB8lC7V31z7hBTzCXUg';
const API_URL = "https://api.nytimes.com/svc/books/v3/lists/overview.json";
app.use(bodyParser.urlencoded({ extended: true }));
app.use(express.static("public"));
app.set("view engine", "ejs");

app.get("/", async (req, res) => {
  const sort = req.query.sort || "recency";
  let orderBy = "id DESC";

  if (sort === "rating") orderBy = "rating DESC";
  if (sort === "title") orderBy = "title ASC";

  try {
    const result = await db.query(`SELECT * FROM books ORDER BY ${orderBy}`);
    const books = result.rows.map(book => {
      return {
        ...book,
        date_read: new Date(book.date_read).toLocaleDateString('en-US', {
          month: 'short',
          day: 'numeric',
          year: 'numeric'
        })
      };
    });
    console.log(books);
    res.render("index", { books, sort });
  } catch (err) {
    console.error(err);
    res.status(500).send("Error fetching books");
  }
});

app.get("/add", (req, res) => {
  res.render("add");
});

app.post("/add", async (req, res) => {
  const { title, author, date_read, rating, notes } = req.body;

  let cover_url = null;

  try {
    const response = await axios.get(`https://api.nytimes.com/svc/books/v3/lists/overview.json?api-key=${API_KEY}`)
    const allBooks = response.data.results.lists.flatMap(list => list.books);
    const book = allBooks.find(
      b => b.title.toLowerCase() === title.toLowerCase()
    );

    if(!book){
      return res.status(404).send("No book with such name found!");    
    }
  
    cover_url = book.book_image;

    await db.query(
      "INSERT INTO books (title, author, date_read, rating, notes, cover_url) VALUES ($1, $2, $3, $4, $5, $6)",
      [title, author, date_read || null, rating || null, notes || null, cover_url]
    );

    res.redirect("/");
  } catch (err) {
    console.error(err);
    res.status(500).send("Error adding book");
  }
});

app.get("/edit/:id", async (req, res) => {
  const id = req.params.id;

  const data = await db.query("Select * from books where id=$1", [id]);
  res.render("edit", { book: data.rows[0] });
});

app.post("/edit/:id", async (req, res) => {
  const id = req.params.id;
  const { title, author, date_read, rating, notes } = req.body;

  try {
    await db.query("UPDATE books SET title=$1, author=$2, date_read=$3, rating=$4, notes=$5 WHERE id=$6", 
    [title, author, date_read || null, rating || null, notes || null, id]);
    res.redirect("/");
  } catch (err) {
    console.error(err);
    res.status(500).send("Error Updating book");
  }
});

app.post("/delete/:id", async (req, res) => {
  const id = req.params.id;
  try {
    await db.query("DELETE FROM books WHERE id=$1", [id]);
    res.redirect("/");
  } catch (err) {
    console.error(err);
    res.status(500).send("Error deleting book");
  }
});

app.listen(port, () => {
  console.log(`Server running at http://localhost:${port}`);
});

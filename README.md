https://YOUR-USERNAME.github.io/YOUR-REPOSITORY/

# Task 3: Journey Planner in JavaScript

A responsive ferry journey planner for the fictional Nadipaar Ferry Co-operative.

## Run locally

Use a local web server (do not open `index.html` directly, because the app loads JSON with `fetch`):

```bash
python -m http.server 8000
```

Open `http://localhost:8000/` for the planner and `http://localhost:8000/tests/` for the test suite.

If Node.js 18 or newer is installed, run the tests from this folder with:

```bash
node tests/run-node.mjs
```

See `NOTES.md` for the implementation summary and worked examples. All timetable data is synthetic and supplied for this task.

## Publish

Create a public GitHub repository, upload the contents of this folder (including `.github`), and enable GitHub Pages from the `main` branch and root folder. Replace the first line of this README with your actual GitHub Pages URL after publishing.

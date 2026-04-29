# Running the System

## Development Mode

To start the development server with hot-module replacement:

```bash
npm install
npm run dev
```

The app will be available at `http://localhost:5173`.

## Production Build

To create a production-ready bundle:

```bash
npm run build
```

The output will be in the `dist/` directory.

## View Locally (Production)

To serve the production build locally:

```bash
python3 -m http.server 8000 --directory dist
```

Then visit `http://localhost:8000`.

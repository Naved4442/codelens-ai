# Contributing to CodeLens AI

Thanks for helping improve CodeLens AI.

## Local setup

Follow the README for the Next.js frontend in `apps/web` and FastAPI backend in `services/api`. Copy any example environment files locally and never commit real API keys.

## Tests

Backend:

```bash
cd services/api
python -m pytest tests/ -v
```

Frontend:

```bash
cd apps/web
npm ci
npm run lint
npm run build
```

## Pull requests

- Fork the repository and create a focused branch.
- Keep changes small and explain the problem, change, and test result.
- Add or update tests when behaviour changes.
- Update the README when setup, behaviour, or limitations change.
- Never commit `.env` files, API keys, passwords, private data, or generated outputs.

## Issues

Include steps to reproduce, expected behaviour, actual behaviour, and relevant logs with secrets removed.

# Repository Guidelines

## Project Structure

This repository contains the Oblique Co. landing page, built with Astro.

- `src/pages/index.astro` defines the home route (`/`), sets the document metadata, and imports the global stylesheet and `Intro` component.
- `src/components/Intro.astro` renders the wordmark and decorative effects layer. Keep component-specific styles in its scoped `<style>` block.
- `src/styles/global.css` defines shared design tokens and body styles.

There are currently no dedicated asset or test directories. Edit source files directly and leave generated files in `dist/` and `.astro/` alone.

## Development Commands

Run these commands from the repository root.

- `npm ci` installs dependencies from the committed lockfile on a fresh checkout.
- `npm run dev` starts the local Astro development server with live updates.
- `npm run build` generates the production site in `dist/`.
- `npm run preview` serves the latest production build locally. Rebuild after making changes.

## Coding Style and Naming

Use two spaces for indentation, double quotes for imports and HTML attributes, and semicolons after imports and CSS declarations. Name Astro components in PascalCase (`Intro.astro`) and use lowercase CSS class names (`.wordmark`). Reuse custom properties such as `--foreground` and `--tracking` for shared visual settings. No formatter or linter is configured.

## Testing

The project has no automated test runner or coverage threshold. Run `npm run build`, then inspect `/` with `npm run preview` at mobile and desktop widths. Check that the wordmark stays centered and readable without unwanted scrolling. Keep decorative effects hidden from assistive technology and ensure they do not intercept pointer events.

## Commits and Pull Requests

Split work into small, logical groups and commit each group separately as you go. Keep each commit buildable and independently reviewable. Stage only the files or hunks that belong to that group.

Use Conventional Commits with a short, imperative description. Follow `type(scope): description`, omitting the scope when it adds no useful context.

- `feat(intro): add a contact link`
- `fix(intro): prevent overflow on mobile`
- `docs: update contributor guidelines`

In pull requests, describe the change and its purpose, link any related issue, and report build and browser checks. Include mobile and desktop screenshots for visible changes.

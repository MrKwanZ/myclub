# Project Rules

## Planning & Confirmation

- Before starting to code anything, restate in your own words what the user's goals are or the problem to be resolved, and ask for confirmation before proceeding.

## UI Design

- When designing UIs, always search for available components from the configured MCPs (e.g., HeroUI, Magic UI, etc.) first.
- Identify and match the relevant keywords with the components found from the MCPs.
- Only apply Tailwind CSS settings if no matching components are available among the MCPs.

## Development & Testing

- Whenever a new function is implemented, write an automated test dedicated to that function and run it immediately to verify it works properly.
- If a Notion ticket includes a **Definition of Done**, run the automated tests as specified in the Definition of Done.

## Documentation

- Upon completing each new function, update the project's `README.md` to keep the project information up to date. The update must include:
  - What has been implemented
  - A simple and precise summary of what the function does
  - No technical details—summarize in a general and natural tone
- While writing a Git commit message, be simple and concise by keeping the message in 1 sentence and follow these rules:
  - feat: A new user-facing feature.
  - fix: A bug fix.
  - docs: Documentation changes only.
  - style: Code formatting updates (whitespace, missing semi-colons, etc.).
  - refactor: Restructuring code without changing its external behavior.
  - perf: Code changes that improve application performance.
  - test: Adding missing tests or correcting existing ones.
  - chore: Maintenance tasks or build updates (e.g., updating package dependencies).

## Notion Tickets

- After completing a Notion ticket, update the ticket by adding a new section with headings describing:
  - The changes made (in point form)
  - How the results should be verified (in point form)
- Move the completed ticket to **In Review**.

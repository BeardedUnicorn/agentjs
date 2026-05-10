# Symphony Prototype (JS/React/MUI)

This is a prototype implementation of the **Symphony specification** for orchestrating autonomous coding agents.

## Structure

- `packages/server`: Node.js backend implementing the **Orchestrator**.
- `packages/app`: React + MUI frontend for the **Dashboard**.
- `WORKFLOW.md`: Configuration file for the orchestrator (YAML + Prompt Template).

## Features

- **Autonomous Orchestrator**: Polls for issues and manages implementation runs.
- **State Machine**: Tracks issues through `Unclaimed`, `Claimed`, `Running`, and `Succeeded` states.
- **Dynamic Config**: Changes to `WORKFLOW.md` (e.g., `polling_interval`) are reloaded automatically without a restart.
- **Live Monitoring**: Real-time view of agent progress and logs in the web dashboard.
- **Symphony Spec Alignment**: Implements core concepts like reconciliation, polling loops, and workflow-driven execution.

## Getting Started

1.  **Install Dependencies**:
    ```bash
    npm install
    ```

2.  **Start the Project**:
    ```bash
    npm run dev
    ```
    - Dashboard: `http://localhost:5173`
    - Backend: `http://localhost:3001`

3.  **Test Dynamic Config**:
    Modify `polling_interval` in `WORKFLOW.md` and watch the server logs (or backend behavior) update instantly.

## Architecture

The orchestrator follows the "supervisor" pattern where it treats the issue tracker (mocked in this prototype) as the source of truth. It ensures that agents work in isolation and provides a feedback loop through structured logging.

## License

MIT

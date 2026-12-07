import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <main className="mx-auto max-w-3xl p-8">
      <h1 className="text-2xl font-semibold">Bible Atlas React registry</h1>
      <p className="mt-2 text-muted-foreground">React components for Bible Core passages.</p>
    </main>
  </StrictMode>,
);
